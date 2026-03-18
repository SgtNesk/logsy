/**
 * L15 — Email notification service
 * Uses nodemailer with SMTP (configurable via ENV).
 * Falls back to console.log if SMTP not configured (dev mode).
 */
const nodemailer = require('nodemailer');
const { logger } = require('../middleware/logger');

// ─── Transporter ─────────────────────────────────────────────────────────────
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    // Dev mode: log to console instead of sending
    return null;
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: parseInt(SMTP_PORT || '587'),
    secure: parseInt(SMTP_PORT || '587') === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  return transporter;
}

const FROM = process.env.SMTP_FROM || 'Logsy <noreply@logsy.it>';
const APP_URL = process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:8080';

// ─── Sanitisation helpers ────────────────────────────────────────────────────

/** Strip CR/LF to prevent SMTP header injection */
function sanitizeHeader(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/** Validate email address format (basic) */
function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── Core send ───────────────────────────────────────────────────────────────
async function sendEmail({ to, subject, html, text }) {
  if (!to) return;

  // Sanitize inputs against header injection
  const safeTo = sanitizeHeader(to);
  const safeSubject = sanitizeHeader(subject);

  if (!isValidEmail(safeTo)) {
    logger.warn('📧 Invalid email address, skipping', { to: safeTo });
    return;
  }

  const t = getTransporter();
  if (!t) {
    // Dev fallback: structured logger only
    logger.info('📧 [EMAIL DEV] Would send email', { to: safeTo, subject: safeSubject });
    return;
  }

  try {
    await t.sendMail({ from: FROM, to: safeTo, subject: safeSubject, html, text });
    logger.info('📧 Email sent', { to: safeTo, subject: safeSubject });
  } catch (err) {
    // Never throw — email is non-blocking
    logger.error('📧 Email send failed', { to: safeTo, subject: safeSubject, error: err.message });
  }
}

// ─── Templates ───────────────────────────────────────────────────────────────
function wrap(title, body) {
  return `
<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"><style>
  body { font-family: Arial, sans-serif; background: #f8fafc; margin: 0; padding: 0; }
  .card { max-width: 560px; margin: 32px auto; background: #fff; border-radius: 8px;
          box-shadow: 0 1px 4px rgba(0,0,0,.1); overflow: hidden; }
  .header { background: #1e40af; color: #fff; padding: 24px 32px; }
  .header h1 { margin: 0; font-size: 20px; }
  .body { padding: 24px 32px; color: #374151; line-height: 1.6; }
  .body h2 { color: #1e40af; margin-top: 0; }
  .badge { display:inline-block; padding:3px 10px; border-radius:12px;
           font-size:13px; font-weight:600; }
  .badge-blue   { background:#dbeafe; color:#1d4ed8; }
  .badge-green  { background:#dcfce7; color:#16a34a; }
  .badge-red    { background:#fee2e2; color:#dc2626; }
  .badge-orange { background:#ffedd5; color:#ea580c; }
  .btn { display:inline-block; margin-top:16px; padding:10px 20px;
         background:#1e40af; color:#fff; border-radius:6px; text-decoration:none;
         font-weight:600; font-size:14px; }
  .footer { padding:16px 32px; background:#f1f5f9; color:#94a3b8; font-size:12px; }
</style></head>
<body>
  <div class="card">
    <div class="header"><h1>📦 Logsy — ${title}</h1></div>
    <div class="body">${body}</div>
    <div class="footer">Logsy Logistics Platform · Messaggio automatico, non rispondere.</div>
  </div>
</body>
</html>`;
}

// ─── Event emails ─────────────────────────────────────────────────────────────

/**
 * Nuovo pacco creato (notifica admin o mittente)
 */
async function emailParcelCreated(parcel, recipientEmail) {
  await sendEmail({
    to: recipientEmail,
    subject: `📦 Nuovo pacco registrato — ${parcel.code}`,
    text: `Pacco ${parcel.code} creato per ${parcel.recipientName}. Traccia su ${APP_URL}/tracking/${parcel.code}`,
    html: wrap('Nuovo Pacco', `
      <h2>Pacco registrato con successo</h2>
      <p>Un nuovo pacco è stato registrato nel sistema.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#6b7280">Codice</td><td><strong>${parcel.code}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Destinatario</td><td>${parcel.recipientName}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Indirizzo</td><td>${parcel.recipientAddress || '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Peso</td><td>${parcel.weight ? parcel.weight + ' kg' : '—'}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Stato</td><td><span class="badge badge-blue">In attesa</span></td></tr>
      </table>
      <a class="btn" href="${APP_URL}/tracking/${parcel.code}">🔍 Traccia il pacco</a>
    `),
  });
}

/**
 * Driver assegnato a rotta
 */
async function emailDriverAssigned(driver, route, parcelCount) {
  const email = driver.email;
  if (!email) return;
  await sendEmail({
    to: email,
    subject: `🚚 Nuova rotta assegnata — ${route.name}`,
    text: `Sei stato assegnato alla rotta ${route.name} con ${parcelCount} consegne.`,
    html: wrap('Rotta Assegnata', `
      <h2>Hai una nuova rotta!</h2>
      <p>Ciao <strong>${driver.name}</strong>, sei stato assegnato alla seguente rotta.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#6b7280">Rotta</td><td><strong>${route.name}</strong></td></tr>
        ${route.origin ? `<tr><td style="padding:6px 0;color:#6b7280">Partenza</td><td>${route.origin}</td></tr>` : ''}
        ${route.destination ? `<tr><td style="padding:6px 0;color:#6b7280">Destinazione</td><td>${route.destination}</td></tr>` : ''}
        <tr><td style="padding:6px 0;color:#6b7280">Consegne</td><td><strong>${parcelCount}</strong></td></tr>
      </table>
      <a class="btn" href="${APP_URL}">▶ Apri app driver</a>
    `),
  });
}

/**
 * Stato pacco aggiornato (notifica destinatario)
 */
async function emailParcelStatusChanged(parcel, newStatus, recipientEmail) {
  const statusLabels = {
    PICKED_UP: { label: 'Ritirato', badge: 'badge-blue', icon: '📬' },
    IN_TRANSIT: { label: 'In transito', badge: 'badge-orange', icon: '🚚' },
    DELIVERED: { label: 'Consegnato', badge: 'badge-green', icon: '✅' },
    FAILED: { label: 'Tentativo fallito', badge: 'badge-red', icon: '❌' },
    RETURNED: { label: 'In reso', badge: 'badge-red', icon: '↩️' },
  };

  const s = statusLabels[newStatus];
  if (!s) return; // non inviare per PENDING/ASSIGNED

  await sendEmail({
    to: recipientEmail,
    subject: `${s.icon} Aggiornamento pacco ${parcel.code} — ${s.label}`,
    text: `Il pacco ${parcel.code} è ora: ${s.label}. Traccia: ${APP_URL}/tracking/${parcel.code}`,
    html: wrap(`Aggiornamento Pacco`, `
      <h2>${s.icon} ${s.label}</h2>
      <p>Lo stato del tuo pacco è stato aggiornato.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#6b7280">Codice</td><td><strong>${parcel.code}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Destinatario</td><td>${parcel.recipientName}</td></tr>
        <tr><td style="padding:6px 0;color:#6b7280">Nuovo stato</td><td><span class="badge ${s.badge}">${s.label}</span></td></tr>
        ${newStatus === 'DELIVERED' ? `<tr><td style="padding:6px 0;color:#6b7280">Consegnato il</td><td>${new Date().toLocaleString('it-IT')}</td></tr>` : ''}
      </table>
      <a class="btn" href="${APP_URL}/tracking/${parcel.code}">🔍 Traccia il pacco</a>
    `),
  });
}

/**
 * Password reset email
 */
async function emailPasswordReset(user, resetToken) {
  const resetUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(resetToken)}`;
  await sendEmail({
    to: user.email,
    subject: '🔐 Reimposta la tua password — Logsy',
    text: `Ciao ${user.name}, hai richiesto il reset della password. Vai su: ${resetUrl} (link valido 1 ora).`,
    html: wrap('Reimposta Password', `
      <h2>🔐 Reset della password</h2>
      <p>Ciao <strong>${user.name}</strong>,</p>
      <p>Abbiamo ricevuto una richiesta di reset della password per il tuo account Logsy.</p>
      <p>Clicca il pulsante qui sotto per impostare una nuova password:</p>
      <a class="btn" href="${resetUrl}">🔑 Reimposta password</a>
      <p style="margin-top:20px;font-size:13px;color:#6b7280">
        Il link scade tra <strong>1 ora</strong>. Se non hai richiesto tu il reset, ignora questa email.
      </p>
      <p style="font-size:12px;color:#94a3b8;margin-top:16px">
        Per sicurezza, non condividere questo link con nessuno.
      </p>
    `),
  });
}

module.exports = {
  emailParcelCreated,
  emailDriverAssigned,
  emailParcelStatusChanged,
  emailPasswordReset,
  isSmtpConfigured: () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
};
