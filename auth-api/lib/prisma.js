/**
 * Singleton PrismaClient instance.
 * All modules should require this instead of creating new PrismaClient().
 * Prevents connection-pool exhaustion in production.
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
