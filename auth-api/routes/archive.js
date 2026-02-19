const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdminOrDispatcher } = require('../middleware/auth');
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

module.exports = router;
