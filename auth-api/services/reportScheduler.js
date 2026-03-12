/**
 * Report Scheduler — Genera backup automatici giornalieri, settimanali e mensili.
 * Usa node-cron con 3 job separati.
 */
const cron = require('node-cron');
const prisma = require('../lib/prisma');
const { logger } = require('../middleware/logger');

// ═══════════════════════════════════════════
//  LOGICA GENERAZIONE BACKUP (condivisa con API)
// ═══════════════════════════════════════════

async function generateReportBackup(type, generatedBy = 'system') {
  const now = new Date();
  let period, fromDate, toDate;

  switch (type) {
    case 'daily': {
      period = now.toISOString().split('T')[0]; // YYYY-MM-DD
      fromDate = new Date(period);
      toDate = new Date(fromDate);
      toDate.setDate(toDate.getDate() + 1);
      break;
    }
    case 'weekly': {
      const dayOfWeek = now.getDay();
      const monday = new Date(now);
      monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
      monday.setHours(0, 0, 0, 0);
      const weekNum = getWeekNumber(now);
      period = `${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
      fromDate = monday;
      toDate = new Date(monday);
      toDate.setDate(toDate.getDate() + 7);
      break;
    }
    case 'monthly': {
      period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
      toDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      break;
    }
    default:
      throw new Error(`Invalid report type: ${type}`);
  }

  // Raccogli dati
  const [parcelsCreated, parcelsDelivered, refuelsData, maintenanceData] = await Promise.all([
    prisma.parcel.count({ where: { createdAt: { gte: fromDate, lt: toDate } } }),
    prisma.parcel.count({ where: { status: 'DELIVERED', deliveredAt: { gte: fromDate, lt: toDate } } }),
    prisma.refuel.aggregate({
      where: { date: { gte: fromDate, lt: toDate } },
      _sum: { liters: true, cost: true },
    }),
    prisma.maintenance.aggregate({
      where: { date: { gte: fromDate, lt: toDate } },
      _sum: { cost: true },
    }),
  ]);

  const fuelLiters = refuelsData._sum.liters || 0;
  const fuelCost = refuelsData._sum.cost || 0;
  const maintenanceCost = maintenanceData._sum.cost || 0;
  const deliveryRate = parcelsCreated > 0 ? (parcelsDelivered / parcelsCreated * 100).toFixed(1) : '0';

  const data = {
    parcelsCreated,
    parcelsDelivered,
    fuelLiters: Math.round(fuelLiters * 100) / 100,
    fuelCost: Math.round(fuelCost * 100) / 100,
    maintenanceCost: Math.round(maintenanceCost * 100) / 100,
    deliveryRate: parseFloat(deliveryRate),
    generatedBy,
    generatedAt: new Date().toISOString(),
    period,
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
  };

  // Upsert con compound key (type, period)
  const backup = await prisma.reportBackup.upsert({
    where: { type_period: { type, period } },
    update: { data, generatedAt: new Date() },
    create: { type, period, data },
  });

  return backup;
}

// ── Helper: numero settimana ISO ──
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// ═══════════════════════════════════════════
//  CRON JOBS
// ═══════════════════════════════════════════

let dailyTask = null;
let weeklyTask = null;
let monthlyTask = null;

function startReportScheduler() {
  // Giornaliero: ogni notte all'1:00
  dailyTask = cron.schedule('0 1 * * *', async () => {
    try {
      logger.info('[ReportScheduler] Generating daily backup');
      const backup = await generateReportBackup('daily');
      logger.info(`[ReportScheduler] Daily backup generated: ${backup.period}`);
    } catch (err) {
      logger.error('[ReportScheduler] Daily backup error', { error: err.message });
    }
  });

  // Settimanale: ogni lunedì alle 2:00
  weeklyTask = cron.schedule('0 2 * * 1', async () => {
    try {
      logger.info('[ReportScheduler] Generating weekly backup');
      const backup = await generateReportBackup('weekly');
      logger.info(`[ReportScheduler] Weekly backup generated: ${backup.period}`);
    } catch (err) {
      logger.error('[ReportScheduler] Weekly backup error', { error: err.message });
    }
  });

  // Mensile: ogni 1° del mese alle 3:00
  monthlyTask = cron.schedule('0 3 1 * *', async () => {
    try {
      logger.info('[ReportScheduler] Generating monthly backup');
      const backup = await generateReportBackup('monthly');
      logger.info(`[ReportScheduler] Monthly backup generated: ${backup.period}`);
    } catch (err) {
      logger.error('[ReportScheduler] Monthly backup error', { error: err.message });
    }
  });

  logger.info('[ReportScheduler] Started — daily@01:00, weekly@Mon 02:00, monthly@1st 03:00');
}

function stopReportScheduler() {
  [dailyTask, weeklyTask, monthlyTask].forEach(t => t && t.stop());
  dailyTask = weeklyTask = monthlyTask = null;
  logger.info('[ReportScheduler] Stopped');
}

module.exports = {
  startReportScheduler,
  stopReportScheduler,
  generateReportBackup, // Per uso da API e manuale
};
