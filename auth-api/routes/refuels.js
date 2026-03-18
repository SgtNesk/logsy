const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// 📋 GET /api/refuels - Lista tutti i rifornimenti (paginazione + filtro veicolo)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { vehicleId, dateFrom, dateTo, sortBy, sortOrder } = req.query;
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || `${DEFAULT_PAGE_SIZE}`, 10), 1), MAX_PAGE_SIZE);
    const where = {};
    if (vehicleId) where.vehicleId = parseInt(vehicleId);
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo + 'T23:59:59.999Z');
    }

    const allowedSort = ['date', 'liters', 'cost', 'totalKm'];
    const orderBy = allowedSort.includes(sortBy)
      ? { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' }
      : { date: 'desc' };

    const [total, refuels] = await prisma.$transaction([
      prisma.refuel.count({ where }),
      prisma.refuel.findMany({
        where,
        include: {
          vehicle: {
            select: { id: true, plate: true, model: true }
          }
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ data: refuels, total, page, limit });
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

// 🚗 POST /api/refuels/driver - Registra rifornimento (driver)
router.post('/driver', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const { vehicleId, date, liters, cost } = req.body;

    if (!vehicleId || !date || !liters || !cost) {
      return res.status(400).json({ error: 'Campi obbligatori mancanti' });
    }

    const parsedVehicleId = parseInt(vehicleId);
    const parsedLiters = parseFloat(liters);
    const parsedCost = parseFloat(cost);

    if (!Number.isFinite(parsedVehicleId) || parsedVehicleId <= 0) {
      return res.status(400).json({ error: 'vehicleId non valido' });
    }
    if (!Number.isFinite(parsedLiters) || parsedLiters <= 0) {
      return res.status(400).json({ error: 'liters deve essere un numero positivo' });
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      return res.status(400).json({ error: 'cost deve essere un numero valido >= 0' });
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: parsedVehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const refuel = await prisma.refuel.create({
      data: {
        vehicleId: parsedVehicleId,
        date: new Date(date),
        liters: parsedLiters,
        cost: parsedCost
      },
      include: {
        vehicle: { select: { plate: true, model: true } }
      }
    });

    logger.info('Driver refuel created', { refuelId: refuel.id, vehicleId, userId: req.user.id });
    res.status(201).json(refuel);
  } catch (error) {
    logger.error('Error creating driver refuel', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nella creazione rifornimento' });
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

    const parsedVehicleId = parseInt(vehicleId);
    const parsedLiters = parseFloat(liters);
    const parsedCost = parseFloat(cost);

    if (!Number.isFinite(parsedVehicleId) || parsedVehicleId <= 0) {
      return res.status(400).json({ error: 'vehicleId non valido' });
    }
    if (!Number.isFinite(parsedLiters) || parsedLiters <= 0) {
      return res.status(400).json({ error: 'liters deve essere un numero positivo' });
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      return res.status(400).json({ error: 'cost deve essere un numero valido >= 0' });
    }

    // Verifica veicolo esiste
    const vehicle = await prisma.vehicle.findUnique({ where: { id: parsedVehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const refuel = await prisma.refuel.create({
      data: {
        vehicleId: parsedVehicleId,
        date: new Date(date),
        liters: parsedLiters,
        cost: parsedCost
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
    if (liters !== undefined) {
      const v = parseFloat(liters);
      if (!Number.isFinite(v) || v <= 0) return res.status(400).json({ error: 'liters deve essere un numero positivo' });
      updateData.liters = v;
    }
    if (cost !== undefined) {
      const v = parseFloat(cost);
      if (!Number.isFinite(v) || v < 0) return res.status(400).json({ error: 'cost deve essere un numero valido >= 0' });
      updateData.cost = v;
    }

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
