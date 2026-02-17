const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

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
      return res.status(401).json({ message: 'User not found' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      logger.warn(`Login failed: invalid password`, { email });
      return res.status(401).json({ message: 'Invalid password' });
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
    res.json({
      token,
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
router.post('/register', rateLimiters.register, validateRegister, async (req, res) => {
  const { name, surname, email, password, roleId } = req.body; 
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

module.exports = router;
