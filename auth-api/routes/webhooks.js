/**
 * /api/webhooks — CRUD webhook + log consegne
 *
 * GET    /api/webhooks              Lista webhook
 * POST   /api/webhooks              Crea webhook
 * PUT    /api/webhooks/:id          Aggiorna webhook
 * DELETE /api/webhooks/:id          Elimina webhook
 * GET    /api/webhooks/:id/logs     Log consegne
 * POST   /api/webhooks/:id/test     Test delivery (evento parcel.test)
 */
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { dispatch, validateWebhookUrl } = require('../services/webhookService');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

const SUPPORTED_EVENTS = [
  'parcel.created', 'parcel.status_changed', 'parcel.delivered',
  'parcel.failed', 'shipment.created', '*',
];

// GET /api/webhooks
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  const hooks = await prisma.webhook.findMany({ orderBy: { createdAt: 'desc' } });
  // Maschera il secret
  res.json(hooks.map((h) => ({ ...h, secret: h.secret.slice(0, 4) + '****' })));
});

// POST /api/webhooks
router.post('/', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  const { url, events, description, secret } = req.body;
  if (!url) return res.status(400).json({ error: 'url obbligatorio' });

  // SSRF check
  try { await validateWebhookUrl(url); } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  const invalidEvents = (events || []).filter((e) => !SUPPORTED_EVENTS.includes(e));
  if (invalidEvents.length > 0)
    return res.status(400).json({ error: `Eventi non supportati: ${invalidEvents.join(', ')}. Validi: ${SUPPORTED_EVENTS.join(', ')}` });

  const hook = await prisma.webhook.create({
    data: {
      url,
      secret: secret || crypto.randomBytes(32).toString('hex'),
      events: events || ['*'],
      description,
    },
  });
  res.status(201).json({ ...hook, secret: hook.secret }); // mostra secret solo alla creazione
});

// PUT /api/webhooks/:id
router.put('/:id', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  const id = parseInt(req.params.id);
  const { url, events, description, active } = req.body;
  // SSRF check on URL update
  if (url) {
    try { await validateWebhookUrl(url); } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  }
  try {
    const updated = await prisma.webhook.update({
      where: { id },
      data: { url, events, description, active },
    });
    res.json({ ...updated, secret: updated.secret.slice(0, 4) + '****' });
  } catch {
    res.status(404).json({ error: 'Webhook non trovato' });
  }
});

// DELETE /api/webhooks/:id
router.delete('/:id', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    await prisma.webhook.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Webhook eliminato' });
  } catch {
    res.status(404).json({ error: 'Webhook non trovato' });
  }
});

// GET /api/webhooks/:id/logs
router.get('/:id/logs', authenticateToken, requireAdmin, async (req, res) => {
  const logs = await prisma.webhookDelivery.findMany({
    where: { webhookId: parseInt(req.params.id) },
    orderBy: { sentAt: 'desc' },
    take: 50,
  });
  res.json(logs);
});

// POST /api/webhooks/:id/test
router.post('/:id/test', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const hook = await prisma.webhook.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!hook) return res.status(404).json({ error: 'Webhook non trovato' });

    const payload = { message: 'Test webhook da Logsy', timestamp: new Date().toISOString() };
    dispatch('parcel.test', payload).catch(() => {});
    res.json({ message: 'Test inviato (asincrono)' });
  } catch (err) {
    logger.error('Webhook test error', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

module.exports = router;
