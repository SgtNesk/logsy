/**
 * /api/shipments — Modulo Spedizioni completo
 * Estende il modello Parcel con i 39 campi Amazon SP-API compatibili
 *
 * POST   /api/shipments              Crea spedizione
 * GET    /api/shipments              Lista spedizioni (con filtri)
 * GET    /api/shipments/:codice      Dettaglio spedizione
 * PUT    /api/shipments/:codice      Aggiorna spedizione
 * GET    /api/shipments/:codice/label  Etichetta PDF
 * GET    /api/shipments/:codice/qr    QR PNG/SVG
 * POST   /api/shipments/import/csv  Import batch CSV
 * GET    /api/shipments/export/csv  Export CSV
 */
const express = require('express');
const router = express.Router();
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const { parse } = require('csv-parse');
const { stringify } = require('csv-stringify/sync');
const { authenticateToken } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { dispatch, EVENTS } = require('../services/webhookService');
const { emailParcelCreated } = require('../services/emailService');
const {
  generateTrackingNumber,
  generateParcelCode,
  generateOrderId,
  buildQrPayload,
} = require('../services/trackingUtils');

const prisma = require('../lib/prisma');

// ─── Validazione ───────────────────────────────────────────────────────────────
function validateShipment(body, isUpdate = false) {
  const errors = [];
  const required = isUpdate
    ? []
    : ['senderName', 'senderPhone', 'senderAddress', 'senderCity', 'senderZip',
       'recipientName', 'recipientPhone', 'recipientAddress', 'recipientCity', 'recipientZip',
       'description', 'weight'];

  for (const field of required) {
    if (!body[field]) errors.push(`Campo obbligatorio mancante: ${field}`);
  }

  if (body.weight !== undefined && parseFloat(body.weight) <= 0)
    errors.push('Il peso deve essere maggiore di 0');

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (body.senderEmail && !emailRe.test(body.senderEmail))
    errors.push('senderEmail non valida');
  if (body.recipientEmail && !emailRe.test(body.recipientEmail))
    errors.push('recipientEmail non valida');

  const iso2 = /^[A-Z]{2}$/;
  if (body.senderPaese && !iso2.test(body.senderPaese))
    errors.push('senderPaese deve essere ISO 3166-1 alpha-2 (es. IT, DE)');
  if (body.recipientPaese && !iso2.test(body.recipientPaese))
    errors.push('recipientPaese deve essere ISO 3166-1 alpha-2');

  // CAP Italia 5 cifre
  if (body.senderPaese === 'IT' && body.senderZip && !/^\d{5}$/.test(body.senderZip))
    errors.push('CAP mittente non valido (IT: 5 cifre)');
  if (body.recipientPaese === 'IT' && body.recipientZip && !/^\d{5}$/.test(body.recipientZip))
    errors.push('CAP destinatario non valido (IT: 5 cifre)');

  if (body.dataCreazione && new Date(body.dataCreazione) > new Date())
    errors.push('data_creazione non può essere nel futuro');

  if (body.dataRitiroPrevista && body.dataConsegnaStimata) {
    if (new Date(body.dataConsegnaStimata) < new Date(body.dataRitiroPrevista))
      errors.push('dataConsegnaStimata deve essere >= dataRitiroPrevista');
  }

  if (body.valoreDichiarato !== undefined && parseFloat(body.valoreDichiarato) < 0)
    errors.push('valore_dichiarato deve essere >= 0');

  const validUnitaPeso = ['KG', 'G', 'LB', 'OZ'];
  if (body.unitaPeso && !validUnitaPeso.includes(body.unitaPeso))
    errors.push(`unitaPeso deve essere uno di: ${validUnitaPeso.join(', ')}`);

  const validUnitaDim = ['CM', 'IN'];
  if (body.unitaDimensioni && !validUnitaDim.includes(body.unitaDimensioni))
    errors.push(`unitaDimensioni deve essere uno di: ${validUnitaDim.join(', ')}`);

  return errors;
}

// ─── Campi CSV header (39 campi) ───────────────────────────────────────────────
const CSV_HEADERS = [
  'codice', 'ordine_id', 'numero_tracking', 'qr_payload',
  'descrizione', 'quantita', 'peso', 'unita_peso',
  'lunghezza_cm', 'larghezza_cm', 'altezza_cm', 'unita_dimensioni',
  'tipo_contenuto', 'valore_dichiarato',
  'mittente_nome', 'mittente_email', 'mittente_telefono',
  'mittente_indirizzo', 'mittente_citta', 'mittente_provincia',
  'mittente_cap', 'mittente_paese',
  'destinatario_nome', 'destinatario_email', 'destinatario_telefono',
  'destinatario_indirizzo', 'destinatario_citta', 'destinatario_provincia',
  'destinatario_cap', 'destinatario_paese',
  'corriere', 'servizio_spedizione', 'delivery_experience', 'carrier_pickup',
  'data_creazione', 'data_ritiro_prevista', 'data_consegna_stimata',
  'firma_richiesta', 'istruzioni_speciali', 'assicurazione', 'etichetta_reso_prepagata',
  'stato',
];

function parcelToCsvRow(p) {
  const dims = p.dimensions ? p.dimensions.split('x') : ['', '', ''];
  return {
    codice: p.code,
    ordine_id: p.ordineId || '',
    numero_tracking: p.numeroTracking || '',
    qr_payload: p.qrPayload || '',
    descrizione: p.description,
    quantita: p.quantity,
    peso: p.weight,
    unita_peso: p.unitaPeso,
    lunghezza_cm: dims[0] || '',
    larghezza_cm: dims[1] || '',
    altezza_cm: dims[2] || '',
    unita_dimensioni: p.unitaDimensioni,
    tipo_contenuto: p.tipoContenuto || '',
    valore_dichiarato: p.valoreDichiarato ?? 0,
    mittente_nome: p.senderName,
    mittente_email: p.senderEmail || '',
    mittente_telefono: p.senderPhone,
    mittente_indirizzo: p.senderAddress,
    mittente_citta: p.senderCity,
    mittente_provincia: p.senderProvince,
    mittente_cap: p.senderZip,
    mittente_paese: p.senderPaese,
    destinatario_nome: p.recipientName,
    destinatario_email: p.recipientEmail || '',
    destinatario_telefono: p.recipientPhone,
    destinatario_indirizzo: p.recipientAddress,
    destinatario_citta: p.recipientCity,
    destinatario_provincia: p.recipientProvince,
    destinatario_cap: p.recipientZip,
    destinatario_paese: p.recipientPaese,
    corriere: p.corriere,
    servizio_spedizione: p.servizioSpedizione || '',
    delivery_experience: p.deliveryExperience || '',
    carrier_pickup: p.carrierPickup ? 'SI' : 'NO',
    data_creazione: p.createdAt?.toISOString().split('T')[0] || '',
    data_ritiro_prevista: p.dataRitiroPrevista?.toISOString().split('T')[0] || '',
    data_consegna_stimata: p.dataConsegnaStimata?.toISOString().split('T')[0] || '',
    firma_richiesta: p.firmaRichiesta ? 'SI' : 'NO',
    istruzioni_speciali: p.istruzioniSpeciali || '',
    assicurazione: p.assicurazione ? 'SI' : 'NO',
    etichetta_reso_prepagata: p.etichettaResoPrepagata ? 'SI' : 'NO',
    stato: p.status,
  };
}

// ─── POST /api/shipments ───────────────────────────────────────────────────────
router.post('/', authenticateToken, csrfProtection, async (req, res) => {
  const errors = validateShipment(req.body);
  if (errors.length > 0) return res.status(400).json({ errors });

  try {
    // Crea con un ID temporaneo per generare tracking
    const parcel = await prisma.parcel.create({
      data: {
        code: `PKG-TMP-${Date.now()}`,
        description: req.body.description,
        weight: parseFloat(req.body.weight),
        dimensions: req.body.dimensions,
        quantity: parseInt(req.body.quantity) || 1,
        tipoContenuto: req.body.tipoContenuto,
        valoreDichiarato: parseFloat(req.body.valoreDichiarato) || 0,
        unitaPeso: req.body.unitaPeso || 'KG',
        unitaDimensioni: req.body.unitaDimensioni || 'CM',
        corriere: req.body.corriere || 'LOGSY',
        servizioSpedizione: req.body.servizioSpedizione,
        deliveryExperience: req.body.deliveryExperience,
        carrierPickup: !!req.body.carrierPickup,
        dataRitiroPrevista: req.body.dataRitiroPrevista ? new Date(req.body.dataRitiroPrevista) : null,
        dataConsegnaStimata: req.body.dataConsegnaStimata ? new Date(req.body.dataConsegnaStimata) : null,
        firmaRichiesta: !!req.body.firmaRichiesta,
        istruzioniSpeciali: req.body.istruzioniSpeciali,
        assicurazione: !!req.body.assicurazione,
        etichettaResoPrepagata: !!req.body.etichettaResoPrepagata,
        senderName: req.body.senderName,
        senderEmail: req.body.senderEmail,
        senderPhone: req.body.senderPhone,
        senderAddress: req.body.senderAddress,
        senderCity: req.body.senderCity,
        senderProvince: req.body.senderProvince,
        senderZip: req.body.senderZip,
        senderPaese: req.body.senderPaese || 'IT',
        recipientName: req.body.recipientName,
        recipientEmail: req.body.recipientEmail,
        recipientPhone: req.body.recipientPhone,
        recipientAddress: req.body.recipientAddress,
        recipientCity: req.body.recipientCity,
        recipientProvince: req.body.recipientProvince,
        recipientZip: req.body.recipientZip,
        recipientPaese: req.body.recipientPaese || 'IT',
      },
    });

    // Genera codici definitivi
    const code = req.body.code || generateParcelCode(parcel.id);
    const numeroTracking = req.body.numeroTracking || generateTrackingNumber(parcel.id);
    const ordineId = req.body.ordineId || generateOrderId(parcel.id);

    // Build QR payload e aggiorna
    const qrPayload = buildQrPayload({ ...parcel, code, numeroTracking, ordineId });

    const updated = await prisma.parcel.update({
      where: { id: parcel.id },
      data: { code, numeroTracking, ordineId, qrPayload },
    });

    // Notifiche non-bloccanti
    dispatch(EVENTS.PARCEL_CREATED, updated).catch(() => {});
    dispatch(EVENTS.SHIPMENT_CREATED, updated).catch(() => {});
    emailParcelCreated(updated, req.user.email).catch(() => {});

    res.status(201).json(updated);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'Tracking già esistente' });
    logger.error('[shipments] POST error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore creazione spedizione' });
  }
});

// ─── GET /api/shipments/export/csv ────────────────────────────────────────────
router.get('/export/csv', authenticateToken, async (req, res) => {
  try {
    const parcels = await prisma.parcel.findMany({
      where: { status: { not: undefined } },
      orderBy: { createdAt: 'desc' },
    });

    const rows = parcels.map(parcelToCsvRow);
    const csv = stringify(rows, { header: true, columns: CSV_HEADERS });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="spedizioni-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send('\uFEFF' + csv); // BOM per Excel italiano
  } catch (err) {
    res.status(500).json({ error: 'Errore export CSV' });
  }
});

// ─── CSV Schema semplificato (~15 colonne) ─────────────────────────────────────
const CSV_SIMPLE_HEADERS = [
  'descrizione', 'peso', 'quantita',
  'mittente_nome', 'mittente_telefono', 'mittente_indirizzo', 'mittente_citta', 'mittente_cap',
  'destinatario_nome', 'destinatario_telefono', 'destinatario_indirizzo', 'destinatario_citta', 'destinatario_cap',
  'corriere', 'stato',
];

function parcelToSimpleCsvRow(p) {
  return {
    descrizione: p.description,
    peso: p.weight,
    quantita: p.quantity,
    mittente_nome: p.senderName,
    mittente_telefono: p.senderPhone,
    mittente_indirizzo: p.senderAddress,
    mittente_citta: p.senderCity,
    mittente_cap: p.senderZip,
    destinatario_nome: p.recipientName,
    destinatario_telefono: p.recipientPhone,
    destinatario_indirizzo: p.recipientAddress,
    destinatario_citta: p.recipientCity,
    destinatario_cap: p.recipientZip,
    corriere: p.corriere || 'LOGSY',
    stato: p.status,
  };
}

// GET /api/shipments/export/csv-simple — Export CSV semplificato
router.get('/export/csv-simple', authenticateToken, async (req, res) => {
  try {
    const parcels = await prisma.parcel.findMany({
      where: { status: { not: undefined } },
      orderBy: { createdAt: 'desc' },
    });

    const rows = parcels.map(parcelToSimpleCsvRow);
    const csv = stringify(rows, { header: true, columns: CSV_SIMPLE_HEADERS });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="spedizioni-semplice-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send('\uFEFF' + csv);
  } catch (err) {
    res.status(500).json({ error: 'Errore export CSV semplificato' });
  }
});

// GET /api/shipments/template/csv — Template CSV vuoto (semplificato)
router.get('/template/csv', authenticateToken, async (req, res) => {
  try {
    const { schema = 'simple' } = req.query;
    const headers = schema === 'full' ? CSV_HEADERS : CSV_SIMPLE_HEADERS;
    const csv = stringify([], { header: true, columns: headers });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="template-spedizioni-${schema}.csv"`);
    res.send('\uFEFF' + csv);
  } catch (err) {
    res.status(500).json({ error: 'Errore generazione template' });
  }
});

// ─── POST /api/shipments/import/csv ───────────────────────────────────────────
router.post('/import/csv', authenticateToken, csrfProtection, async (req, res) => {
  if (!req.headers['content-type']?.includes('text/csv') &&
      !req.headers['content-type']?.includes('multipart')) {
    return res.status(400).json({ error: 'Content-Type deve essere text/csv' });
  }

  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', async () => {
    const csvText = Buffer.concat(chunks).toString('utf-8').replace(/^\uFEFF/, '');
    const results = { imported: 0, errors: [] };

    try {
      const records = await new Promise((resolve, reject) => {
        parse(csvText, { columns: true, skip_empty_lines: true, trim: true }, (err, data) => {
          if (err) reject(err); else resolve(data);
        });
      });

      for (let i = 0; i < records.length; i++) {
        const row = records[i];
        const lineNum = i + 2;

        // Map CSV columns → Parcel fields
        const data = {
          description: row.descrizione,
          weight: parseFloat(row.peso),
          quantity: parseInt(row.quantita) || 1,
          senderName: row.mittente_nome,
          senderEmail: row.mittente_email || null,
          senderPhone: row.mittente_telefono,
          senderAddress: row.mittente_indirizzo,
          senderCity: row.mittente_citta,
          senderProvince: row.mittente_provincia,
          senderZip: row.mittente_cap,
          senderPaese: row.mittente_paese || 'IT',
          recipientName: row.destinatario_nome,
          recipientEmail: row.destinatario_email || null,
          recipientPhone: row.destinatario_telefono,
          recipientAddress: row.destinatario_indirizzo,
          recipientCity: row.destinatario_citta,
          recipientProvince: row.destinatario_provincia,
          recipientZip: row.destinatario_cap,
          recipientPaese: row.destinatario_paese || 'IT',
          corriere: row.corriere || 'LOGSY',
          servizioSpedizione: row.servizio_spedizione || null,
          deliveryExperience: row.delivery_experience || null,
          carrierPickup: row.carrier_pickup === 'SI',
          firmaRichiesta: row.firma_richiesta === 'SI',
          assicurazione: row.assicurazione === 'SI',
          etichettaResoPrepagata: row.etichetta_reso_prepagata === 'SI',
          tipoContenuto: row.tipo_contenuto || null,
          valoreDichiarato: parseFloat(row.valore_dichiarato) || 0,
          istruzioniSpeciali: row.istruzioni_speciali || null,
          unitaPeso: row.unita_peso || 'KG',
          unitaDimensioni: row.unita_dimensioni || 'CM',
          dataConsegnaStimata: row.data_consegna_stimata ? new Date(row.data_consegna_stimata) : null,
          dataRitiroPrevista: row.data_ritiro_prevista ? new Date(row.data_ritiro_prevista) : null,
        };

        const validationErrors = validateShipment(data);
        if (validationErrors.length > 0) {
          results.errors.push({ riga: lineNum, errori: validationErrors });
          continue;
        }

        try {
          const parcel = await prisma.parcel.create({ data: { ...data, code: `PKG-TMP-${Date.now()}-${i}` } });
          const code = row.codice || generateParcelCode(parcel.id);
          const numeroTracking = row.numero_tracking || generateTrackingNumber(parcel.id);
          const ordineId = row.ordine_id || generateOrderId(parcel.id);
          const qrPayload = buildQrPayload({ ...parcel, code, numeroTracking, ordineId });
          await prisma.parcel.update({ where: { id: parcel.id }, data: { code, numeroTracking, ordineId, qrPayload } });
          results.imported++;
        } catch (dbErr) {
          results.errors.push({ riga: lineNum, errori: [dbErr.message] });
        }
      }

      res.json({
        message: `Import completato: ${results.imported} righe importate, ${results.errors.length} errori`,
        ...results,
      });
    } catch (parseErr) {
      res.status(400).json({ error: 'Errore parsing CSV: ' + parseErr.message });
    }
  });
});

// ─── GET /api/shipments ────────────────────────────────────────────────────────
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, corriere, q, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (corriere) where.corriere = corriere;
    if (q) {
      where.OR = [
        { code: { contains: q, mode: 'insensitive' } },
        { numeroTracking: { contains: q, mode: 'insensitive' } },
        { recipientName: { contains: q, mode: 'insensitive' } },
        { recipientCity: { contains: q, mode: 'insensitive' } },
        { ordineId: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, parcels] = await Promise.all([
      prisma.parcel.count({ where }),
      prisma.parcel.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
    ]);

    res.json({ data: parcels, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    logger.error('Errore lista spedizioni', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ─── GET /api/shipments/:codice ────────────────────────────────────────────────
router.get('/:codice', authenticateToken, async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: {
        OR: [
          { code: req.params.codice },
          { numeroTracking: req.params.codice },
        ],
      },
      include: { auditLogs: { orderBy: { createdAt: 'desc' }, take: 10 } },
    });
    if (!parcel) return res.status(404).json({ error: 'Spedizione non trovata' });
    res.json(parcel);
  } catch (err) {
    logger.error('Errore dettaglio spedizione', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ─── PUT /api/shipments/:codice ────────────────────────────────────────────────
router.put('/:codice', authenticateToken, csrfProtection, async (req, res) => {
  const errors = validateShipment(req.body, true);
  if (errors.length > 0) return res.status(400).json({ errors });

  try {
    const existing = await prisma.parcel.findFirst({
      where: { OR: [{ code: req.params.codice }, { numeroTracking: req.params.codice }] },
    });
    if (!existing) return res.status(404).json({ error: 'Spedizione non trovata' });

    const allowedFields = [
      'description', 'weight', 'dimensions', 'quantity', 'tipoContenuto',
      'valoreDichiarato', 'unitaPeso', 'unitaDimensioni', 'corriere',
      'servizioSpedizione', 'deliveryExperience', 'carrierPickup',
      'dataRitiroPrevista', 'dataConsegnaStimata', 'firmaRichiesta',
      'istruzioniSpeciali', 'assicurazione', 'etichettaResoPrepagata',
      'senderName', 'senderEmail', 'senderPhone', 'senderAddress', 'senderCity',
      'senderProvince', 'senderZip', 'senderPaese',
      'recipientName', 'recipientEmail', 'recipientPhone', 'recipientAddress',
      'recipientCity', 'recipientProvince', 'recipientZip', 'recipientPaese',
    ];

    const updateData = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updateData[field] = req.body[field];
    }

    const updated = await prisma.parcel.update({ where: { id: existing.id }, data: updateData });
    res.json(updated);
  } catch (err) {
    logger.error('Errore update spedizione', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ─── GET /api/shipments/:codice/qr ────────────────────────────────────────────
router.get('/:codice/qr', authenticateToken, async (req, res) => {
  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ code: req.params.codice }, { numeroTracking: req.params.codice }] },
    });
    if (!parcel) return res.status(404).json({ error: 'Spedizione non trovata' });

    const payload = parcel.qrPayload || buildQrPayload(parcel);
    const fmt = req.query.format === 'svg' ? 'svg' : 'png';

    if (fmt === 'svg') {
      const svg = await QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M', width: 300 });
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.send(svg);
    }

    const buffer = await QRCode.toBuffer(payload, { errorCorrectionLevel: 'M', width: 300, margin: 2 });
    res.setHeader('Content-Type', 'image/png');
    res.send(buffer);
  } catch (err) {
    logger.error('Errore QR spedizione', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ─── GET /api/shipments/:codice/label → PDF professionale ─────────────────────
router.get('/:codice/label', async (req, res) => {
  // Auth: JWT header o ?token= query param
  const token = (req.headers.authorization?.split(' ')[1]) || req.query.token;
  if (!token) return res.status(401).json({ error: 'Token mancante' });

  try {
    const jwt = require('jsonwebtoken');
    jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Token non valido' });
  }

  try {
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ code: req.params.codice }, { numeroTracking: req.params.codice }] },
      include: { waybill: { include: { route: true } } },
    });
    if (!parcel) return res.status(404).json({ error: 'Spedizione non trovata' });

    const qrPayload = parcel.qrPayload || buildQrPayload(parcel);
    const qrBuffer = await QRCode.toBuffer(qrPayload, { errorCorrectionLevel: 'M', width: 280, margin: 1 });

    // PDF A6 (105x148mm = ~298x420 pt)
    const doc = new PDFDocument({ size: [298, 420], margin: 10, info: { Title: `Etichetta ${parcel.code}` } });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="etichetta-${parcel.code}.pdf"`);
    doc.pipe(res);

    // ── Header ──────────────────────────────────────────────────────────────
    doc.rect(0, 0, 298, 30).fill('#1e293b');
    doc.fillColor('#ffffff').fontSize(10).font('Helvetica-Bold')
       .text('LOGSY', 10, 10, { width: 140 });
    const consegna = parcel.dataConsegnaStimata
      ? new Date(parcel.dataConsegnaStimata).toLocaleDateString('it-IT')
      : 'N/D';
    doc.fontSize(8).text(`Consegna: ${consegna}`, 150, 10, { width: 138, align: 'right' });

    // ── QR + Mittente ───────────────────────────────────────────────────────
    doc.image(qrBuffer, 10, 35, { width: 90, height: 90 });

    doc.fillColor('#64748b').fontSize(6.5).font('Helvetica-Bold').text('MITTENTE', 110, 38);
    doc.fillColor('#0f172a').fontSize(8).font('Helvetica')
       .text(parcel.senderName, 110, 48, { width: 178 })
       .text(parcel.senderAddress, 110, 58, { width: 178 })
       .text(`${parcel.senderZip} ${parcel.senderCity} (${parcel.senderProvince}) ${parcel.senderPaese}`, 110, 68, { width: 178 })
       .text(parcel.senderPhone, 110, 78, { width: 178 });

    // ── Separatore ─────────────────────────────────────────────────────────
    doc.rect(0, 130, 298, 1).fill('#e2e8f0');

    // ── Destinatario (grande) ───────────────────────────────────────────────
    doc.rect(0, 131, 298, 16).fill('#0f172a');
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold').text('DESTINATARIO', 10, 136);

    doc.fillColor('#0f172a').fontSize(13).font('Helvetica-Bold')
       .text(parcel.recipientName, 10, 152, { width: 278 });
    doc.fontSize(9).font('Helvetica')
       .text(parcel.recipientAddress, 10, 170, { width: 278 })
       .text(`${parcel.recipientZip} ${parcel.recipientCity} (${parcel.recipientProvince}) ${parcel.recipientPaese}`, 10, 182, { width: 278 })
       .text(parcel.recipientPhone, 10, 194, { width: 278 });
    if (parcel.recipientEmail) {
      doc.fontSize(8).fillColor('#475569').text(parcel.recipientEmail, 10, 206, { width: 278 });
    }

    // ── Separatore ─────────────────────────────────────────────────────────
    doc.rect(0, 218, 298, 1).fill('#e2e8f0');

    // ── Barcode testuale (tracking) ─────────────────────────────────────────
    const tracking = parcel.numeroTracking || parcel.code;
    doc.rect(10, 224, 278, 28).stroke('#e2e8f0');
    doc.fillColor('#0f172a').fontSize(16).font('Helvetica-Bold')
       .text(tracking, 10, 230, { width: 278, align: 'center', characterSpacing: 3 });

    // ── Dettagli pacco ──────────────────────────────────────────────────────
    doc.rect(0, 258, 298, 1).fill('#e2e8f0');

    const col1 = 10, col2 = 100, col3 = 195;
    doc.fillColor('#64748b').fontSize(6.5).font('Helvetica-Bold')
       .text('PESO', col1, 265)
       .text('DIMENSIONI', col2, 265)
       .text('QUANTITÀ', col3, 265);

    doc.fillColor('#0f172a').fontSize(10).font('Helvetica-Bold')
       .text(`${parcel.weight} ${parcel.unitaPeso}`, col1, 275)
       .text(parcel.dimensions || 'N/D', col2, 275)
       .text(`${parcel.quantity} pz`, col3, 275);

    // ── Separatore ─────────────────────────────────────────────────────────
    doc.rect(0, 292, 298, 1).fill('#e2e8f0');

    // ── Info spedizione ─────────────────────────────────────────────────────
    const corriere = parcel.corriere || 'LOGSY';
    const servizio = parcel.servizioSpedizione || 'STANDARD';
    doc.fillColor('#64748b').fontSize(6.5).font('Helvetica-Bold')
       .text('CORRIERE', col1, 298)
       .text('SERVIZIO', col2, 298)
       .text('STATO', col3, 298);
    doc.fillColor('#0f172a').fontSize(9).font('Helvetica-Bold')
       .text(corriere, col1, 307)
       .text(servizio, col2, 307)
       .text(parcel.status, col3, 307);

    // ── Badges opzioni ──────────────────────────────────────────────────────
    let badgeX = 10;
    const badgeY = 326;
    const badges = [];
    if (parcel.firmaRichiesta) badges.push({ label: '✍ FIRMA', color: '#7c3aed' });
    if (parcel.assicurazione) badges.push({ label: '🛡 ASSICURATA', color: '#059669' });
    if (parcel.etichettaResoPrepagata) badges.push({ label: '↩ RESO PREPAGATO', color: '#dc2626' });
    if (parcel.istruzioniSpeciali) badges.push({ label: '⚠ ISTRUZIONI SPECIALI', color: '#d97706' });

    for (const badge of badges) {
      const w = doc.widthOfString(badge.label) + 10;
      doc.rect(badgeX, badgeY, w, 14).fill(badge.color);
      doc.fillColor('#ffffff').fontSize(6.5).font('Helvetica-Bold').text(badge.label, badgeX + 5, badgeY + 4);
      badgeX += w + 5;
      if (badgeX > 260) break;
    }

    // ── Codice pacco + rotta ────────────────────────────────────────────────
    doc.rect(0, 346, 298, 1).fill('#e2e8f0');
    doc.fillColor('#94a3b8').fontSize(6.5).font('Helvetica')
       .text(`Cod: ${parcel.code}  |  Ordine: ${parcel.ordineId || 'N/D'}`, 10, 352, { width: 278, align: 'center' });

    if (parcel.waybill?.route?.name) {
      doc.text(`Rotta: ${parcel.waybill.route.name}`, 10, 360, { width: 278, align: 'center' });
    }

    // ── Footer ──────────────────────────────────────────────────────────────
    doc.rect(0, 400, 298, 20).fill('#f1f5f9');
    doc.fillColor('#94a3b8').fontSize(6).font('Helvetica')
       .text(`Generata il ${new Date().toLocaleString('it-IT')} — Logsy Logistics Platform`, 0, 407, { width: 298, align: 'center' });

    doc.end();
  } catch (err) {
    logger.error('[shipments] label error', { error: err.message, stack: err.stack });
    if (!res.headersSent) res.status(500).json({ error: 'Errore interno al server' });
  }
});

module.exports = router;
