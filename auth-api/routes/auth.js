const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const prisma = require('../lib/prisma');

const { authenticateToken } = require('../middleware/auth');
const { validateLogin, validateRegister } = require('../middleware/validation');
const { logger, auditLog } = require('../middleware/logger');
const { csrfProtection, addCSRFToken } = require('../middleware/csrf');
const rateLimiters = require('../middleware/rateLimiters');
const { emailPasswordReset } = require('../services/emailService');

// 2FA TOTP
const { authenticator } = require('otplib');

// JWT expiry configurable via env (default 8h for comfortable testing sessions)
const JWT_EXPIRY = process.env.JWT_EXPIRY || '8h';
const JWT_EXPIRY_MS = (() => {
  const m = JWT_EXPIRY.match(/^(\d+)(h|m|d)$/);
  if (!m) return 8 * 3600_000;
  const n = Number(m[1]);
  return m[2] === 'h' ? n * 3600_000 : m[2] === 'd' ? n * 86400_000 : n * 60_000;
})();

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

    // 🔑 2FA check: if enabled, return a temporary pre-auth token
    if (user.twoFactorEnabled) {
      const preAuthToken = jwt.sign(
        { id: user.id, email: user.email, preAuth: true },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
      );
      return res.json({
        requires2FA: true,
        preAuthToken,
        user: { id: user.id, name: user.name }
      });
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
      { expiresIn: JWT_EXPIRY }
    );
    
    auditLog('USER_LOGIN', user.id, { email, roleId: user.roleId });

    // Set JWT as httpOnly cookie (primary auth channel)
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: JWT_EXPIRY_MS,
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

    const hashed = await bcrypt.hash(password, 12);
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

// ═══════════════════════════════════════════════════════════════════════════
// 🔐 PASSWORD RESET
// ═══════════════════════════════════════════════════════════════════════════

// POST /forgot-password — Invia email con link di reset
router.post('/forgot-password', rateLimiters.passwordChange, async (req, res) => {
  const { email } = req.body;
  try {
    if (!email) return res.status(400).json({ message: 'Email obbligatoria' });

    const user = await prisma.user.findFirst({
      where: { email: email.trim().toLowerCase(), is_deleted: false }
    });

    // SEMPRE risposta OK per prevenire enumerazione utenti
    if (!user) {
      logger.info('Password reset requested for unknown email', { email });
      return res.json({ message: 'Se l\'email esiste, riceverai un link di reset.' });
    }

    // Genera token univoco + scadenza 1h
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: resetToken,
        passwordResetExpires: resetExpires
      }
    });

    // Invia email
    await emailPasswordReset(user, resetToken).catch(err => {
      logger.error('Failed to send reset email', { error: err.message });
    });

    auditLog('PASSWORD_RESET_REQUESTED', user.id, { email });
    logger.info('Password reset token generated', { userId: user.id, email });

    res.json({ message: 'Se l\'email esiste, riceverai un link di reset.' });
  } catch (err) {
    logger.error('Forgot password error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// POST /reset-password — Verifica token e aggiorna password
router.post('/reset-password', rateLimiters.passwordChange, async (req, res) => {
  const { token: resetToken, password } = req.body;
  try {
    if (!resetToken || !password) {
      return res.status(400).json({ message: 'Token e nuova password obbligatori' });
    }
    if (password.length < 8 || !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      return res.status(400).json({ message: 'La password deve avere almeno 8 caratteri con maiuscola, minuscola e numero' });
    }

    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: resetToken,
        passwordResetExpires: { gte: new Date() },
        is_deleted: false
      }
    });

    if (!user) {
      return res.status(400).json({ message: 'Token non valido o scaduto' });
    }

    const hashed = await bcrypt.hash(password, 12);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashed,
        passwordResetToken: null,
        passwordResetExpires: null
      }
    });

    auditLog('PASSWORD_RESET_COMPLETED', user.id, { email: user.email });
    logger.info('Password reset completed', { userId: user.id });

    res.json({ message: 'Password aggiornata con successo. Puoi effettuare il login.' });
  } catch (err) {
    logger.error('Reset password error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// 🔑 TWO-FACTOR AUTHENTICATION (TOTP)
// ═══════════════════════════════════════════════════════════════════════════

// POST /2fa/setup — Genera un secret TOTP e restituisce URI per QR
router.post('/2fa/setup', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    if (user.twoFactorEnabled) {
      return res.status(400).json({ error: '2FA già attiva. Disattivala prima di generare un nuovo secret.' });
    }

    // Genera secret
    const secret = authenticator.generateSecret();

    // Salva secret (non ancora attivo)
    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorSecret: secret }
    });

    // otpauth URI per Google Authenticator / Authy
    const otpauthUrl = authenticator.keyuri(user.email, 'Logsy', secret);

    res.json({
      secret,
      otpauthUrl,
      message: 'Scansiona il QR con la tua app authenticator, poi verifica con un codice OTP.'
    });
  } catch (err) {
    logger.error('2FA setup error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore setup 2FA' });
  }
});

// POST /2fa/verify — Verifica OTP e attiva 2FA
router.post('/2fa/verify', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp) return res.status(400).json({ error: 'Codice OTP obbligatorio' });

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !user.twoFactorSecret) {
      return res.status(400).json({ error: 'Esegui prima il setup 2FA' });
    }

    const isValid = authenticator.check(otp, user.twoFactorSecret);
    if (!isValid) {
      return res.status(400).json({ error: 'Codice OTP non valido. Riprova.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: true }
    });

    auditLog('2FA_ENABLED', user.id, { email: user.email });
    logger.info('2FA enabled for user', { userId: user.id });

    res.json({ message: '✅ Autenticazione a due fattori attivata con successo!' });
  } catch (err) {
    logger.error('2FA verify error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore verifica 2FA' });
  }
});

// POST /2fa/validate — Valida OTP durante il login (usa preAuthToken)
router.post('/2fa/validate', rateLimiters.login, async (req, res) => {
  try {
    const { preAuthToken, otp } = req.body;
    if (!preAuthToken || !otp) {
      return res.status(400).json({ message: 'Token e codice OTP obbligatori' });
    }

    // Verifica pre-auth token
    let decoded;
    try {
      decoded = jwt.verify(preAuthToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ message: 'Sessione scaduta. Effettua di nuovo il login.' });
    }

    if (!decoded.preAuth) {
      return res.status(400).json({ message: 'Token non valido' });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: { role: true }
    });

    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({ message: '2FA non configurata per questo utente' });
    }

    const isValid = authenticator.check(otp, user.twoFactorSecret);
    if (!isValid) {
      logger.warn('2FA validation failed', { userId: user.id });
      return res.status(401).json({ message: 'Codice OTP non valido' });
    }

    // OTP valido → genera JWT completo
    const token = jwt.sign(
      { id: user.id, email: user.email, roleId: user.roleId, role: user.role.name },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRY }
    );

    auditLog('USER_LOGIN_2FA', user.id, { email: user.email });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: JWT_EXPIRY_MS,
      path: '/'
    });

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
    logger.error('2FA validate error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore validazione 2FA' });
  }
});

// POST /2fa/disable — Disattiva 2FA (richiede password)
router.post('/2fa/disable', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'Password obbligatoria per disattivare 2FA' });

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'Utente non trovato' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Password non corretta' });

    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false, twoFactorSecret: null }
    });

    auditLog('2FA_DISABLED', user.id, { email: user.email });
    logger.info('2FA disabled for user', { userId: user.id });

    res.json({ message: '2FA disattivata.' });
  } catch (err) {
    logger.error('2FA disable error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore disattivazione 2FA' });
  }
});

// GET /2fa/status — Stato 2FA dell'utente corrente
router.get('/2fa/status', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { twoFactorEnabled: true }
    });
    res.json({ enabled: user?.twoFactorEnabled || false });
  } catch (err) {
    res.status(500).json({ error: 'Errore' });
  }
});

module.exports = router;
