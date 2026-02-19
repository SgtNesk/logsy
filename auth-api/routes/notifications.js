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
      data: { read: true },
    });

    res.json({ success: true, updated: notification.count });
  } catch (err) {
    logger.error('Error marking notification as read:', { error: err.message });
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

module.exports = router;
