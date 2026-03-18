const crypto = require('crypto');
const { getRedisClient } = require('./cache');
const { logger } = require('./logger');

// In-memory fallback (used when Redis is unavailable)
const csrfMemory = new Map();
const CSRF_TTL_MS = parseInt(process.env.CSRF_TTL_MS || `${60 * 60 * 1000}`, 10);
const CSRF_TTL_S = Math.ceil(CSRF_TTL_MS / 1000);
const CSRF_MAX_SESSIONS = parseInt(process.env.CSRF_MAX_SESSIONS || '10000', 10);
const CSRF_KEY = (sessionId) => `csrf_token:${sessionId}`;

const pruneExpiredTokens = () => {
  const now = Date.now();
  for (const [sessionId, entry] of csrfMemory.entries()) {
    if (!entry || !entry.expiresAt || entry.expiresAt <= now) {
      csrfMemory.delete(sessionId);
    }
  }
};

const pruneOverflowTokens = () => {
  if (csrfMemory.size <= CSRF_MAX_SESSIONS) return;
  const entries = Array.from(csrfMemory.entries()).sort((a, b) => {
    const expA = a[1]?.expiresAt || 0;
    const expB = b[1]?.expiresAt || 0;
    return expA - expB;
  });
  const toDelete = csrfMemory.size - CSRF_MAX_SESSIONS;
  for (let i = 0; i < toDelete; i++) {
    csrfMemory.delete(entries[i][0]);
  }
};

// Generate CSRF token — stored in Redis, with in-memory fallback
const generateCSRFToken = async (sessionId) => {
  const token = crypto.randomBytes(32).toString('hex');
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(CSRF_KEY(sessionId), token, { EX: CSRF_TTL_S });
      return token;
    } catch (err) {
      logger.warn('CSRF Redis set failed, using memory fallback', { error: err.message });
    }
  }
  // Fallback: in-memory Map
  pruneExpiredTokens();
  csrfMemory.set(sessionId, { token, expiresAt: Date.now() + CSRF_TTL_MS });
  pruneOverflowTokens();
  return token;
};

// Verify CSRF token — checks Redis first, then in-memory fallback
const verifyCSRFToken = async (sessionId, token) => {
  const redis = getRedisClient();
  if (redis) {
    try {
      const stored = await redis.get(CSRF_KEY(sessionId));
      if (!stored) return false;
      try {
        return crypto.timingSafeEqual(Buffer.from(token || ''), Buffer.from(stored));
      } catch {
        return false;
      }
    } catch (err) {
      logger.warn('CSRF Redis get failed, using memory fallback', { error: err.message });
    }
  }
  // Fallback: in-memory Map
  const entry = csrfMemory.get(sessionId);
  if (!entry || entry.expiresAt <= Date.now()) {
    csrfMemory.delete(sessionId);
    return false;
  }
  try {
    return crypto.timingSafeEqual(Buffer.from(token || ''), Buffer.from(entry.token));
  } catch {
    return false;
  }
};

// CSRF middleware - protect state-changing operations
const csrfProtection = async (req, res, next) => {
  // GET requests don't need CSRF protection
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  
  // Always key on req.ip so the token issued on /csrf-token (no JWT) and the
  // token validated here (JWT already decoded) use the same stable identifier.
  const sessionId = req.ip;
  
  // Check CSRF token from header or body
  const token = req.headers['x-csrf-token'] || req.body?.csrfToken;
  
  if (!token || !(await verifyCSRFToken(sessionId, token))) {
    return res.status(403).json({ error: 'CSRF token validation failed' });
  }
  
  next();
};

// Middleware to add CSRF token to response
const addCSRFToken = async (req, res, next) => {
  const sessionId = req.ip;
  const token = await generateCSRFToken(sessionId);
  
  res.locals.csrfToken = token;
  res.set('X-CSRF-Token', token);
  
  next();
};

module.exports = {
  csrfProtection,
  addCSRFToken,
  generateCSRFToken,
  verifyCSRFToken
};
