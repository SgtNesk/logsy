const jwt = require('jsonwebtoken');
const { logger } = require('./logger');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  // Priority: httpOnly cookie → Authorization header → query param (label previews)
  const token = req.cookies?.token
    || (authHeader && authHeader.split(' ')[1])
    || req.query.token;

  if (!token) return res.status(401).json({ message: 'Token mancante' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      logger.error("Token verification error", { error: err.message });
      return res.status(403).json({ message: 'Token non valido' });
    }
    if (user.preAuth || !user.role) {
      return res.status(401).json({message: 'Completa il login per continuare'});
    }
    req.user = user;
    logger.info("Token verified for user", { email: user.email, role: user.role });
    next();
  });
}

// Middleware per controllare un ruolo specifico
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Token mancante' });
    }

    const userRole = req.user?.role?.toLowerCase();
    const normalizedRoles = allowedRoles.map(r => r.toLowerCase());

    if (!normalizedRoles.includes(userRole)) {
      return res.status(403).json({ 
        message: `Accesso riservato a: ${allowedRoles.join(', ')}` 
      });
    }

    next();
  };
}

// Shortcut: Solo Admin
function requireAdmin(req, res, next) {
  return requireRole(['Admin'])(req, res, next);
}

// Shortcut: Solo Driver
function requireDriver(req, res, next) {
  return requireRole(['Driver'])(req, res, next);
}

// Shortcut: Admin o Dispatcher
function requireAdminOrDispatcher(req, res, next) {
  return requireRole(['Admin', 'Dispatcher'])(req, res, next);
}

module.exports = { 
  authenticateToken,
  requireRole,
  requireAdmin,
  requireDriver,
  requireAdminOrDispatcher
};
