const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdminOrDispatcher } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

/**
 * GET /api/archive/documents
 * Recupera tutti i documenti (veicoli + dipendenti) aggregati per l'archivio
 * Solo admin e dispatcher possono accedere
 * Query params: type (vehicle|employee), search, limit
 */
router.get('/documents', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const { type, search, limit } = req.query;
    const maxLimit = limit ? parseInt(limit) : 50;

    let vehicleDocs = [];
    let employeeDocs = [];

    // Fetch vehicle documents
    if (!type || type === 'vehicle') {
      const vehicleWhere = search ? {
        OR: [
          { type: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { vehicle: { plate: { contains: search, mode: 'insensitive' } } }
        ]
      } : {};

      vehicleDocs = await prisma.vehicleDocument.findMany({
        where: vehicleWhere,
        include: {
          vehicle: {
            select: { id: true, plate: true, model: true, year: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: maxLimit
      });
    }

    // Fetch employee documents
    if (!type || type === 'employee') {
      const employeeWhere = search ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { user: { 
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { surname: { contains: search, mode: 'insensitive' } }
            ]
          }}
        ]
      } : {};

      employeeDocs = await prisma.employeeDocument.findMany({
        where: employeeWhere,
        include: {
          user: {
            select: { id: true, name: true, surname: true, email: true, role: { select: { name: true } } }
          }
        },
        orderBy: { uploadDate: 'desc' },
        take: maxLimit
      });
    }

    // Trasforma in formato unificato
    const vehicleDocsFormatted = vehicleDocs.map(doc => ({
      id: `vehicle-${doc.id}`,
      source: 'vehicle',
      sourceId: doc.id,
      type: doc.type,
      name: doc.type,
      description: doc.description,
      fileUrl: doc.fileUrl,
      date: doc.createdAt,
      relatedEntity: {
        type: 'vehicle',
        id: doc.vehicle.id,
        label: `${doc.vehicle.plate} - ${doc.vehicle.model}`
      }
    }));

    const employeeDocsFormatted = employeeDocs.map(doc => ({
      id: `employee-${doc.id}`,
      source: 'employee',
      sourceId: doc.id,
      type: doc.type,
      name: doc.name,
      description: doc.description,
      fileUrl: doc.fileUrl,
      date: doc.uploadDate,
      relatedEntity: {
        type: 'employee',
        id: doc.user.id,
        label: `${doc.user.name} ${doc.user.surname} (${doc.user.role.name})`
      }
    }));

    // Combina e ordina per data
    const allDocs = [...vehicleDocsFormatted, ...employeeDocsFormatted]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, maxLimit);

    res.json({
      total: allDocs.length,
      documents: allDocs,
      stats: {
        vehicleDocuments: vehicleDocsFormatted.length,
        employeeDocuments: employeeDocsFormatted.length
      }
    });
  } catch (error) {
    logger.error('Error fetching archive documents', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero documenti archivio' });
  }
});

/**
 * GET /api/archive/stats
 * Statistiche archivio documenti
 */
router.get('/stats', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const [vehicleDocsCount, employeeDocsCount, vehiclesWithDocs, employeesWithDocs] = await Promise.all([
      prisma.vehicleDocument.count(),
      prisma.employeeDocument.count(),
      prisma.vehicle.count({
        where: {
          documents: {
            some: {}
          }
        }
      }),
      prisma.user.count({
        where: {
          employeeDocuments: {
            some: {}
          }
        }
      })
    ]);

    // Documenti per tipo
    const docsByType = await prisma.vehicleDocument.groupBy({
      by: ['type'],
      _count: { type: true }
    });

    res.json({
      totalDocuments: vehicleDocsCount + employeeDocsCount,
      vehicleDocuments: vehicleDocsCount,
      employeeDocuments: employeeDocsCount,
      vehiclesWithDocuments: vehiclesWithDocs,
      employeesWithDocuments: employeesWithDocs,
      documentsByType: docsByType.map(g => ({
        type: g.type,
        count: g._count.type
      }))
    });
  } catch (error) {
    logger.error('Error fetching archive stats', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore nel recupero statistiche archivio' });
  }
});

// ═══════════════════════════════════════════
//  ARCHIVED PARCELS — consegne archiviate
// ═══════════════════════════════════════════

/**
 * GET /api/archive/parcels
 * Lista pacchi archiviati con ricerca e paginazione
 */
router.get('/parcels', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const { search, from, to } = req.query;
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200);

    const where = {};

    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { recipientName: { contains: search, mode: 'insensitive' } },
        { recipientCity: { contains: search, mode: 'insensitive' } },
        { numeroTracking: { contains: search, mode: 'insensitive' } },
        { driverName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (from || to) {
      where.archivedAt = {};
      if (from) where.archivedAt.gte = new Date(from);
      if (to) where.archivedAt.lte = new Date(to + 'T23:59:59');
    }

    const [total, parcels] = await Promise.all([
      prisma.archivedParcel.count({ where }),
      prisma.archivedParcel.findMany({
        where,
        orderBy: { archivedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ data: parcels, total, page, limit });
  } catch (error) {
    logger.error('Error fetching archived parcels', { error: error.message });
    res.status(500).json({ error: 'Errore nel recupero pacchi archiviati' });
  }
});

/**
 * GET /api/archive/parcels/:id
 * Dettaglio pacco archiviato (include fullData JSON)
 */
router.get('/parcels/:id', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const parcel = await prisma.archivedParcel.findUnique({ where: { id } });
    if (!parcel) return res.status(404).json({ error: 'Pacco archiviato non trovato' });
    res.json(parcel);
  } catch (error) {
    logger.error('Error fetching archived parcel detail', { error: error.message });
    res.status(500).json({ error: 'Errore nel recupero dettaglio pacco archiviato' });
  }
});

/**
 * POST /api/archive/parcels/archive
 * Archivia uno o più pacchi DELIVERED (sposta in ArchivedParcel, cambia status in ARCHIVED)
 * Body: { parcelIds: [1, 2, 3] }
 */
router.post('/parcels/archive', authenticateToken, requireAdminOrDispatcher, csrfProtection, async (req, res) => {
  try {
    const { parcelIds } = req.body;
    if (!parcelIds || !Array.isArray(parcelIds) || parcelIds.length === 0) {
      return res.status(400).json({ error: 'parcelIds array richiesto' });
    }

    const parcels = await prisma.parcel.findMany({
      where: {
        id: { in: parcelIds.map(id => parseInt(id)) },
        status: 'DELIVERED',
      },
      include: {
        waybill: {
          include: {
            route: { select: { name: true } },
            user: { select: { name: true, surname: true } },
          },
        },
      },
    });

    if (parcels.length === 0) {
      return res.status(400).json({ error: 'Nessun pacco DELIVERED trovato con gli ID forniti' });
    }

    const archived = [];
    for (const p of parcels) {
      const archivedParcel = await prisma.archivedParcel.create({
        data: {
          originalParcelId: p.id,
          code: p.code,
          description: p.description,
          senderName: p.senderName,
          senderAddress: p.senderAddress,
          senderCity: p.senderCity,
          recipientName: p.recipientName,
          recipientAddress: p.recipientAddress,
          recipientCity: p.recipientCity,
          recipientProvince: p.recipientProvince,
          numeroTracking: p.numeroTracking,
          corriere: p.corriere,
          status: p.status,
          createdAt: p.createdAt,
          deliveredAt: p.deliveredAt,
          fullData: JSON.parse(JSON.stringify(p)),
          signatureUrl: p.signatureUrl,
          proofPhotoUrl: p.proofPhotoUrl,
          deliveryLocation: p.deliveryLocation,
          routeName: p.waybill?.route?.name || null,
          driverName: p.waybill?.user ? `${p.waybill.user.name} ${p.waybill.user.surname}` : null,
        },
      });
      archived.push(archivedParcel);
    }

    // Update original parcels to ARCHIVED
    await prisma.parcel.updateMany({
      where: { id: { in: parcels.map(p => p.id) } },
      data: { status: 'ARCHIVED' },
    });

    logger.info('Parcels archived', { count: archived.length, archivedBy: req.user.id });
    res.json({ archived: archived.length, ids: archived.map(a => a.id) });
  } catch (error) {
    logger.error('Error archiving parcels', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore durante archiviazione pacchi' });
  }
});

/**
 * POST /api/archive/parcels/auto-archive
 * Archivia automaticamente pacchi delivered da più di N giorni (default: 5)
 * Body: { daysOld: 5 } (opzionale)
 */
router.post('/parcels/auto-archive', authenticateToken, requireAdminOrDispatcher, csrfProtection, async (req, res) => {
  try {
    const daysOld = parseInt(req.body.daysOld || '5');
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysOld);

    const eligibleParcels = await prisma.parcel.findMany({
      where: {
        status: 'DELIVERED',
        deliveredAt: { lte: cutoff },
      },
      select: { id: true },
    });

    if (eligibleParcels.length === 0) {
      return res.json({ archived: 0, message: 'Nessun pacco da archiviare' });
    }

    // Delegate to the manual archive endpoint logic
    const parcelIds = eligibleParcels.map(p => p.id);

    // We don't recurse, just do it inline
    const parcels = await prisma.parcel.findMany({
      where: { id: { in: parcelIds } },
      include: {
        waybill: {
          include: {
            route: { select: { name: true } },
            user: { select: { name: true, surname: true } },
          },
        },
      },
    });

    let archivedCount = 0;
    for (const p of parcels) {
      await prisma.archivedParcel.create({
        data: {
          originalParcelId: p.id,
          code: p.code,
          description: p.description,
          senderName: p.senderName,
          senderAddress: p.senderAddress,
          senderCity: p.senderCity,
          recipientName: p.recipientName,
          recipientAddress: p.recipientAddress,
          recipientCity: p.recipientCity,
          recipientProvince: p.recipientProvince,
          numeroTracking: p.numeroTracking,
          corriere: p.corriere,
          status: p.status,
          createdAt: p.createdAt,
          deliveredAt: p.deliveredAt,
          fullData: JSON.parse(JSON.stringify(p)),
          signatureUrl: p.signatureUrl,
          proofPhotoUrl: p.proofPhotoUrl,
          deliveryLocation: p.deliveryLocation,
          routeName: p.waybill?.route?.name || null,
          driverName: p.waybill?.user ? `${p.waybill.user.name} ${p.waybill.user.surname}` : null,
        },
      });
      archivedCount++;
    }

    await prisma.parcel.updateMany({
      where: { id: { in: parcelIds } },
      data: { status: 'ARCHIVED' },
    });

    logger.info('Auto-archive completed', { count: archivedCount, daysOld, archivedBy: req.user.id });
    res.json({ archived: archivedCount, daysOld });
  } catch (error) {
    logger.error('Error auto-archiving parcels', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore durante auto-archiviazione' });
  }
});

module.exports = router;
