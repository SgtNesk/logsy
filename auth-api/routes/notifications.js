const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { body, validationResult } = require('express-validator');

const router = express.Router();
const prisma = require('../lib/prisma');

// Get all notifications for current user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { type, read } = req.query;
    const userId = req.user.id;

    let query = { userId };
    if (type) query.type = type;
    if (read !== undefined) query.read = read === 'true';

    const notifications = await prisma.notification.findMany({
      where: query,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(notifications);
  } catch (err) {
    logger.error('Error fetching notifications:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get notification count (unread)
router.get('/count/unread', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const unreadCount = await prisma.notification.count({
      where: { userId, read: false },
    });

    res.json({ unreadCount });
  } catch (err) {
    logger.error('Error counting unread notifications:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark notification as read
router.put('/:id/read', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const userId = req.user.id;

    const notification = await prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true, readAt: new Date() },
    });

    res.json({ success: true, updated: notification.count });
  } catch (err) {
    logger.error('Error marking notification as read:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Dismiss notification (without reading)
router.put('/:id/dismiss', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const userId = req.user.id;

    const notification = await prisma.notification.updateMany({
      where: { id, userId },
      data: { dismissed: true },
    });

    res.json({ success: true, updated: notification.count });
  } catch (err) {
    logger.error('Error dismissing notification:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark all notifications as read
router.put('/read/all', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });

    res.json({ success: true, updated: result.count });
  } catch (err) {
    logger.error('Error marking all notifications as read:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete notification
router.delete('/:id', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const userId = req.user.id;

    await prisma.notification.deleteMany({
      where: { id, userId },
    });

    res.json({ success: true });
  } catch (err) {
    logger.error('Error deleting notification:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send notification (admin/dispatcher only)
router.post(
  '/',
  authenticateToken,
  csrfProtection,
  body('title').notEmpty().withMessage('Title is required'),
  body('message').notEmpty().withMessage('Message is required'),
  body('type')
    .isIn(['info', 'success', 'warning', 'error', 'alert'])
    .withMessage('Invalid notification type'),
  body('recipientId').optional().notEmpty().withMessage('Invalid recipient'),
  async (req, res) => {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      // Check admin role (case-insensitive)
      const userRole = req.user.role?.toLowerCase();
      if (userRole !== 'admin' && userRole !== 'dispatcher') {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const { title, message, type, recipientId, parcelId } = req.body;

      // Create notification
      const notification = await prisma.notification.create({
        data: {
          userId: recipientId || req.user.id,
          title,
          message,
          type,
          parcelId,
          createdAt: new Date(),
        },
      });

      // Emit real-time notification
      if (global.io) {
        global.io.to(`user:${recipientId || req.user.id}`).emit('notification', {
          id: notification.id,
          title,
          message,
          type,
          timestamp: new Date().toISOString(),
        });
      }

      res.json({ success: true, notification });
    } catch (err) {
      logger.error('Error creating notification:', { error: err.message });
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// ═══════════════════════════════════════════
//  NOTIFICATION RULES — admin CRUD
// ═══════════════════════════════════════════

// GET /api/notifications/rules — lista regole
router.get('/rules', authenticateToken, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin può gestire le regole' });
    }

    const rules = await prisma.notificationRule.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { notifications: true } } },
    });

    res.json(rules);
  } catch (err) {
    logger.error('Error fetching notification rules:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/notifications/rules — crea regola
router.post('/rules', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin può creare regole' });
    }

    const {
      name, description, trigger, active = true,
      daysBeforeExpiry, kmThreshold, delayHours, customCondition,
      notifyRoles, notifyType = 'warning', cronExpression = '0 8 * * *'
    } = req.body;

    if (!name || !trigger || !notifyRoles || notifyRoles.length === 0) {
      return res.status(400).json({ error: 'name, trigger, notifyRoles required' });
    }

    const rule = await prisma.notificationRule.create({
      data: {
        name, description, trigger, active,
        daysBeforeExpiry: daysBeforeExpiry ? parseInt(daysBeforeExpiry) : null,
        kmThreshold: kmThreshold ? parseInt(kmThreshold) : null,
        delayHours: delayHours ? parseInt(delayHours) : null,
        customCondition: customCondition || null,
        notifyRoles, notifyType, cronExpression,
      },
    });

    logger.info('Notification rule created', { ruleId: rule.id, name, createdBy: req.user.id });
    res.status(201).json(rule);
  } catch (err) {
    logger.error('Error creating notification rule:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/notifications/rules/:id — aggiorna regola
router.patch('/rules/:id', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin può aggiornare regole' });
    }

    const id = parseInt(req.params.id);
    const {
      name, description, trigger, active,
      daysBeforeExpiry, kmThreshold, delayHours, customCondition,
      notifyRoles, notifyType, cronExpression
    } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (trigger !== undefined) updateData.trigger = trigger;
    if (active !== undefined) updateData.active = active;
    if (daysBeforeExpiry !== undefined) updateData.daysBeforeExpiry = daysBeforeExpiry ? parseInt(daysBeforeExpiry) : null;
    if (kmThreshold !== undefined) updateData.kmThreshold = kmThreshold ? parseInt(kmThreshold) : null;
    if (delayHours !== undefined) updateData.delayHours = delayHours ? parseInt(delayHours) : null;
    if (customCondition !== undefined) updateData.customCondition = customCondition;
    if (notifyRoles !== undefined) updateData.notifyRoles = notifyRoles;
    if (notifyType !== undefined) updateData.notifyType = notifyType;
    if (cronExpression !== undefined) updateData.cronExpression = cronExpression;

    const rule = await prisma.notificationRule.update({
      where: { id },
      data: updateData,
    });

    logger.info('Notification rule updated', { ruleId: id, updatedBy: req.user.id });
    res.json(rule);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Regola non trovata' });
    logger.error('Error updating notification rule:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/notifications/rules/:id — elimina regola
router.delete('/rules/:id', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin può eliminare regole' });
    }

    const id = parseInt(req.params.id);
    await prisma.notificationRule.delete({ where: { id } });

    logger.info('Notification rule deleted', { ruleId: id, deletedBy: req.user.id });
    res.json({ success: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Regola non trovata' });
    logger.error('Error deleting notification rule:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/notifications/rules/:id/execute — esecuzione manuale regola
router.post('/rules/:id/execute', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin può eseguire regole manualmente' });
    }

    const id = parseInt(req.params.id);
    const rule = await prisma.notificationRule.findUnique({ where: { id } });
    if (!rule) return res.status(404).json({ error: 'Regola non trovata' });
    if (!rule.active) return res.status(400).json({ error: 'Regola disattivata' });

    const { executeRule } = require('../services/notificationRuleEngine');
    const sent = await executeRule(rule);

    logger.info('Notification rule executed manually', { ruleId: id, sent, triggeredBy: req.user.id });
    res.json({ success: true, notificationsSent: sent });
  } catch (err) {
    logger.error('Error executing notification rule:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/notifications/rules/run-all — esecuzione manuale di tutte le regole attive
router.post('/rules/run-all', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const userRole = req.user.role?.toLowerCase();
    if (userRole !== 'admin') {
      return res.status(403).json({ error: 'Solo admin' });
    }

    const { runAllRules } = require('../services/notificationRuleEngine');
    const total = await runAllRules();

    logger.info('All notification rules executed manually', { total, triggeredBy: req.user.id });
    res.json({ success: true, totalNotificationsSent: total });
  } catch (err) {
    logger.error('Error running all notification rules:', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
