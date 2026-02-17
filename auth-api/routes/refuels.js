const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = new PrismaClient();

// 📋 GET /api/refuels - Lista tutti i rifornimenti (opzionale filtro per veicolo)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { vehicleId } = req.query;
    
    const refuels = await prisma.refuel.findMany({
      where: vehicleId ? { vehicleId: parseInt(vehicleId) } : {},
      include: {
        vehicle: {
          select: { id: true, plate: true, model: true }
        }
      },
      orderBy: { date: 'desc' }
    });

    res.json(refuels);
  } catch (error) {
    logger.error('Error fetching refuels', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero rifornimenti' });
  }
});

// 📋 GET /api/refuels/:id - Dettaglio rifornimento
router.get('/:id', authenticateToken, validateId, async (req, res) => {
  try {
    const refuel = await prisma.refuel.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        vehicle: {
          select: { id: true, plate: true, model: true }
        }
      }
    });

    if (!refuel) {
      return res.status(404).json({ error: 'Rifornimento non trovato' });
    }

    res.json(refuel);
  } catch (error) {
    logger.error('Error fetching refuel details', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero dettagli rifornimento' });
  }
});

// ✏️ POST /api/refuels - Crea nuovo rifornimento
router.post('/', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const { vehicleId, date, liters, cost } = req.body;

    // Validazione
    if (!vehicleId || !date || !liters || !cost) {
      return res.status(400).json({ error: 'Campi obbligatori mancanti' });
    }

    // Verifica veicolo esiste
    const vehicle = await prisma.vehicle.findUnique({ where: { id: parseInt(vehicleId) } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const refuel = await prisma.refuel.create({
      data: {
        vehicleId: parseInt(vehicleId),
        date: new Date(date),
        liters: parseFloat(liters),
        cost: parseFloat(cost)
      },
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Refuel created', { refuelId: refuel.id, vehicleId, userId: req.user.id });
    res.status(201).json(refuel);
  } catch (error) {
    logger.error('Error creating refuel', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nella creazione rifornimento' });
  }
});

// 🔄 PATCH /api/refuels/:id - Aggiorna rifornimento
router.patch('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const { date, liters, cost } = req.body;
    
    const updateData = {};
    if (date) updateData.date = new Date(date);
    if (liters) updateData.liters = parseFloat(liters);
    if (cost) updateData.cost = parseFloat(cost);

    const refuel = await prisma.refuel.update({
      where: { id: parseInt(req.params.id) },
      data: updateData,
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Refuel updated', { refuelId: refuel.id, userId: req.user.id });
    res.json(refuel);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Rifornimento non trovato' });
    }
    logger.error('Error updating refuel', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'aggiornamento rifornimento' });
  }
});

// 🗑️ DELETE /api/refuels/:id - Elimina rifornimento
router.delete('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    await prisma.refuel.delete({
      where: { id: parseInt(req.params.id) }
    });

    logger.info('Refuel deleted', { refuelId: req.params.id, userId: req.user.id });
    res.json({ message: 'Rifornimento eliminato con successo' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Rifornimento non trovato' });
    }
    logger.error('Error deleting refuel', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'eliminazione rifornimento' });
  }
});

module.exports = router;
