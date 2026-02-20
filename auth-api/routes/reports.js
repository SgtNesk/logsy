const express = require('express');
const { authenticateToken, requireAdminOrDispatcher } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const router = express.Router();
const prisma = require('../lib/prisma');

/**
 * GET /api/reports/summary
 * KPI aggregati per il periodo selezionato
 * Solo admin e dispatcher possono accedere
 * Query params: from, to
 */
router.get('/summary', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 7 * 86400000);
    const to = req.query.to ? new Date(req.query.to + 'T23:59:59') : new Date();

    const totalDeliveries = await prisma.parcel.count({
      where: { deliveredAt: { gte: from, lte: to } },
    });

    const totalFailed = await prisma.parcel.count({
      where: { status: 'FAILED', createdAt: { gte: from, lte: to } },
    });

    const fuelAgg = await prisma.refuel.aggregate({
      _sum: { liters: true, cost: true },
      where: { date: { gte: from, lte: to } },
    });

    const vehiclesWithKm = await prisma.vehicle.findMany({ select: { total_km: true } });
    const totalKm = vehiclesWithKm.reduce((sum, v) => sum + (v.total_km || 0), 0);

    res.json({
      totalDeliveries,
      totalFailed,
      totalKm,
      totalFuel: Math.round((fuelAgg._sum.liters || 0) * 10) / 10,
      fuelCost: Math.round((fuelAgg._sum.cost || 0) * 100) / 100,
      delayPercentage: totalDeliveries > 0 ? ((totalFailed / (totalDeliveries + totalFailed)) * 100).toFixed(1) : '0',
    });
  } catch (error) {
    logger.error('Report Summary Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch report summary' });
  }
});

/**
 * GET /api/reports/deliveries-per-day
 * Consegne e ritardi per giorno nel periodo
 */
router.get('/deliveries-per-day', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 7 * 86400000);
    const to = req.query.to ? new Date(req.query.to + 'T23:59:59') : new Date();
    const days = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const result = [];

    const diffDays = Math.ceil((to - from) / 86400000);
    for (let i = 0; i <= Math.min(diffDays, 30); i++) {
      const dayStart = new Date(from);
      dayStart.setDate(from.getDate() + i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);

      const consegne = await prisma.parcel.count({
        where: { deliveredAt: { gte: dayStart, lt: dayEnd } },
      });
      const ritardi = await prisma.parcel.count({
        where: { status: 'FAILED', createdAt: { gte: dayStart, lt: dayEnd } },
      });

      const label = `${days[dayStart.getDay()]} ${dayStart.getDate()}/${dayStart.getMonth() + 1}`;
      result.push({ day: label, consegne, ritardi });
    }

    res.json(result);
  } catch (error) {
    logger.error('Deliveries Per Day Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch deliveries per day' });
  }
});

/**
 * GET /api/reports/driver-performance
 * Performance dei driver nel periodo
 */
router.get('/driver-performance', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to + 'T23:59:59') : new Date();

    const drivers = await prisma.user.findMany({
      where: { role: { name: 'Driver' }, is_deleted: false },
      select: {
        id: true, name: true, surname: true,
        routesAsDriver: {
          where: { departure_time: { gte: from, lte: to } },
          select: {
            id: true,
            status: true,
            waybills: {
              select: {
                parcels: {
                  where: { deliveredAt: { gte: from, lte: to } },
                  select: { id: true },
                },
              },
            },
          },
        },
      },
    });

    const result = drivers.map(d => {
      const totalDelivered = d.routesAsDriver.reduce(
        (sum, r) => sum + r.waybills.reduce((s, w) => s + w.parcels.length, 0),
        0
      );
      const completedRoutes = d.routesAsDriver.filter(r => r.status === 'completed').length;
      const totalRoutes = d.routesAsDriver.length;

      return {
        name: `${d.name} ${d.surname}`,
        consegne: totalDelivered,
        rotte: totalRoutes,
        completate: completedRoutes,
        rating: totalRoutes > 0 ? Math.round((completedRoutes / totalRoutes) * 50) / 10 : 0,
      };
    }).sort((a, b) => b.consegne - a.consegne);

    res.json(result);
  } catch (error) {
    logger.error('Driver Performance Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch driver performance' });
  }
});

/**
 * GET /api/reports/vehicle-km
 * Km e carburante per veicolo
 */
router.get('/vehicle-km', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to + 'T23:59:59') : new Date();

    const vehicles = await prisma.vehicle.findMany({
      where: { status: 'attivo' },
      select: {
        plate: true, total_km: true,
        refuels: {
          where: { date: { gte: from, lte: to } },
          select: { liters: true },
        },
      },
    });

    const result = vehicles.map(v => ({
      vehicle: v.plate,
      km: v.total_km || 0,
      litri: Math.round(v.refuels.reduce((s, r) => s + r.liters, 0) * 10) / 10,
    })).sort((a, b) => b.km - a.km).slice(0, 10);

    res.json(result);
  } catch (error) {
    logger.error('Vehicle KM Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch vehicle km' });
  }
});

/**
 * GET /api/reports/fuel-per-day
 * Consumo carburante giornaliero
 */
router.get('/fuel-per-day', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 7 * 86400000);
    const to = req.query.to ? new Date(req.query.to + 'T23:59:59') : new Date();
    const days = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
    const result = [];

    const diffDays = Math.ceil((to - from) / 86400000);
    for (let i = 0; i <= Math.min(diffDays, 30); i++) {
      const dayStart = new Date(from);
      dayStart.setDate(from.getDate() + i);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);

      const agg = await prisma.refuel.aggregate({
        _sum: { liters: true },
        where: { date: { gte: dayStart, lt: dayEnd } },
      });

      const label = `${days[dayStart.getDay()]} ${dayStart.getDate()}/${dayStart.getMonth() + 1}`;
      result.push({ day: label, litri: Math.round((agg._sum.liters || 0) * 10) / 10 });
    }

    res.json(result);
  } catch (error) {
    logger.error('Fuel Per Day Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch fuel per day' });
  }
});

// ═══════════════════════════════════════════
//  REPORT BACKUPS
// ═══════════════════════════════════════════

/**
 * GET /api/reports/backups
 * Lista report backup (daily, weekly, monthly)
 */
router.get('/backups', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const { type, limit = 30 } = req.query;
    const where = {};
    if (type) where.type = type;

    const backups = await prisma.reportBackup.findMany({
      where,
      orderBy: { generatedAt: 'desc' },
      take: Math.min(parseInt(limit), 100),
    });

    res.json(backups);
  } catch (error) {
    logger.error('Report Backups Error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch report backups' });
  }
});

/**
 * POST /api/reports/backups/generate
 * Genera un report backup manuale
 * Body: { type: 'daily' | 'weekly' | 'monthly' }
 */
router.post('/backups/generate', authenticateToken, requireAdminOrDispatcher, csrfProtection, async (req, res) => {
  try {
    const { type = 'daily' } = req.body;
    const now = new Date();
    let period, from, to;

    if (type === 'daily') {
      period = now.toISOString().slice(0, 10);
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      to = new Date(from.getTime() + 86400000);
    } else if (type === 'weekly') {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay() + 1);
      period = `${now.getFullYear()}-W${String(Math.ceil((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 604800000)).padStart(2, '0')}`;
      from = weekStart;
      to = new Date(weekStart.getTime() + 7 * 86400000);
    } else {
      period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      from = new Date(now.getFullYear(), now.getMonth(), 1);
      to = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    }

    // Gather data
    const [parcelsCreated, parcelsDelivered, fuelAgg, totalMaintenance] = await Promise.all([
      prisma.parcel.count({ where: { createdAt: { gte: from, lt: to } } }),
      prisma.parcel.count({ where: { deliveredAt: { gte: from, lt: to } } }),
      prisma.refuel.aggregate({
        _sum: { liters: true, cost: true },
        where: { date: { gte: from, lt: to } },
      }),
      prisma.maintenance.aggregate({
        _sum: { cost: true },
        where: { date: { gte: from, lt: to } },
      }),
    ]);

    const data = {
      parcelsCreated,
      parcelsDelivered,
      fuelLiters: Math.round((fuelAgg._sum.liters || 0) * 10) / 10,
      fuelCost: Math.round((fuelAgg._sum.cost || 0) * 100) / 100,
      maintenanceCost: Math.round((totalMaintenance._sum.cost || 0) * 100) / 100,
      deliveryRate: parcelsCreated > 0 ? +(parcelsDelivered / parcelsCreated).toFixed(2) : 0,
      generatedBy: `${req.user.name || 'Admin'}`,
    };

    const backup = await prisma.reportBackup.upsert({
      where: { type_period: { type, period } },
      update: { data, generatedAt: now },
      create: { type, period, data, generatedAt: now },
    });

    logger.info('Report backup generated', { type, period, generatedBy: req.user.id });
    res.json(backup);
  } catch (error) {
    logger.error('Report Backup Generate Error', { error: error.message });
    res.status(500).json({ error: 'Failed to generate report backup' });
  }
});

module.exports = router;
