const express = require('express');
const { authenticateToken, requireAdminOrDispatcher } = require('../middleware/auth');
const { logger } = require('../middleware/logger');

const router = express.Router();
const prisma = require('../lib/prisma');

/**
 * GET /api/dashboard/kpi
 * Recupera i KPI principali per il dashboard
 * Solo admin e dispatcher possono accedere
 */
router.get('/kpi', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    // Data di oggi
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Pacchi creati oggi
    const parcelsTodayCount = await prisma.parcel.count({
      where: {
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    // Rotte attive
    const activeRoutesCount = await prisma.route.count({
      where: {
        status: { in: ['planned', 'assigned', 'in_transit'] },
      },
    });

    // Veicoli attivi
    const activeVehiclesCount = await prisma.vehicle.count({
      where: {
        status: 'attivo',
      },
    });

    // Pacchi con status FAILED (ritardi)
    const failedParcels = await prisma.parcel.count({
      where: {
        status: 'FAILED',
      },
    });

    // Totale pacchi
    const totalParcels = await prisma.parcel.count();
    const delayPercentage = totalParcels > 0 ? ((failedParcels / totalParcels) * 100).toFixed(2) : 0;

    res.json({
      totalParcelsToday: parcelsTodayCount,
      activeRoutes: activeRoutesCount,
      activeVehicles: activeVehiclesCount,
      delayPercentage: parseFloat(delayPercentage),
    });
  } catch (error) {
    logger.error('KPI Error', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Failed to fetch KPI data' });
  }
});

/**
 * GET /api/dashboard/recent-routes
 * Recupera le ultime 5 rotte attive
 */
router.get('/recent-routes', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      where: {
        status: { in: ['planned', 'assigned', 'in_transit'] },
      },
      orderBy: {
        departure_time: 'desc',
      },
      take: 5,
      include: {
        driver: {
          select: { name: true },
        },
      },
    });

    res.json(routes);
  } catch (error) {
    logger.error('Recent Routes Error', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Failed to fetch recent routes' });
  }
});

/**
 * GET /api/dashboard/recent-parcels
 * Recupera gli ultimi 5 pacchi creati
 */
router.get('/recent-parcels', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const parcels = await prisma.parcel.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
      select: {
        id: true,
        recipientName: true,
        status: true,
        createdAt: true,
        weight: true,
      },
    });

    res.json(parcels);
  } catch (error) {
    logger.error('Recent Parcels Error', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Failed to fetch recent parcels' });
  }
});

/**
 * GET /api/dashboard/active-vehicles
 * Recupera veicoli attivi con km attuali
 */
router.get('/active-vehicles', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: {
        status: 'attivo',
      },
      take: 5,
      select: {
        plate: true,
        model: true,
        status: true,
        total_km: true,
      },
    });

    res.json(vehicles);
  } catch (error) {
    logger.error('Active Vehicles Error', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Failed to fetch active vehicles' });
  }
});

/**
 * GET /api/dashboard/warehouse-stats
 * Recupera statistiche magazzino
 */
router.get('/warehouse-stats', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const pendingParcels = await prisma.parcel.count({
      where: { status: 'PENDING' },
    });

    const assignedParcels = await prisma.parcel.count({
      where: { status: 'ASSIGNED' },
    });

    const inTransitParcels = await prisma.parcel.count({
      where: { status: 'IN_TRANSIT' },
    });

    const deliveredParcels = await prisma.parcel.count({
      where: { status: 'DELIVERED' },
    });

    res.json({
      pending: pendingParcels,
      assigned: assignedParcels,
      inTransit: inTransitParcels,
      delivered: deliveredParcels,
      total: pendingParcels + assignedParcels + inTransitParcels,
    });
  } catch (error) {
    logger.error('Warehouse Stats Error', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Failed to fetch warehouse stats' });
  }
});

/**
 * GET /api/dashboard/recent-documents
 * Recupera ultimi 5 documenti uploadati
 */
router.get('/recent-documents', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const vehicleDocs = await prisma.vehicleDocument.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        type: true,
        createdAt: true,
        expiresAt: true,
        vehicle: { select: { plate: true } },
      },
    });

    const employeeDocs = await prisma.employeeDocument.findMany({
      orderBy: { uploadDate: 'desc' },
      take: 5,
      select: {
        id: true,
        name: true,
        type: true,
        uploadDate: true,
        expiresAt: true,
        user: { select: { name: true } },
      },
    });

    const normalizedVehicleDocs = vehicleDocs.map((doc) => ({
      ...doc,
      sortDate: doc.createdAt
    }));

    const normalizedEmployeeDocs = employeeDocs.map((doc) => ({
      ...doc,
      sortDate: doc.uploadDate
    }));

    const allDocs = [...normalizedVehicleDocs, ...normalizedEmployeeDocs]
      .sort((a, b) => b.sortDate - a.sortDate)
      .slice(0, 5)
      .map(({ sortDate, ...doc }) => doc);

    res.json(allDocs);
  } catch (error) {
    req.app.get('logger') ? req.app.get('logger').error('Recent Documents Error:', error) : console.error('Recent Documents Error:', error);
    res.status(500).json({ error: 'Failed to fetch recent documents' });
  }
});

/**
 * GET /api/dashboard/weekly-deliveries
 * Consegne aggregate per giorno nella settimana corrente
 */
router.get('/weekly-deliveries', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const days = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const result = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const dayStart = new Date(now);
      dayStart.setDate(now.getDate() - i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);

      const consegne = await prisma.parcel.count({
        where: {
          deliveredAt: { gte: dayStart, lt: dayEnd },
        },
      });
      const fallite = await prisma.parcel.count({
        where: {
          status: 'FAILED',
          createdAt: { gte: dayStart, lt: dayEnd },
        },
      });

      result.push({ day: days[dayStart.getDay()], consegne, fallite });
    }

    res.json(result);
  } catch (error) {
    logger.error('Weekly Deliveries Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch weekly deliveries' });
  }
});

module.exports = router;
