/**
 * Audit Backup Scheduler — Esporta giornalmente i log in file JSON,
 * elimina i record dal DB dopo 30 giorni, pulisce i file vecchi di 30 giorni.
 */
const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');
const { logger } = require('../middleware/logger');

const BACKUP_DIR = path.resolve(__dirname, '../uploads/audit-backups');
const RETENTION_DAYS = 30;

// Assicurati che la directory esista
function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    logger.info(`[AuditBackup] Created backup directory: ${BACKUP_DIR}`);
  }
}

// ═══════════════════════════════════════════
//  EXPORT GIORNALIERO
// ═══════════════════════════════════════════

async function exportDailyAuditLogs() {
  ensureBackupDir();

  const today = new Date().toISOString().split('T')[0];
  const filename = `audit-${today}.json`;
  const filepath = path.join(BACKUP_DIR, filename);

  try {
    // Trova log non ancora esportati
    const logs = await prisma.auditLog.findMany({
      where: { exported: false },
      orderBy: { createdAt: 'asc' },
    });

    if (logs.length === 0) {
      logger.info('[AuditBackup] No unexported logs found');
      return { exported: 0, file: null };
    }

    // Scrivi file JSON
    const backupData = {
      exportedAt: new Date().toISOString(),
      period: today,
      count: logs.length,
      logs: logs,
    };

    // Se il file esiste già (es. eseguito due volte), mergia
    let existingData = [];
    if (fs.existsSync(filepath)) {
      try {
        const existing = JSON.parse(fs.readFileSync(filepath, 'utf8'));
        existingData = existing.logs || [];
      } catch (_) {}
    }

    const mergedLogs = [...existingData, ...logs];
    backupData.logs = mergedLogs;
    backupData.count = mergedLogs.length;

    fs.writeFileSync(filepath, JSON.stringify(backupData, null, 2), 'utf8');

    // Segna come esportati nel DB
    await prisma.auditLog.updateMany({
      where: { id: { in: logs.map(l => l.id) } },
      data: { exported: true },
    });

    logger.info(`[AuditBackup] Exported ${logs.length} logs to ${filename}`);
    return { exported: logs.length, file: filename };
  } catch (err) {
    logger.error('[AuditBackup] Export error', { error: err.message, stack: err.stack });
    return { exported: 0, file: null, error: err.message };
  }
}

// ═══════════════════════════════════════════
//  CLEANUP DB — rimuovi log esportati > 30 giorni
// ═══════════════════════════════════════════

async function cleanupExpiredLogs() {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - RETENTION_DAYS);

    const result = await prisma.auditLog.deleteMany({
      where: {
        exported: true,
        createdAt: { lte: cutoff },
      },
    });

    if (result.count > 0) {
      logger.info(`[AuditBackup] Cleaned up ${result.count} expired audit logs (older than ${RETENTION_DAYS} days)`);
    }

    return result.count;
  } catch (err) {
    logger.error('[AuditBackup] Cleanup error', { error: err.message });
    return 0;
  }
}

// ═══════════════════════════════════════════
//  CLEANUP FILE — rimuovi file JSON > 30 giorni
// ═══════════════════════════════════════════

function cleanupOldBackupFiles() {
  ensureBackupDir();
  try {
    const files = fs.readdirSync(BACKUP_DIR).filter(f => f.startsWith('audit-') && f.endsWith('.json'));
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    let removed = 0;

    for (const file of files) {
      const filepath = path.join(BACKUP_DIR, file);
      const stat = fs.statSync(filepath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(filepath);
        removed++;
        logger.info(`[AuditBackup] Removed old backup file: ${file}`);
      }
    }

    return removed;
  } catch (err) {
    logger.error('[AuditBackup] File cleanup error', { error: err.message });
    return 0;
  }
}

// ═══════════════════════════════════════════
//  LISTA BACKUPS (per API)
// ═══════════════════════════════════════════

function listBackupFiles() {
  ensureBackupDir();
  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.startsWith('audit-') && f.endsWith('.json'))
      .map(f => {
        const filepath = path.join(BACKUP_DIR, f);
        const stat = fs.statSync(filepath);
        return {
          filename: f,
          date: f.replace('audit-', '').replace('.json', ''),
          size: stat.size,
          createdAt: stat.birthtime || stat.mtime,
        };
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    return files;
  } catch (err) {
    return [];
  }
}

function getBackupContent(filename) {
  const filepath = path.join(BACKUP_DIR, filename);
  if (!fs.existsSync(filepath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filepath, 'utf8'));
  } catch (err) {
    return null;
  }
}

// ═══════════════════════════════════════════
//  CRON SCHEDULER
// ═══════════════════════════════════════════

let dailyExportTask = null;
let weeklyCleanupTask = null;

function startAuditBackupScheduler() {
  // Export giornaliero alle 03:00
  dailyExportTask = cron.schedule('0 3 * * *', async () => {
    logger.info('[AuditBackup] Daily export started');
    await exportDailyAuditLogs();
    await cleanupExpiredLogs();
  });

  // Pulizia file settimanale ogni domenica alle 04:00
  weeklyCleanupTask = cron.schedule('0 4 * * 0', () => {
    logger.info('[AuditBackup] Weekly file cleanup started');
    cleanupOldBackupFiles();
  });

  logger.info('[AuditBackup] Started — daily export@03:00, file cleanup@Sun 04:00');
}

function stopAuditBackupScheduler() {
  [dailyExportTask, weeklyCleanupTask].forEach(t => t && t.stop());
  dailyExportTask = weeklyCleanupTask = null;
  logger.info('[AuditBackup] Stopped');
}

module.exports = {
  startAuditBackupScheduler,
  stopAuditBackupScheduler,
  exportDailyAuditLogs,
  cleanupExpiredLogs,
  cleanupOldBackupFiles,
  listBackupFiles,
  getBackupContent,
};
