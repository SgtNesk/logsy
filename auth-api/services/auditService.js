// services/auditService.js
// Persistent audit log service - records every meaningful action to DB

const { PrismaClient } = require('@prisma/client');
const { logger } = require('../middleware/logger');

const prisma = new PrismaClient();

/**
 * Record an audit log entry in the database.
 *
 * @param {object} opts
 * @param {string}  opts.entityType     - "parcel" | "vehicle" | "user" | "route" | etc.
 * @param {number}  opts.entityId       - ID of the changed entity
 * @param {string}  opts.action         - "status_change" | "create" | "update" | "delete"
 * @param {any}     [opts.oldValue]     - value before change (will be JSON-serialized)
 * @param {any}     [opts.newValue]     - value after change
 * @param {number}  opts.performedBy    - userId performing the action
 * @param {string}  opts.performedByName - human-readable name
 * @param {string}  [opts.note]         - optional note
 * @param {number}  [opts.parcelId]     - if action relates to a parcel
 * @returns {Promise<object>} created AuditLog record
 */
async function logAction({
  entityType,
  entityId,
  action,
  oldValue = null,
  newValue = null,
  performedBy,
  performedByName,
  note = null,
  parcelId = null,
}) {
  try {
    const entry = await prisma.auditLog.create({
      data: {
        entityType,
        entityId,
        action,
        oldValue: oldValue !== null ? oldValue : undefined,
        newValue: newValue !== null ? newValue : undefined,
        performedBy,
        performedByName,
        note,
        parcelId: parcelId || null,
      },
    });

    logger.info('Audit log entry created', {
      entityType,
      entityId,
      action,
      performedBy,
    });

    return entry;
  } catch (err) {
    // Audit logging must never break business logic - log error and continue
    logger.error('Failed to write audit log', { error: err.message, entityType, entityId, action });
    return null;
  }
}

module.exports = { logAction };
