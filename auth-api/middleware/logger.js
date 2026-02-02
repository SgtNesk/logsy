const winston = require('winston');
const path = require('path');

// Sensitive fields to redact
const SENSITIVE_FIELDS = [
  'password',
  'token',
  'authorization',
  'apikey',
  'api_key',
  'secret',
  'credit_card',
  'ssn',
  'email', // Partially redact
  'phone'
];

// Redact sensitive data
const redactSensitiveData = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  
  const redacted = Array.isArray(obj) ? [...obj] : { ...obj };
  
  for (const key in redacted) {
    const lowerKey = key.toLowerCase();
    
    // Check if key contains sensitive field name
    const isSensitive = SENSITIVE_FIELDS.some(field => lowerKey.includes(field));
    
    if (isSensitive) {
      if (lowerKey.includes('email') && typeof redacted[key] === 'string') {
        // Partially redact email: u***@domain.com
        const email = redacted[key];
        const [local, domain] = email.split('@');
        redacted[key] = local.length > 2 
          ? `${local[0]}${'*'.repeat(local.length - 1)}@${domain}`
          : `***@${domain}`;
      } else {
        redacted[key] = '***REDACTED***';
      }
    } else if (typeof redacted[key] === 'object' && redacted[key] !== null) {
      // Recursively redact nested objects
      redacted[key] = redactSensitiveData(redacted[key]);
    }
  }
  
  return redacted;
};

// Custom format to redact sensitive data
const redactFormat = winston.format((info) => {
  return {
    ...info,
    message: typeof info.message === 'object' 
      ? redactSensitiveData(info.message)
      : info.message,
    meta: info.meta ? redactSensitiveData(info.meta) : undefined
  };
});

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    redactFormat(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'logsy-api' },
  transports: [
    // Write errors to error.log
    new winston.transports.File({ 
      filename: path.join(__dirname, '../logs/error.log'), 
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    // Write all logs to combined.log
    new winston.transports.File({ 
      filename: path.join(__dirname, '../logs/combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5
    })
  ]
});

// If not production, also log to console
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Request logging middleware
const requestLogger = (req, res, next) => {
  const startTime = Date.now();
  
  // Log request
  logger.info('Incoming request', {
    method: req.method,
    url: req.url,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('user-agent')
  });
  
  // Log response
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`
    });
  });
  
  next();
};

// Audit log for critical actions
const auditLog = (action, userId, details = {}) => {
  logger.info('Audit log', {
    action,
    userId,
    details: redactSensitiveData(details),
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  logger,
  requestLogger,
  auditLog,
  redactSensitiveData
};
