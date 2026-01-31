const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: 'Token mancante' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      console.error("Token verification error:", err.message);
      return res.status(403).json({ message: 'Token non valido' });
    }
    req.user = user;
    console.log("✅ Token verified for user:", user.email, "role:", user.role);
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
