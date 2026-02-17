// routes/audit.js — Audit log API
const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { logger } = require('../middleware/logger');

const prisma = new PrismaClient();

function requireAdmin(req, res, next) {
  if (req.user?.role?.toLowerCase() !== 'admin')
    return res.status(403).json({ message: 'Accesso riservato agli admin' });
  next();
}

// GET /api/audit — all audit logs (admin only), filterable by entity
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { entityType, entityId, action, limit = 50, offset = 0 } = req.query;
    const where = {};
    if (entityType) where.entityType = entityType;
    if (entityId)   where.entityId = parseInt(entityId);
    if (action)     where.action = action;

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

// GET /api/audit/parcel/:id — audit trail for a specific parcel
router.get('/parcel/:id', authenticateToken, async (req, res) => {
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

module.exports = router;
