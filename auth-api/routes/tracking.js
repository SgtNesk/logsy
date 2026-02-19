/**
 * GET /tracking/:tracking — Endpoint pubblico tracking (puntato dal QR)
 * Restituisce HTML o JSON in base all'Accept header
 */
const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { logger } = require('../middleware/logger');

// HTML entity escaping — prevents XSS in interpolated values
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const STATUS_LABELS = {
  PENDING: { label: 'In attesa', color: '#f59e0b', icon: '⏳' },
  ASSIGNED: { label: 'Assegnato', color: '#6366f1', icon: '📋' },
  PICKED_UP: { label: 'Ritirato', color: '#3b82f6', icon: '📦' },
  IN_TRANSIT: { label: 'In transito', color: '#8b5cf6', icon: '🚚' },
  DELIVERED: { label: 'Consegnato', color: '#10b981', icon: '✅' },
  FAILED: { label: 'Tentativo fallito', color: '#ef4444', icon: '❌' },
  RETURNED: { label: 'Reso', color: '#6b7280', icon: '↩️' },
};

router.get('/:tracking', async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: {
        OR: [
          { numeroTracking: req.params.tracking },
          { code: req.params.tracking },
        ],
      },
      select: {
        code: true,
        numeroTracking: true,
        ordineId: true,
        status: true,
        description: true,
        weight: true,
        unitaPeso: true,
        corriere: true,
        servizioSpedizione: true,
        recipientName: true,
        recipientCity: true,
        recipientProvince: true,
        recipientZip: true,
        recipientPaese: true,
        dataConsegnaStimata: true,
        dataRitiroPrevista: true,
        createdAt: true,
        deliveredAt: true,
        trackingNotes: true,
        firmaRichiesta: true,
        istruzioniSpeciali: true,
        // Limit audit logs to status changes only — no performedByName to avoid PII leak
        auditLogs: {
          where: { action: 'status_change' },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { action: true, newValue: true, createdAt: true },
        },
      },
    });

    if (!parcel) {
      // JSON
      if (req.headers.accept?.includes('application/json')) {
        return res.status(404).json({ error: 'Spedizione non trovata' });
      }
      return res.status(404).send(trackingHtml(null, req.params.tracking));
    }

    if (req.headers.accept?.includes('application/json')) {
      // Return public-safe fields — include enough for TrackingPage UI
      return res.json({
        code: parcel.code,
        numeroTracking: parcel.numeroTracking,
        ordineId: parcel.ordineId,
        status: parcel.status,
        description: parcel.description,
        corriere: parcel.corriere,
        servizioSpedizione: parcel.servizioSpedizione,
        weight: parcel.weight,
        unitaPeso: parcel.unitaPeso,
        recipientName: parcel.recipientName,
        recipientCity: parcel.recipientCity,
        recipientProvince: parcel.recipientProvince,
        recipientZip: parcel.recipientZip,
        dataConsegnaStimata: parcel.dataConsegnaStimata,
        createdAt: parcel.createdAt,
        deliveredAt: parcel.deliveredAt,
        firmaRichiesta: parcel.firmaRichiesta,
        istruzioniSpeciali: parcel.istruzioniSpeciali,
        trackingNotes: parcel.trackingNotes,
        auditLogs: (parcel.auditLogs || []).map(l => ({
          newStatus: l.newValue?.status,
          note: l.newValue?.note || l.action,
          changedAt: l.createdAt,
        })),
      });
    }

    res.send(trackingHtml(parcel));
  } catch (err) {
    logger.error('Tracking error', { error: err.message });
    res.status(500).json({ error: 'Errore interno' });
  }
});

function trackingHtml(parcel, queryTracking = '') {
  if (!parcel) {
    return `<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tracking non trovato</title>
<style>body{font-family:system-ui,sans-serif;background:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
.box{background:#fff;border-radius:12px;padding:2rem;text-align:center;box-shadow:0 1px 10px rgba(0,0,0,.1);max-width:400px}
h1{color:#ef4444;font-size:1.5rem}p{color:#64748b}</style></head>
<body><div class="box"><h1>❌ Spedizione non trovata</h1><p>Il codice inserito non corrisponde a nessuna spedizione.</p></div></body></html>`;
  }

  const st = STATUS_LABELS[parcel.status] || { label: parcel.status, color: '#6b7280', icon: '📦' };
  const consegna = parcel.dataConsegnaStimata
    ? new Date(parcel.dataConsegnaStimata).toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' })
    : 'Da definire';

  const timeline = (parcel.auditLogs || []).map((log) => {
    const d = new Date(log.createdAt).toLocaleString('it-IT');
    return `<li class="tl-item"><span class="tl-dot"></span><div><strong>${esc(log.action)}</strong><br><small>${esc(d)}</small>${log.note ? `<br><em>${esc(log.note)}</em>` : ''}</div></li>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Tracking ${esc(parcel.numeroTracking || parcel.code)}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:system-ui,sans-serif;background:#f1f5f9;min-height:100vh;padding:1rem}
    .container{max-width:600px;margin:0 auto}
    .header{background:#0f172a;color:#fff;border-radius:12px 12px 0 0;padding:1.5rem;text-align:center}
    .header h1{font-size:1.1rem;opacity:.7;margin-bottom:.25rem}
    .header .tracking{font-size:1.4rem;font-weight:700;letter-spacing:2px;font-family:monospace}
    .card{background:#fff;padding:1.25rem;border-bottom:1px solid #e2e8f0}
    .card:last-child{border-bottom:none;border-radius:0 0 12px 12px}
    .status-badge{display:inline-flex;align-items:center;gap:.5rem;padding:.5rem 1.2rem;border-radius:999px;font-weight:700;font-size:1.1rem;color:#fff}
    .section-title{font-size:.7rem;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;margin-bottom:.5rem;font-weight:600}
    .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:.75rem}
    .info-item .label{font-size:.7rem;color:#94a3b8;margin-bottom:.15rem}
    .info-item .value{font-weight:600;color:#0f172a}
    .tl{list-style:none;padding:0}
    .tl-item{display:flex;gap:.75rem;padding:.5rem 0;align-items:flex-start}
    .tl-dot{width:10px;height:10px;border-radius:50%;background:#6366f1;margin-top:4px;flex-shrink:0}
    .tl-item div{font-size:.85rem;color:#374151}
    .footer{text-align:center;padding:1rem;color:#94a3b8;font-size:.75rem}
  </style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>Stato della tua spedizione</h1>
    <div class="tracking">${esc(parcel.numeroTracking || parcel.code)}</div>
    ${parcel.ordineId ? `<div style="opacity:.5;font-size:.85rem;margin-top:.25rem">Ordine: ${esc(parcel.ordineId)}</div>` : ''}
  </div>

  <div class="card" style="text-align:center;padding:1.5rem">
    <span class="status-badge" style="background:${st.color}">${st.icon} ${st.label}</span>
    <p style="margin-top:.75rem;color:#475569;font-size:.9rem">Consegna stimata: <strong>${consegna}</strong></p>
  </div>

  <div class="card">
    <div class="section-title">Destinatario</div>
    <strong>${esc(parcel.recipientName)}</strong><br>
    <span style="color:#475569;font-size:.9rem">${esc(parcel.recipientCity)} (${esc(parcel.recipientProvince)}), ${esc(parcel.recipientZip)} — ${esc(parcel.recipientPaese)}</span>
  </div>

  <div class="card">
    <div class="section-title">Dettagli spedizione</div>
    <div class="info-grid">
      <div class="info-item"><div class="label">Corriere</div><div class="value">${esc(parcel.corriere)}</div></div>
      <div class="info-item"><div class="label">Servizio</div><div class="value">${esc(parcel.servizioSpedizione || 'STANDARD')}</div></div>
      <div class="info-item"><div class="label">Peso</div><div class="value">${parcel.weight} ${parcel.unitaPeso}</div></div>
      <div class="info-item"><div class="label">Creata il</div><div class="value">${new Date(parcel.createdAt).toLocaleDateString('it-IT')}</div></div>
      ${parcel.firmaRichiesta ? '<div class="info-item"><div class="label">Opzioni</div><div class="value">✍ Firma richiesta</div></div>' : ''}
    </div>
    ${parcel.istruzioniSpeciali ? `<div style="margin-top:.75rem;padding:.5rem;background:#fef3c7;border-radius:6px;font-size:.85rem">⚠️ ${esc(parcel.istruzioniSpeciali)}</div>` : ''}
  </div>

  ${timeline ? `<div class="card"><div class="section-title">Storico movimenti</div><ul class="tl">${timeline}</ul></div>` : ''}

  <div class="footer">Logsy Logistics Platform — ${new Date().getFullYear()}</div>
</div>
</body>
</html>`;
}

module.exports = router;
