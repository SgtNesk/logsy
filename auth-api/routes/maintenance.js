const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = new PrismaClient();

// 📋 GET /api/maintenance - Lista tutte le manutenzioni (opzionale filtro per veicolo)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { vehicleId } = req.query;
    
    const maintenances = await prisma.maintenance.findMany({
      where: vehicleId ? { vehicleId: parseInt(vehicleId) } : {},
      include: {
        vehicle: {
          select: { id: true, plate: true, model: true }
        }
      },
      orderBy: { date: 'desc' }
    });

    res.json(maintenances);
  } catch (error) {
    logger.error('Error fetching maintenances', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero manutenzioni' });
  }
});

// 📋 GET /api/maintenance/:id - Dettaglio manutenzione
router.get('/:id', authenticateToken, validateId, async (req, res) => {
  try {
    const maintenance = await prisma.maintenance.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        vehicle: {
          select: { id: true, plate: true, model: true }
        }
      }
    });

    if (!maintenance) {
      return res.status(404).json({ error: 'Manutenzione non trovata' });
    }

    res.json(maintenance);
  } catch (error) {
    logger.error('Error fetching maintenance details', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero dettagli manutenzione' });
  }
});

// ✏️ POST /api/maintenance - Crea nuova manutenzione
router.post('/', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const { vehicleId, date, description, cost, workshop } = req.body;

    // Validazione
    if (!vehicleId || !date || !description || !cost || !workshop) {
      return res.status(400).json({ error: 'Campi obbligatori mancanti' });
    }

    // Verifica veicolo esiste
    const vehicle = await prisma.vehicle.findUnique({ where: { id: parseInt(vehicleId) } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const maintenance = await prisma.maintenance.create({
      data: {
        vehicleId: parseInt(vehicleId),
        date: new Date(date),
        description,
        cost: parseFloat(cost),
        workshop
      },
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Maintenance created', { maintenanceId: maintenance.id, vehicleId, userId: req.user.id });
    res.status(201).json(maintenance);
  } catch (error) {
    logger.error('Error creating maintenance', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nella creazione manutenzione' });
  }
});

// 🔄 PATCH /api/maintenance/:id - Aggiorna manutenzione
router.patch('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const { date, description, cost, workshop } = req.body;
    
    const updateData = {};
    if (date) updateData.date = new Date(date);
    if (description) updateData.description = description;
    if (cost) updateData.cost = parseFloat(cost);
    if (workshop) updateData.workshop = workshop;

    const maintenance = await prisma.maintenance.update({
      where: { id: parseInt(req.params.id) },
      data: updateData,
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Maintenance updated', { maintenanceId: maintenance.id, userId: req.user.id });
    res.json(maintenance);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Manutenzione non trovata' });
    }
    logger.error('Error updating maintenance', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'aggiornamento manutenzione' });
  }
});

// 🗑️ DELETE /api/maintenance/:id - Elimina manutenzione
router.delete('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    await prisma.maintenance.delete({
      where: { id: parseInt(req.params.id) }
    });

    logger.info('Maintenance deleted', { maintenanceId: req.params.id, userId: req.user.id });
    res.json({ message: 'Manutenzione eliminata con successo' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Manutenzione non trovata' });
    }
    logger.error('Error deleting maintenance', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'eliminazione manutenzione' });
  }
});

module.exports = router;
