// routes/docExpiry.js — Document expiry alerts
const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdminOrDispatcher } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { sendNotification, notifyAdmins } = require('../services/notificationService');

const prisma = require('../lib/prisma');

// GET /api/doc-expiry — list docs expiring within N days (default 30)
router.get('/', authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days || '30') || 30, 1), 365);
    const now = new Date();
    const threshold = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const [vehicleDocs, employeeDocs] = await Promise.all([
      prisma.vehicleDocument.findMany({
        where: { expiresAt: { not: null, lte: threshold } },
        include: { vehicle: { select: { plate: true, model: true, assignedUserId: true } } },
        orderBy: { expiresAt: 'asc' },
      }),
      prisma.employeeDocument.findMany({
        where: { expiresAt: { not: null, lte: threshold } },
        include: { user: { select: { id: true, name: true, surname: true, email: true } } },
        orderBy: { expiresAt: 'asc' },
      }),
    ]);

    const alerts = [
      ...vehicleDocs.map(d => ({
        id: `vd-${d.id}`,
        type: 'vehicle',
        docId: d.id,
        docType: d.type,
        description: d.description,
        expiresAt: d.expiresAt,
        daysLeft: Math.ceil((new Date(d.expiresAt) - now) / (1000 * 60 * 60 * 24)),
        expired: new Date(d.expiresAt) < now,
        entity: `${d.vehicle.model} (${d.vehicle.plate})`,
        assignedUserId: d.vehicle.assignedUserId,
      })),
      ...employeeDocs.map(d => ({
        id: `ed-${d.id}`,
        type: 'employee',
        docId: d.id,
        docType: d.name,
        description: d.description,
        expiresAt: d.expiresAt,
        daysLeft: Math.ceil((new Date(d.expiresAt) - now) / (1000 * 60 * 60 * 24)),
        expired: new Date(d.expiresAt) < now,
        entity: `${d.user.name} ${d.user.surname}`,
        userId: d.user.id,
      })),
    ].sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));

    res.json({ days, total: alerts.length, alerts });
  } catch (err) {
    logger.error('Errore doc expiry', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

// POST /api/doc-expiry/check — trigger expiry check & send notifications (admin only)
router.post('/check', authenticateToken, csrfProtection, requireAdminOrDispatcher, async (req, res) => {
  try {
    const now = new Date();
    const thresholds = [7, 15, 30]; // days
    let notified = 0;

    for (const days of thresholds) {
      const from = new Date(now.getTime() + (days - 1) * 24 * 60 * 60 * 1000);
      const to   = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      // Vehicle docs expiring in exactly `days` days (±1 day window)
      const vDocs = await prisma.vehicleDocument.findMany({
        where: { expiresAt: { gte: from, lte: to } },
        include: { vehicle: { select: { plate: true, model: true } } },
      });

      for (const doc of vDocs) {
        await notifyAdmins({
          title: `⚠️ Documento veicolo in scadenza`,
          message: `"${doc.description}" per ${doc.vehicle.model} (${doc.vehicle.plate}) scade tra ${days} giorni.`,
          type: days <= 7 ? 'error' : 'warning',
        });
        notified++;
      }

      // Employee docs
      const eDocs = await prisma.employeeDocument.findMany({
        where: { expiresAt: { gte: from, lte: to } },
        include: { user: { select: { id: true, name: true, surname: true } } },
      });

      for (const doc of eDocs) {
        await notifyAdmins({
          title: `⚠️ Documento dipendente in scadenza`,
          message: `"${doc.name}" di ${doc.user.name} ${doc.user.surname} scade tra ${days} giorni.`,
          type: days <= 7 ? 'error' : 'warning',
        });
        // Also notify the employee directly
        await sendNotification({
          userId: doc.user.id,
          title: `⚠️ Il tuo documento scade tra ${days} giorni`,
          message: `"${doc.name}" scade tra ${days} giorni. Rinnovalo prima della scadenza.`,
          type: days <= 7 ? 'error' : 'warning',
        });
        notified++;
      }
    }

    res.json({ success: true, notified });
  } catch (err) {
    logger.error('Errore doc expiry check', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

module.exports = router;
