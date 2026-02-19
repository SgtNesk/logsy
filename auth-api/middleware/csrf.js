const crypto = require('crypto');

// Store CSRF tokens in memory (should use Redis in production)
const csrfTokens = new Map();
const CSRF_TTL_MS = parseInt(process.env.CSRF_TTL_MS || `${60 * 60 * 1000}`, 10);
const CSRF_MAX_SESSIONS = parseInt(process.env.CSRF_MAX_SESSIONS || '10000', 10);

const pruneExpiredTokens = () => {
  const now = Date.now();
  for (const [sessionId, entry] of csrfTokens.entries()) {
    if (!entry || !entry.expiresAt || entry.expiresAt <= now) {
      csrfTokens.delete(sessionId);
    }
  }
};

const pruneOverflowTokens = () => {
  if (csrfTokens.size <= CSRF_MAX_SESSIONS) return;
  const entries = Array.from(csrfTokens.entries()).sort((a, b) => {
    const expA = a[1]?.expiresAt || 0;
    const expB = b[1]?.expiresAt || 0;
    return expA - expB;
  });
  const toDelete = csrfTokens.size - CSRF_MAX_SESSIONS;
  for (let i = 0; i < toDelete; i++) {
    csrfTokens.delete(entries[i][0]);
  }
};

// Generate CSRF token
const generateCSRFToken = (sessionId) => {
  pruneExpiredTokens();
  const token = crypto.randomBytes(32).toString('hex');
  csrfTokens.set(sessionId, {
    token,
    expiresAt: Date.now() + CSRF_TTL_MS,
  });
  pruneOverflowTokens();
  return token;
};

// Verify CSRF token
const verifyCSRFToken = (sessionId, token) => {
  const storedEntry = csrfTokens.get(sessionId);
  if (!storedEntry) return false;

  if (!storedEntry.expiresAt || storedEntry.expiresAt <= Date.now()) {
    csrfTokens.delete(sessionId);
    return false;
  }

  const storedToken = storedEntry.token;
  if (!storedToken) return false;
  
  // Use timing-safe comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(token || ''),
      Buffer.from(storedToken)
    );
  } catch (err) {
    return false;
  }
};

// CSRF middleware - protect state-changing operations
const csrfProtection = (req, res, next) => {
  // GET requests don't need CSRF protection
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  
  // Always key on req.ip so the token issued on /csrf-token (no JWT) and the
  // token validated here (JWT already decoded) use the same stable identifier.
  const sessionId = req.ip;
  
  // Check CSRF token from header or body
  const token = req.headers['x-csrf-token'] || req.body?.csrfToken;
  
  if (!token || !verifyCSRFToken(sessionId, token)) {
    return res.status(403).json({ error: 'CSRF token validation failed' });
  }
  
  next();
};

// Middleware to add CSRF token to response
const addCSRFToken = (req, res, next) => {
  const sessionId = req.ip;
  const token = generateCSRFToken(sessionId);
  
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
