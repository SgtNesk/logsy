// routes/audit.js — Audit log API
const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

function requireAdmin(req, res, next) {
  if (req.user?.role?.toLowerCase() !== 'admin')
    return res.status(403).json({ message: 'Accesso riservato agli admin' });
  next();
}

// GET /api/audit — all audit logs (admin only), filterable by entity
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { entityType, entityId, action, severity, limit = 50, offset = 0 } = req.query;
    const where = {};
    if (entityType) where.entityType = entityType;
    if (entityId)   where.entityId = parseInt(entityId);
    if (action)     where.action = action;
    if (severity)   where.severity = severity;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: Math.min(parseInt(limit), 200),
        skip: parseInt(offset),
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ total, logs });
  } catch (err) {
    logger.error('Errore recupero audit log', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// GET /api/audit/stats — statistiche audit per severity
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [total, bySeverity, exported, expiring] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.groupBy({
        by: ['severity'],
        _count: { severity: true },
      }),
      prisma.auditLog.count({ where: { exported: true } }),
      prisma.auditLog.count({ where: { expiresAt: { lte: new Date() } } }),
    ]);

    res.json({
      total,
      exported,
      expiring,
      bySeverity: bySeverity.map(g => ({ severity: g.severity, count: g._count.severity })),
    });
  } catch (err) {
    logger.error('Errore statistiche audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// POST /api/audit/export — esporta audit log come JSON (marca come exported)
router.post('/export', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { severity, from, to } = req.body;
    const where = { exported: false };
    if (severity) where.severity = severity;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) where.createdAt.lte = new Date(to + 'T23:59:59');
    }

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'asc' },
    });

    // Mark as exported
    if (logs.length > 0) {
      await prisma.auditLog.updateMany({
        where: { id: { in: logs.map(l => l.id) } },
        data: { exported: true },
      });
    }

    res.json({ exported: logs.length, data: logs });
  } catch (err) {
    logger.error('Errore esportazione audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// DELETE /api/audit/cleanup — elimina log scaduti (expiresAt < now)
router.delete('/cleanup', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const result = await prisma.auditLog.deleteMany({
      where: {
        expiresAt: { lte: new Date() },
        exported: true, // Solo se già esportati
      },
    });

    logger.info('Audit cleanup completed', { deleted: result.count, performedBy: req.user.id });
    res.json({ deleted: result.count });
  } catch (err) {
    logger.error('Errore cleanup audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// GET /api/audit/parcel/:id — audit trail for a specific parcel (admin only)
router.get('/parcel/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const parcelId = parseInt(req.params.id);
    const logs = await prisma.auditLog.findMany({
      where: { parcelId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(logs);
  } catch (err) {
    logger.error('Errore audit parcel', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// ═══════════════════════════════════════════
//  BACKUP FILES — listing + download
// ═══════════════════════════════════════════

// GET /api/audit/backups — lista file di backup JSON
router.get('/backups', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { listBackupFiles } = require('../services/auditBackupScheduler');
    const files = await listBackupFiles();
    res.json(files);
  } catch (err) {
    logger.error('Errore lista backup audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// GET /api/audit/backups/:filename — scarica un file di backup
router.get('/backups/:filename', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { getBackupContent } = require('../services/auditBackupScheduler');
    const content = await getBackupContent(req.params.filename);
    if (!content) {
      return res.status(404).json({ error: 'File non trovato' });
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
    res.send(content);
  } catch (err) {
    logger.error('Errore download backup audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// POST /api/audit/backups/generate — genera backup manuale
router.post('/backups/generate', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { exportDailyAuditLogs } = require('../services/auditBackupScheduler');
    const result = await exportDailyAuditLogs();
    res.json(result);
  } catch (err) {
    logger.error('Errore generazione backup audit', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

module.exports = router;
