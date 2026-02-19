const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// 📋 GET /api/fines - Lista tutte le multe (paginazione + filtro veicolo/pagamento)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { vehicleId, paid } = req.query;
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || `${DEFAULT_PAGE_SIZE}`, 10), 1), MAX_PAGE_SIZE);

    const where = {};
    if (vehicleId) where.vehicleId = parseInt(vehicleId);
    if (paid !== undefined) where.paid = paid === 'true';

    const [total, fines] = await prisma.$transaction([
      prisma.fine.count({ where }),
      prisma.fine.findMany({
        where,
        include: {
          vehicle: {
            select: { id: true, plate: true, model: true }
          }
        },
        orderBy: { date: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ data: fines, total, page, limit });
  } catch (error) {
    logger.error('Error fetching fines', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero multe' });
  }
});

// 📋 GET /api/fines/:id - Dettaglio multa
router.get('/:id', authenticateToken, validateId, async (req, res) => {
  try {
    const fine = await prisma.fine.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        vehicle: {
          select: { id: true, plate: true, model: true }
        }
      }
    });

    if (!fine) {
      return res.status(404).json({ error: 'Multa non trovata' });
    }

    res.json(fine);
  } catch (error) {
    logger.error('Error fetching fine details', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero dettagli multa' });
  }
});

// ✏️ POST /api/fines - Crea nuova multa
router.post('/', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const { vehicleId, date, amount, reason, paid } = req.body;

    // Validazione
    if (!vehicleId || !date || !amount || !reason) {
      return res.status(400).json({ error: 'Campi obbligatori mancanti' });
    }

    const parsedVehicleId = parseInt(vehicleId);
    const parsedAmount = parseFloat(amount);

    if (!Number.isFinite(parsedVehicleId) || parsedVehicleId <= 0) {
      return res.status(400).json({ error: 'vehicleId non valido' });
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      return res.status(400).json({ error: 'amount deve essere un numero valido >= 0' });
    }

    // Verifica veicolo esiste
    const vehicle = await prisma.vehicle.findUnique({ where: { id: parsedVehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    const fine = await prisma.fine.create({
      data: {
        vehicleId: parsedVehicleId,
        date: new Date(date),
        amount: parsedAmount,
        reason,
        paid: paid === true || paid === 'true'
      },
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Fine created', { fineId: fine.id, vehicleId, userId: req.user.id });
    res.status(201).json(fine);
  } catch (error) {
    logger.error('Error creating fine', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nella creazione multa' });
  }
});

// 🔄 PATCH /api/fines/:id - Aggiorna multa
router.patch('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const { date, amount, reason, paid } = req.body;
    
    const updateData = {};
    if (date) updateData.date = new Date(date);
    if (amount !== undefined) {
      const v = parseFloat(amount);
      if (!Number.isFinite(v) || v < 0) return res.status(400).json({ error: 'amount deve essere un numero valido >= 0' });
      updateData.amount = v;
    }
    if (reason) updateData.reason = reason;
    if (paid !== undefined) updateData.paid = paid === true || paid === 'true';

    const fine = await prisma.fine.update({
      where: { id: parseInt(req.params.id) },
      data: updateData,
      include: {
        vehicle: {
          select: { plate: true, model: true }
        }
      }
    });

    logger.info('Fine updated', { fineId: fine.id, userId: req.user.id });
    res.json(fine);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Multa non trovata' });
    }
    logger.error('Error updating fine', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'aggiornamento multa' });
  }
});

// 🗑️ DELETE /api/fines/:id - Elimina multa
router.delete('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    await prisma.fine.delete({
      where: { id: parseInt(req.params.id) }
    });

    logger.info('Fine deleted', { fineId: req.params.id, userId: req.user.id });
    res.json({ message: 'Multa eliminata con successo' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Multa non trovata' });
    }
    logger.error('Error deleting fine', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nell\'eliminazione multa' });
  }
});

module.exports = router;
