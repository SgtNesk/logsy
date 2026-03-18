const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// 📋 GET /api/maintenance - Lista tutte le manutenzioni (paginazione + filtro veicolo)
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

    const allowedSort = ['date', 'cost', 'type'];
    const orderBy = allowedSort.includes(sortBy)
      ? { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' }
      : { date: 'desc' };

    const [total, maintenances] = await prisma.$transaction([
      prisma.maintenance.count({ where }),
      prisma.maintenance.findMany({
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

    res.json({ data: maintenances, total, page, limit });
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

    const parsedVehicleId = parseInt(vehicleId);
    const parsedCost = parseFloat(cost);

    if (!Number.isFinite(parsedVehicleId) || parsedVehicleId <= 0) {
      return res.status(400).json({ error: 'vehicleId non valido' });
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      return res.status(400).json({ error: 'cost deve essere un numero valido >= 0' });
    }

    // Verifica veicolo esiste
    const vehicle = await prisma.vehicle.findUnique({ where: { id: parsedVehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const maintenance = await prisma.maintenance.create({
      data: {
        vehicleId: parsedVehicleId,
        date: new Date(date),
        description,
        cost: parsedCost,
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
    if (cost !== undefined) {
      const v = parseFloat(cost);
      if (!Number.isFinite(v) || v < 0) return res.status(400).json({ error: 'cost deve essere un numero valido >= 0' });
      updateData.cost = v;
    }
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
