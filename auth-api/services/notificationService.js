// services/notificationService.js
// Centralized service: creates DB notification + emits Socket.io event

const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');

/**
 * Create a notification in DB and push via Socket.io to the target user's room.
 *
 * @param {object} opts
 * @param {number}  opts.userId     - recipient user ID
 * @param {string}  opts.title      - notification title
 * @param {string}  opts.message    - notification body
 * @param {string}  [opts.type]     - info | success | warning | error | alert
 * @param {number}  [opts.parcelId] - related parcel ID
 * @param {number}  [opts.ruleId]   - notification rule that generated this
 * @param {string}  [opts.actionUrl]   - URL for interactive action
 * @param {string}  [opts.actionLabel] - Label for action button
 * @returns {Promise<object>} created Notification record
 */
async function sendNotification({ userId, title, message, type = 'info', parcelId = null, ruleId = null, actionUrl = null, actionLabel = null }) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        title,
        message,
        type,
        parcelId: parcelId || null,
        ruleId: ruleId || null,
        actionUrl: actionUrl || null,
        actionLabel: actionLabel || null,
      },
    });

    // Emit to user's personal room via global io
    if (global.io) {
      global.io.to(`user:${userId}`).emit('notification', {
        id: notification.id,
        title,
        message,
        type,
        parcelId,
        actionUrl,
        actionLabel,
        createdAt: notification.createdAt,
      });
    }

    return notification;
  } catch (err) {
    logger.error('Failed to send notification', { error: err.message, userId, title });
    return null;
  }
}

/**
 * Notify all admin users.
 */
async function notifyAdmins({ title, message, type = 'info', parcelId = null }) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: { name: 'admin' }, is_deleted: false },
      select: { id: true },
    });

    const results = await Promise.all(
      admins.map((admin) =>
        sendNotification({ userId: admin.id, title, message, type, parcelId })
      )
    );

    return results;
  } catch (err) {
    logger.error('Failed to notify admins', { error: err.message });
    return [];
  }
}

module.exports = { sendNotification, notifyAdmins };
