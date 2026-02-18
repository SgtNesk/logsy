const crypto = require('crypto');

// Store CSRF tokens in memory (should use Redis in production)
const csrfTokens = new Map();

// Generate CSRF token
const generateCSRFToken = (sessionId) => {
  const token = crypto.randomBytes(32).toString('hex');
  csrfTokens.set(sessionId, token);
  return token;
};

// Verify CSRF token
const verifyCSRFToken = (sessionId, token) => {
  const storedToken = csrfTokens.get(sessionId);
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
