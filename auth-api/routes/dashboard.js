const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { PrismaClient } = require('@prisma/client');

const router = express.Router();
const prisma = new PrismaClient();

/**
 * GET /api/dashboard/kpi
 * Recupera i KPI principali per il dashboard
 */
router.get('/kpi', authenticateToken, async (req, res) => {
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
        status: { in: ['PENDING', 'ASSIGNED', 'IN_TRANSIT'] },
      },
    });

    // Veicoli attivi
    const activeVehiclesCount = await prisma.vehicle.count({
      where: {
        status: 'ACTIVE',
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
    console.error('KPI Error:', error);
    res.status(500).json({ error: 'Failed to fetch KPI data' });
  }
});

/**
 * GET /api/dashboard/recent-routes
 * Recupera le ultime 5 rotte attive
 */
router.get('/recent-routes', authenticateToken, async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      where: {
        status: { in: ['PENDING', 'ASSIGNED', 'IN_TRANSIT'] },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
      include: {
        assignedDriver: {
          select: { name: true },
        },
      },
    });

    res.json(routes);
  } catch (error) {
    console.error('Recent Routes Error:', error);
    res.status(500).json({ error: 'Failed to fetch recent routes' });
  }
});

/**
 * GET /api/dashboard/recent-parcels
 * Recupera gli ultimi 5 pacchi creati
 */
router.get('/recent-parcels', authenticateToken, async (req, res) => {
  try {
    const parcels = await prisma.parcel.findMany({
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
      select: {
        id: true,
        recipient: true,
        status: true,
        createdAt: true,
        weight: true,
      },
    });

    res.json(parcels);
  } catch (error) {
    console.error('Recent Parcels Error:', error);
    res.status(500).json({ error: 'Failed to fetch recent parcels' });
  }
});

/**
 * GET /api/dashboard/active-vehicles
 * Recupera veicoli attivi con km attuali
 */
router.get('/active-vehicles', authenticateToken, async (req, res) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: {
        status: 'ACTIVE',
      },
      take: 5,
      select: {
        plate: true,
        model: true,
        status: true,
        currentKm: true,
      },
    });

    res.json(vehicles);
  } catch (error) {
    console.error('Active Vehicles Error:', error);
    res.status(500).json({ error: 'Failed to fetch active vehicles' });
  }
});

/**
 * GET /api/dashboard/warehouse-stats
 * Recupera statistiche magazzino
 */
router.get('/warehouse-stats', authenticateToken, async (req, res) => {
  try {
    const pendingParcels = await prisma.parcel.count({
      where: {
        status: 'PENDING',
      },
    });

    const assignedParcels = await prisma.parcel.count({
      where: {
        status: 'ASSIGNED',
      },
    });

    res.json({
      pending: pendingParcels,
      assigned: assignedParcels,
      total: pendingParcels + assignedParcels,
    });
  } catch (error) {
    console.error('Warehouse Stats Error:', error);
    res.status(500).json({ error: 'Failed to fetch warehouse stats' });
  }
});

/**
 * GET /api/dashboard/recent-documents
 * Recupera ultimi 5 documenti uploadati
 */
router.get('/recent-documents', authenticateToken, async (req, res) => {
  try {
    const vehicleDocs = await prisma.vehicleDocument.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        documentType: true,
        expiryDate: true,
        createdAt: true,
        vehicle: { select: { plate: true } },
      },
    });

    const employeeDocs = await prisma.employeeDocument.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        documentType: true,
        expiryDate: true,
        createdAt: true,
        employee: { select: { name: true } },
      },
    });

    const allDocs = [...vehicleDocs, ...employeeDocs]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5);

    res.json(allDocs);
  } catch (error) {
    console.error('Recent Documents Error:', error);
    res.status(500).json({ error: 'Failed to fetch recent documents' });
  }
});

module.exports = router;
