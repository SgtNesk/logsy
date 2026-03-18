const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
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
    const { vehicleId, paid, dateFrom, dateTo, sortBy, sortOrder } = req.query;
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || `${DEFAULT_PAGE_SIZE}`, 10), 1), MAX_PAGE_SIZE);

    const where = {};
    if (vehicleId) where.vehicleId = parseInt(vehicleId);
    if (paid !== undefined) where.paid = paid === 'true';
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = new Date(dateFrom);
      if (dateTo) where.date.lte = new Date(dateTo + 'T23:59:59.999Z');
    }

    const allowedSort = ['date', 'amount', 'paid'];
    const orderBy = allowedSort.includes(sortBy)
      ? { [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc' }
      : { date: 'desc' };

    const [total, fines] = await prisma.$transaction([
      prisma.fine.count({ where }),
      prisma.fine.findMany({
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

// 📄 GET /api/fines/:id/letter - Genera PDF comunicazione multa
router.get('/:id/letter', authenticateToken, requireAdmin, validateId, async (req, res) => {
  try {
    const fine = await prisma.fine.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        vehicle: { select: { plate: true, model: true, brand: true } }
      }
    });

    if (!fine) {
      return res.status(404).json({ error: 'Multa non trovata' });
    }

    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=multa_${fine.id}_${fine.vehicle.plate}.pdf`);
    doc.pipe(res);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text('COMUNICAZIONE MULTA', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').text(`Documento generato il ${new Date().toLocaleDateString('it-IT')}`, { align: 'center' });
    doc.moveDown(1.5);

    // Separator
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    // Fine details
    doc.fontSize(12).font('Helvetica-Bold').text('Dettagli Multa');
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica');

    const details = [
      ['ID Multa:', `#${fine.id}`],
      ['Data:', new Date(fine.date).toLocaleDateString('it-IT')],
      ['Veicolo:', `${fine.vehicle.plate} - ${fine.vehicle.brand || ''} ${fine.vehicle.model || ''}`],
      ['Importo:', `€ ${fine.amount.toFixed(2)}`],
      ['Stato:', fine.paid ? 'PAGATA' : 'NON PAGATA'],
    ];

    for (const [label, value] of details) {
      doc.font('Helvetica-Bold').text(label, 50, doc.y, { continued: true, width: 120 });
      doc.font('Helvetica').text(`  ${value}`);
      doc.moveDown(0.3);
    }

    doc.moveDown(1);
    doc.fontSize(12).font('Helvetica-Bold').text('Motivo della Multa');
    doc.moveDown(0.5);
    doc.fontSize(11).font('Helvetica').text(fine.reason || 'Non specificato', { width: 495 });

    doc.moveDown(2);

    // Separator
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    // Footer with signature area
    doc.fontSize(10).font('Helvetica').text('Firma per presa visione:', 50);
    doc.moveDown(2);
    doc.moveTo(50, doc.y).lineTo(250, doc.y).stroke();
    doc.moveDown(0.5);
    doc.fontSize(9).text('Data e firma');

    doc.end();

    logger.info('Fine letter PDF generated', { fineId: fine.id, userId: req.user.id });
  } catch (error) {
    logger.error('Error generating fine letter', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nella generazione del PDF' });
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
