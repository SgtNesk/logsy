const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const prisma = require('../lib/prisma');

const { validateLogin, validateRegister } = require('../middleware/validation');
const { logger, auditLog } = require('../middleware/logger');
const { csrfProtection, addCSRFToken } = require('../middleware/csrf');
const rateLimiters = require('../middleware/rateLimiters');

// GET CSRF token
router.get('/csrf-token', addCSRFToken, (req, res) => {
  res.json({ csrfToken: res.locals.csrfToken });
});

// LOGIN
router.post('/login', rateLimiters.login, validateLogin, async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findFirst({
      where: { email, is_deleted: false },
      include: { role: true } // includi il nome del ruolo
    });
    

    if (!user) {
      logger.warn(`Login failed: user not found`, { email });
      // Generic message to prevent user enumeration
      return res.status(401).json({ message: 'Credenziali non valide' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      logger.warn(`Login failed: invalid password`, { email });
      return res.status(401).json({ message: 'Credenziali non valide' });
    }

    // payload minimale, e sicuro
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        roleId: user.roleId,
        role: user.role.name // 👈 leggibile nel frontend
      },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    auditLog('USER_LOGIN', user.id, { email, roleId: user.roleId });

    // Set JWT as httpOnly cookie (primary auth channel)
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 1000, // 1h — matches JWT expiry
      path: '/'
    });

    res.json({
      token, // still returned for Socket.io handshake
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        surname: user.surname,
        role: { name: user.role.name }
      }
    });
  } catch (err) {
    logger.error("Login error:", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// REGISTRAZIONE
// Default role ID for self-registration (Driver). Admin can promote users later.
const DEFAULT_ROLE_ID = 2; // Driver

router.post('/register', rateLimiters.register, validateRegister, async (req, res) => {
  const { name, surname, email, password } = req.body;
  // roleId is NEVER accepted from the client — always forced to Driver
  const roleId = DEFAULT_ROLE_ID;
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "Email già registrata" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        name,
        surname,
        email,
        password: hashed,
        roleId 
      }
    });

    auditLog('USER_REGISTER', newUser.id, { email, roleId });
    res.status(201).json({ user_id: newUser.id });
  } catch (err) {
    logger.error("Registration error:", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// LOGOUT — clear httpOnly cookie
router.post('/logout', (req, res) => {
  res.clearCookie('token', { httpOnly: true, sameSite: 'strict', path: '/' });
  res.json({ message: 'Logout effettuato' });
});

module.exports = router;
