/**
 * Notification Rule Engine — Valuta le regole di notifica salvate ed invia notifiche reali.
 * Integrato con node-cron per scheduling e dedup 24h per evitare spam.
 */
const cron = require('node-cron');
const prisma = require('../lib/prisma');
const { sendNotification, notifyAdmins } = require('./notificationService');
const { logger } = require('../middleware/logger');

// ── Cache per evitare notifiche duplicate (dedup in-memory per ciclo) ──
const recentNotifications = new Map(); // key → timestamp
const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 ore

function dedupKey(ruleId, entityType, entityId) {
  return `${ruleId}:${entityType}:${entityId}`;
}

function wasSentRecently(key) {
  const ts = recentNotifications.get(key);
  if (!ts) return false;
  if (Date.now() - ts > DEDUP_WINDOW_MS) {
    recentNotifications.delete(key);
    return false;
  }
  return true;
}

function markSent(key) {
  recentNotifications.set(key, Date.now());
}

// ── Pulizia cache periodica ──
function cleanupDedupCache() {
  const now = Date.now();
  for (const [key, ts] of recentNotifications.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) recentNotifications.delete(key);
  }
}

// ═══════════════════════════════════════════
//  TRIGGER EVALUATORS — una funzione per tipo
// ═══════════════════════════════════════════

async function evaluateDocumentExpiry(rule) {
  const daysBeforeExpiry = rule.daysBeforeExpiry || 30;
  const thresholdDate = new Date();
  thresholdDate.setDate(thresholdDate.getDate() + daysBeforeExpiry);

  // Documenti veicoli in scadenza
  const vehicleDocs = await prisma.vehicleDocument.findMany({
    where: {
      expiresAt: { lte: thresholdDate, not: null }
    },
    include: { vehicle: { select: { id: true, plate: true, assignedUserId: true } } }
  });

  // Documenti dipendenti in scadenza
  const employeeDocs = await prisma.employeeDocument.findMany({
    where: {
      expiresAt: { lte: thresholdDate, not: null }
    },
    include: { user: { select: { id: true, name: true, surname: true } } }
  });

  const notifications = [];

  for (const doc of vehicleDocs) {
    const key = dedupKey(rule.id, 'vehicleDoc', doc.id);
    if (wasSentRecently(key)) continue;
    const daysLeft = Math.ceil((new Date(doc.expiresAt) - new Date()) / (1000 * 60 * 60 * 24));
    const expired = daysLeft <= 0;
    notifications.push({
      key,
      title: expired ? `⚠️ Documento scaduto — ${doc.vehicle.plate}` : `📅 Documento in scadenza — ${doc.vehicle.plate}`,
      message: `${doc.type || 'Documento'} ${expired ? 'è scaduto' : `scade tra ${daysLeft} giorni`} per il veicolo ${doc.vehicle.plate}`,
      actionUrl: `/vehicles/${doc.vehicle.plate}`,
      actionLabel: 'Vai al veicolo',
      targetUserId: doc.vehicle.assignedUserId,
    });
  }

  for (const doc of employeeDocs) {
    const key = dedupKey(rule.id, 'employeeDoc', doc.id);
    if (wasSentRecently(key)) continue;
    const daysLeft = Math.ceil((new Date(doc.expiresAt) - new Date()) / (1000 * 60 * 60 * 24));
    const expired = daysLeft <= 0;
    notifications.push({
      key,
      title: expired ? `⚠️ Documento scaduto — ${doc.user.name} ${doc.user.surname}` : `📅 Documento in scadenza — ${doc.user.name} ${doc.user.surname}`,
      message: `${doc.name || 'Documento'} ${expired ? 'è scaduto' : `scade tra ${daysLeft} giorni`}`,
      actionUrl: `/employees/${doc.userId}`,
      actionLabel: 'Vai al dipendente',
      targetUserId: doc.userId,
    });
  }

  return notifications;
}

async function evaluateMaintenanceDue(rule) {
  const daysBeforeExpiry = rule.daysBeforeExpiry || 30;
  const thresholdDate = new Date();
  thresholdDate.setDate(thresholdDate.getDate() + daysBeforeExpiry);

  const vehicles = await prisma.vehicle.findMany({
    where: {
      nextRevisionDate: { lte: thresholdDate, not: null },
      status: { not: 'inattivo' }
    },
    select: { id: true, plate: true, model: true, nextRevisionDate: true, assignedUserId: true }
  });

  const notifications = [];
  for (const v of vehicles) {
    const key = dedupKey(rule.id, 'maintenance', v.id);
    if (wasSentRecently(key)) continue;
    const daysLeft = Math.ceil((new Date(v.nextRevisionDate) - new Date()) / (1000 * 60 * 60 * 24));
    notifications.push({
      key,
      title: daysLeft <= 0 ? `🔧 Revisione scaduta — ${v.plate}` : `🔧 Revisione in scadenza — ${v.plate}`,
      message: `${v.model} (${v.plate}) — revisione ${daysLeft <= 0 ? 'scaduta' : `tra ${daysLeft} giorni`}`,
      actionUrl: `/vehicles/${v.plate}`,
      actionLabel: 'Vai al veicolo',
      targetUserId: v.assignedUserId,
    });
  }
  return notifications;
}

async function evaluateContractExpiry(rule) {
  const daysBeforeExpiry = rule.daysBeforeExpiry || 30;
  const thresholdDate = new Date();
  thresholdDate.setDate(thresholdDate.getDate() + daysBeforeExpiry);

  const contracts = await prisma.employeeContract.findMany({
    where: {
      active: true,
      endDate: { lte: thresholdDate, not: null }
    },
    include: { user: { select: { id: true, name: true, surname: true } } }
  });

  const notifications = [];
  for (const c of contracts) {
    const key = dedupKey(rule.id, 'contract', c.id);
    if (wasSentRecently(key)) continue;
    const daysLeft = Math.ceil((new Date(c.endDate) - new Date()) / (1000 * 60 * 60 * 24));
    notifications.push({
      key,
      title: daysLeft <= 0 ? `📑 Contratto scaduto — ${c.user.name} ${c.user.surname}` : `📑 Contratto in scadenza — ${c.user.name} ${c.user.surname}`,
      message: `Contratto ${c.contractType} ${daysLeft <= 0 ? 'è scaduto' : `scade tra ${daysLeft} giorni`}`,
      actionUrl: `/employees/${c.userId}`,
      actionLabel: 'Vai al dipendente',
      targetUserId: c.userId,
    });
  }
  return notifications;
}

async function evaluateParcelDelayed(rule) {
  const delayHours = rule.delayHours || 48;
  const cutoff = new Date(Date.now() - delayHours * 60 * 60 * 1000);

  const parcels = await prisma.parcel.findMany({
    where: {
      status: 'IN_TRANSIT',
      createdAt: { lte: cutoff }
    },
    select: { id: true, code: true, recipientName: true, recipientCity: true },
    take: 100,
  });

  const notifications = [];
  for (const p of parcels) {
    const key = dedupKey(rule.id, 'parcel_delayed', p.id);
    if (wasSentRecently(key)) continue;
    notifications.push({
      key,
      title: `⏰ Pacco in ritardo — ${p.code}`,
      message: `${p.recipientName} (${p.recipientCity}) — in transito da oltre ${delayHours}h`,
      actionUrl: `/warehouse`,
      actionLabel: 'Vai al magazzino',
    });
  }
  return notifications;
}

async function evaluateVehicleKmThreshold(rule) {
  const kmThreshold = rule.kmThreshold || 100000;

  const vehicles = await prisma.vehicle.findMany({
    where: {
      total_km: { gte: kmThreshold },
      status: { not: 'inattivo' }
    },
    select: { id: true, plate: true, model: true, total_km: true, assignedUserId: true }
  });

  const notifications = [];
  for (const v of vehicles) {
    const key = dedupKey(rule.id, 'km_threshold', v.id);
    if (wasSentRecently(key)) continue;
    notifications.push({
      key,
      title: `🚗 Soglia km superata — ${v.plate}`,
      message: `${v.model} (${v.plate}) ha raggiunto ${v.total_km.toLocaleString()} km (soglia: ${kmThreshold.toLocaleString()})`,
      actionUrl: `/vehicles/${v.plate}`,
      actionLabel: 'Vai al veicolo',
      targetUserId: v.assignedUserId,
    });
  }
  return notifications;
}

async function evaluateFineUnpaid(rule) {
  const fines = await prisma.fine.findMany({
    where: { paid: false },
    include: { vehicle: { select: { id: true, plate: true, assignedUserId: true } } },
    take: 50,
  });

  const notifications = [];
  for (const f of fines) {
    const key = dedupKey(rule.id, 'fine', f.id);
    if (wasSentRecently(key)) continue;
    notifications.push({
      key,
      title: `💸 Multa non pagata — ${f.vehicle.plate}`,
      message: `€${f.amount} — ${f.reason} (${new Date(f.date).toLocaleDateString('it-IT')})`,
      actionUrl: `/fines`,
      actionLabel: 'Vai alle multe',
      targetUserId: f.vehicle.assignedUserId,
    });
  }
  return notifications;
}

// ── Mappa trigger → funzione di valutazione ──
const TRIGGER_EVALUATORS = {
  DOCUMENT_EXPIRY: evaluateDocumentExpiry,
  MAINTENANCE_DUE: evaluateMaintenanceDue,
  CONTRACT_EXPIRY: evaluateContractExpiry,
  PARCEL_DELAYED: evaluateParcelDelayed,
  VEHICLE_KM_THRESHOLD: evaluateVehicleKmThreshold,
  FINE_UNPAID: evaluateFineUnpaid,
};

// ═══════════════════════════════════════════
//  ESECUZIONE SINGOLA REGOLA
// ═══════════════════════════════════════════

async function executeRule(rule) {
  const evaluator = TRIGGER_EVALUATORS[rule.trigger];
  if (!evaluator) {
    logger.warn(`[RuleEngine] No evaluator for trigger: ${rule.trigger}`);
    return 0;
  }

  try {
    const notifications = await evaluator(rule);
    if (notifications.length === 0) return 0;

    // Recupera utenti target per ruolo
    const targetRoles = rule.notifyRoles || [];
    const roleUsers = targetRoles.length > 0
      ? await prisma.user.findMany({
          where: {
            role: { name: { in: targetRoles } },
            is_deleted: false,
          },
          select: { id: true }
        })
      : [];

    const roleUserIds = new Set(roleUsers.map(u => u.id));
    let sentCount = 0;

    for (const notif of notifications) {
      // Invia agli utenti dei ruoli target
      const targetIds = new Set(roleUserIds);
      // Se c'è un utente direttamente coinvolto, aggiungi anche lui
      if (notif.targetUserId) targetIds.add(notif.targetUserId);

      for (const userId of targetIds) {
        try {
          await sendNotification({
            userId,
            title: notif.title,
            message: notif.message,
            type: rule.notifyType || 'warning',
            ruleId: rule.id,
            actionUrl: notif.actionUrl,
            actionLabel: notif.actionLabel,
          });
          sentCount++;
        } catch (err) {
          logger.error(`[RuleEngine] Error sending notification`, { ruleId: rule.id, userId, error: err.message });
        }
      }
      markSent(notif.key);
    }

    // Aggiorna lastRunAt sulla regola
    await prisma.notificationRule.update({
      where: { id: rule.id },
      data: { lastRunAt: new Date() },
    });

    return sentCount;
  } catch (err) {
    logger.error(`[RuleEngine] Error executing rule ${rule.id}`, { error: err.message, stack: err.stack });
    return 0;
  }
}

// ═══════════════════════════════════════════
//  CICLO PRINCIPALE — esegue tutte le regole attive
// ═══════════════════════════════════════════

async function runAllRules() {
  try {
    const rules = await prisma.notificationRule.findMany({ where: { active: true } });
    if (rules.length === 0) return;

    logger.info(`[RuleEngine] Executing ${rules.length} active rules`);
    let totalSent = 0;

    for (const rule of rules) {
      const sent = await executeRule(rule);
      totalSent += sent;
    }

    cleanupDedupCache();
    if (totalSent > 0) {
      logger.info(`[RuleEngine] Cycle complete: ${totalSent} notifications sent`);
    }
  } catch (err) {
    logger.error('[RuleEngine] Cycle error', { error: err.message, stack: err.stack });
  }
}

// ═══════════════════════════════════════════
//  INIZIALIZZAZIONE SCHEDULER
// ═══════════════════════════════════════════

let schedulerTask = null;

function startRuleEngine() {
  // Esegui ogni mattina alle 8:00 e ogni sera alle 18:00
  schedulerTask = cron.schedule('0 8,18 * * *', () => {
    logger.info('[RuleEngine] Scheduled rule evaluation started');
    runAllRules();
  });
  logger.info('[RuleEngine] Started — runs at 08:00 and 18:00 daily');
}

function stopRuleEngine() {
  if (schedulerTask) {
    schedulerTask.stop();
    schedulerTask = null;
    logger.info('[RuleEngine] Stopped');
  }
}

module.exports = {
  startRuleEngine,
  stopRuleEngine,
  runAllRules,      // Per esecuzione manuale da API
  executeRule,      // Per esecuzione singola regola manuale
};
