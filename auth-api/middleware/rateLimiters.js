const rateLimit = require('express-rate-limit');

// Rate limiters for different endpoints
const endpointLimiters = {
  // Strict limit for login attempts
  login: rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many login attempts, please try again later',
    skipSuccessfulRequests: true,
    skipFailedRequests: false,
    keyGenerator: (req) => req.ip || req.connection.remoteAddress
  }),

  // Strict limit for registration
  register: rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // 3 registrations per hour
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many registration attempts, please try again later',
    keyGenerator: (req) => req.ip || req.connection.remoteAddress
  }),

  // Moderate limit for file uploads
  fileUpload: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // 10 uploads per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many file uploads, please wait before uploading again',
    keyGenerator: (req) => req.user?.id || req.ip
  }),

  // Moderate limit for search/queries
  search: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 30, // 30 searches per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many search requests, please wait before searching again',
    keyGenerator: (req) => req.user?.id || req.ip
  }),

  // Loose limit for general API access
  api: rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many requests, please try again later',
    keyGenerator: (req) => req.user?.id || req.ip
  }),

  // Very strict limit for password change
  passwordChange: rateLimit({
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    max: 3, // 3 attempts per day
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many password change attempts, please try again tomorrow',
    keyGenerator: (req) => req.user?.id || req.ip
  })
};

module.exports = endpointLimiters;
