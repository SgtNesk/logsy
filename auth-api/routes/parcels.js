// routes/parcels.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { ParcelStatus } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");
const { validateId } = require("../middleware/validation");
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { sendNotification, notifyAdmins } = require('../services/notificationService');
const { logAction } = require('../services/auditService');
const { emailParcelCreated, emailParcelStatusChanged } = require('../services/emailService');
const { dispatch, EVENTS } = require('../services/webhookService');
const { validateParcelTransition } = require('../services/parcelWorkflow');

const prisma = require('../lib/prisma');
const crypto = require('crypto');

const MAX_PAGE_SIZE = 50;
const SORT_FIELDS = new Set([
  "createdAt",
  "recipientName",
  "recipientCity",
  "status",
  "weight",
  "corriere",
  "code"
]);

const BULK_ALLOWED_FIELDS = [
  'description', 'recipientName', 'recipientPhone', 'recipientAddress',
  'recipientCity', 'recipientProvince', 'recipientZip', 'recipientPaese',
  'recipientEmail', 'senderName', 'senderPhone', 'senderAddress',
  'senderCity', 'senderProvince', 'senderZip', 'senderPaese', 'senderEmail',
  'dimensions', 'trackingNotes', 'corriere', 'servizioSpedizione',
  'deliveryExperience', 'tipoContenuto', 'unitaPeso', 'unitaDimensioni',
  'istruzioniSpeciali', 'firmaRichiesta', 'assicurazione',
  'etichettaResoPrepagata', 'carrierPickup', 'dataRitiroPrevista',
  'dataConsegnaStimata', 'numeroTracking', 'ordineId'
];

const generateParcelCode = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = crypto.randomBytes(12);
  return 'PKG-' + Array.from(bytes, b => chars[b % chars.length]).join('');
};

const buildSearchWhere = (search) => {
  if (!search) return undefined;
  const q = String(search).trim();
  if (!q) return undefined;
  return {
    OR: [
      { code: { contains: q, mode: "insensitive" } },
      { recipientName: { contains: q, mode: "insensitive" } },
      { recipientAddress: { contains: q, mode: "insensitive" } },
      { recipientCity: { contains: q, mode: "insensitive" } },
      { numeroTracking: { contains: q, mode: "insensitive" } },
    ],
  };
};

// ─── Multer setup for delivery proof ──────────────────────────────────────
const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const IMAGE_MAGIC = {
  'ffd8ff': 'image/jpeg',
  '89504e47': 'image/png',
  '47494638': 'image/gif',
  '52494646': 'image/webp', // RIFF header (WebP)
};

/** Validate that file content matches an image magic number */
function validateImageMagic(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  const hex = buf.toString('hex', 0, 4);
  return Object.keys(IMAGE_MAGIC).some(magic => hex.startsWith(magic));
}

const deliveryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/deliveries');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `delivery_${req.params.id}_${Date.now()}${ext}`);
  },
});
const uploadDelivery = multer({
  storage: deliveryStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max per image
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_IMAGE_EXT.has(ext)) {
      return cb(new Error('Estensione file non permessa. Solo: jpg, png, webp, gif'), false);
    }
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Solo immagini permesse'), false);
    }
    cb(null, true);
  },
});

// Status transition decisions live in services/parcelWorkflow.js (unit-tested).
const STATUS_LABELS = {
  PENDING:"In attesa", ASSIGNED:"Assegnato", PICKED_UP:"Ritirato",
  IN_TRANSIT:"In transito", DELIVERED:"Consegnato", FAILED:"Fallito", RETURNED:"Reso",
};

function statusType(status) {
  return { DELIVERED:'success', FAILED:'error', RETURNED:'warning' }[status] || 'info';
}

function requireAdmin(req, res, next) {
  if (req.user?.role?.toLowerCase() !== 'admin')
    return res.status(403).json({ message:"Accesso riservato agli admin" });
  next();
}

// ─── GET all ──────────────────────────────────────────────────────────────
router.get("/", authenticateToken, async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || "1", 10), 1);
    const rawLimit = parseInt(req.query.limit || `${MAX_PAGE_SIZE}`, 10);
    const limit = Math.min(Math.max(rawLimit, 1), MAX_PAGE_SIZE);
    const status = req.query.status ? String(req.query.status).toUpperCase() : "";
    const sortField = SORT_FIELDS.has(req.query.sortField) ? req.query.sortField : "createdAt";
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";
    const searchWhere = buildSearchWhere(req.query.q);

    const where = {
      ...(searchWhere || {}),
      ...(status ? { status } : {}),
    };

    const [total, parcels, counts] = await prisma.$transaction([
      prisma.parcel.count({ where }),
      prisma.parcel.findMany({
        where,
        orderBy: { [sortField]: sortDir },
        include: { waybill: true },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.parcel.groupBy({
        by: ["status"],
        _count: { status: true },
        where: searchWhere || undefined,
      }),
    ]);

    const countsMap = {};
    counts.forEach((c) => { countsMap[c.status] = c._count.status; });

    res.json({
      data: parcels.map(p => ({ ...p, assignedToRoute: !!p.waybillId })),
      total,
      page,
      limit,
      counts: countsMap,
    });
  } catch (err) {
    logger.error("Errore recupero pacchi", { error: err.message });
    res.status(500).json({ error: "Errore nel recupero pacchi" });
  }
});

// ─── GET my-deliveries — solo per driver autenticato ────────────────────
router.get("/my-deliveries", authenticateToken, async (req, res) => {
  try {
    const driverId = req.user.id;
    const parcels = await prisma.parcel.findMany({
      where: {
        waybill: {
          route: { driverId }
        },
      },
      orderBy: [
        { status: 'asc' },
        { routeOrder: 'asc' },
        { createdAt: 'asc' },
      ],
      include: {
        waybill: { include: { route: { select: { id: true, name: true, origin: true, destination: true, status: true, vehicleId: true, vehicle: { select: { id: true, plate: true, model: true } } } } } },
      },
    });
    res.json({ parcels, total: parcels.length });
  } catch (err) {
    logger.error("Errore my-deliveries", { error: err.message });
    res.status(500).json({ error: "Errore nel recupero consegne" });
  }
});

// ─── GET single with audit log ────────────────────────────────────────────
router.get("/:id", authenticateToken, validateId, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const parcel = await prisma.parcel.findUnique({
      where: { id },
      include: {
        waybill: { include: { route: { include: { vehicle: true } } } },
        auditLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!parcel) return res.status(404).json({ error: "Pacco non trovato" });
    if (req.user.role?.toLowerCase() === 'driver' && parcel.waybill?.route?.driverId !== req.user.id)
      return res.status(403).json({error:'Pacco non assegnato'});
    res.json(parcel);
  } catch (err) {
    logger.error("Errore recupero pacco", { error: err.message });
    res.status(500).json({ error: "Errore interno" });
  }
});

// ─── POST ─────────────────────────────────────────────────────────────────
router.post("/", authenticateToken, csrfProtection, async (req, res) => {
  try {
    const code = generateParcelCode();
    // Whitelist allowed fields to prevent mass assignment
    const safeData = {};
    for (const key of PARCEL_UPDATABLE_FIELDS) {
      if (req.body[key] !== undefined) safeData[key] = req.body[key];
    }
    const newParcel = await prisma.parcel.create({
      data: { ...safeData, code, weight: parseFloat(req.body.weight||"0"), quantity: parseInt(req.body.quantity||"1"), status:"PENDING" },
    });
    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:newParcel.id, action:'create', newValue:{code:newParcel.code,status:'PENDING'}, performedBy:req.user.id, performedByName:who, parcelId:newParcel.id });
    // L15: email notification (non-blocking)
    if (req.body.notifyEmail) emailParcelCreated(newParcel, req.body.notifyEmail).catch(() => {});
    else emailParcelCreated(newParcel, req.user.email).catch(() => {});
    res.status(201).json(newParcel);
  } catch (err) {
    logger.error("Errore creazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante la creazione del pacco", message:err.message });
  }
});

// ─── POST /bulk ───────────────────────────────────────────────────────────
router.post("/bulk", authenticateToken, csrfProtection, async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : [];
    if (!items.length) return res.status(400).json({ error: "Array vuoto" });

    const errors = [];
    const seenTracking = new Set();
    const data = [];

    items.forEach((raw, index) => {
      const item = raw || {};
      const required = ["description", "senderName", "senderPhone", "senderAddress", "senderCity", "senderProvince", "senderZip", "recipientName", "recipientPhone", "recipientAddress", "recipientCity", "recipientProvince", "recipientZip"];
      const missing = required.filter(k => !item[k] || String(item[k]).trim() === "");
      if (missing.length) {
        errors.push({ index, message: `Campi mancanti: ${missing.join(", ")}` });
        return;
      }

      const numeroTracking = item.numeroTracking ? String(item.numeroTracking).trim() : null;
      if (numeroTracking) {
        if (seenTracking.has(numeroTracking)) {
          errors.push({ index, message: "numeroTracking duplicato nel batch" });
          return;
        }
        seenTracking.add(numeroTracking);
      }

      const safeItem = BULK_ALLOWED_FIELDS.reduce((acc, key) => {
        if (item[key] !== undefined) acc[key] = item[key];
        return acc;
      }, {});

      data.push({
        ...safeItem,
        code: generateParcelCode(),
        weight: item.weight ? parseFloat(item.weight) || 0 : 0,
        quantity: item.quantity ? parseInt(item.quantity) || 1 : 1,
        routeOrder: item.routeOrder ? parseInt(item.routeOrder) || null : null,
        valoreDichiarato: item.valoreDichiarato ? parseFloat(item.valoreDichiarato) || 0 : 0,
        status: "PENDING",
      });
    });

    if (!data.length) {
      return res.status(400).json({ error: "Nessun record valido", errors });
    }

    const result = await prisma.parcel.createMany({ data, skipDuplicates: true });
    res.status(201).json({ created: result.count, total: items.length, errors });
  } catch (err) {
    logger.error("Errore bulk create pacchi", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore durante l'importazione bulk" });
  }
});

// ─── PATCH /bulk-status — Cambio stato in gruppo ─────────────────────────
router.patch("/bulk-status", authenticateToken, csrfProtection, async (req, res) => {
  try {
    if (req.user?.role?.toLowerCase() !== "admin")
      return res.status(403).json({ error: "Riservato agli admin" });

    const { parcelIds, status, note } = req.body;
    if (!Array.isArray(parcelIds) || !parcelIds.length)
      return res.status(400).json({ error: "Seleziona almeno un pacco" });
    if (!status)
      return res.status(400).json({ error: "Status obbligatorio" });

    const validStatuses = Object.values(ParcelStatus);
    if (!validStatuses.includes(status))
      return res.status(400).json({ error: `Status non valido. Consentiti: ${validStatuses.join(", ")}` });

    const ids = parcelIds.map(id => parseInt(id)).filter(n => !isNaN(n));
    const extraData = status === "DELIVERED" ? { deliveredAt: new Date() } : {};

    const result = await prisma.parcel.updateMany({
      where: { id: { in: ids } },
      data: { status, ...extraData },
    });

    const who = `${req.user.name || ""} ${req.user.surname || ""}`.trim() || req.user.email;
    logger.info("Bulk status change", { count: result.count, status, by: who });

    // Audit log per ogni pacco
    for (const id of ids) {
      await logAction({ entityType: "parcel", entityId: id, action: "status_change", oldValue: { status: "bulk" }, newValue: { status }, performedBy: req.user.id, performedByName: who, note: note || `Cambio di gruppo su ${ids.length} pacchi`, parcelId: id }).catch(() => {});
    }

    if (global.io) global.io.to("fleet").emit("fleetUpdate", { type: "bulk-status", count: result.count, status });

    res.json({ updated: result.count, status });
  } catch (err) {
    logger.error("Errore bulk status", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore cambio stato di gruppo" });
  }
});

// ─── PATCH /bulk-disassign — Disassegna pacchi dalla rotta ────────────────
router.patch("/bulk-disassign", authenticateToken, csrfProtection, async (req, res) => {
  try {
    if (req.user?.role?.toLowerCase() !== "admin")
      return res.status(403).json({ error: "Riservato agli admin" });

    const { parcelIds } = req.body;
    if (!Array.isArray(parcelIds) || !parcelIds.length)
      return res.status(400).json({ error: "Seleziona almeno un pacco" });

    const ids = parcelIds.map(id => parseInt(id)).filter(n => !isNaN(n));

    const result = await prisma.parcel.updateMany({
      where: { id: { in: ids } },
      data: { waybillId: null, status: "PENDING" },
    });

    const who = `${req.user.name || ""} ${req.user.surname || ""}`.trim() || req.user.email;
    logger.info("Bulk disassign", { count: result.count, by: who });

    for (const id of ids) {
      await logAction({ entityType: "parcel", entityId: id, action: "disassign", oldValue: { waybillId: "removed" }, newValue: { status: "PENDING" }, performedBy: req.user.id, performedByName: who, note: `Disassegnazione di gruppo (${ids.length} pacchi)`, parcelId: id }).catch(() => {});
    }

    if (global.io) global.io.to("fleet").emit("fleetUpdate", { type: "bulk-disassign", count: result.count });

    res.json({ updated: result.count, message: `${result.count} pacchi disassegnati` });
  } catch (err) {
    logger.error("Errore bulk disassign", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore disassegnazione di gruppo" });
  }
});

// ─── PUT (full update) ────────────────────────────────────────────────────
// Allowlist of fields that can be updated via PUT
const PARCEL_UPDATABLE_FIELDS = [
  'description', 'recipientName', 'recipientPhone', 'recipientAddress',
  'recipientCity', 'recipientProvince', 'recipientZip', 'recipientPaese',
  'recipientEmail', 'senderName', 'senderPhone', 'senderAddress',
  'senderCity', 'senderProvince', 'senderZip', 'senderPaese', 'senderEmail',
  'weight', 'quantity', 'dimensions', 'trackingNotes', 'routeOrder',
  'corriere', 'servizioSpedizione', 'deliveryExperience',
  'tipoContenuto', 'valoreDichiarato', 'unitaPeso', 'unitaDimensioni',
  'istruzioniSpeciali', 'firmaRichiesta', 'assicurazione',
  'etichettaResoPrepagata', 'carrierPickup',
  'dataRitiroPrevista', 'dataConsegnaStimata',
];

router.put("/:id", authenticateToken, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    // Only allow whitelisted fields — prevents mass assignment
    const safeData = {};
    for (const key of PARCEL_UPDATABLE_FIELDS) {
      if (req.body[key] !== undefined) safeData[key] = req.body[key];
    }

    const updated = await prisma.parcel.update({ where:{ id }, data:safeData });
    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:id, action:'update', newValue:safeData, performedBy:req.user.id, performedByName:who, parcelId:id });
    res.json(updated);
  } catch (err) {
    logger.error("Errore aggiornamento pacco", { error: err.message });
    res.status(500).json({ error:"Errore durante l'aggiornamento del pacco" });
  }
});

// ─── PATCH /status — state machine ────────────────────────────────────────
router.patch("/:id/status", authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, note } = req.body;
    if (!status) return res.status(400).json({ error:"Status obbligatorio" });

    const validStatuses = Object.values(ParcelStatus);
    if (!validStatuses.includes(status))
      return res.status(400).json({ error:`Status non valido: ${validStatuses.join(", ")}` });

    const parcel = await prisma.parcel.findUnique({ where:{ id } });
    if (!parcel) return res.status(404).json({ error:"Pacco non trovato" });

    const userRole = req.user?.role?.toLowerCase();
    if (userRole === 'driver' && status === 'DELIVERED')
      return res.status(422).json({error:'Usa la conferma con codice, foto e firma'});
    if (userRole === 'driver' && status === 'FAILED' && (typeof note !== 'string' || !note.trim()))
      return res.status(422).json({error:'Indica il motivo'});
    const currentStatus = parcel.status;

    let assignedDriverId = null;
    if (userRole === 'driver' && parcel.waybillId) {
      const assignment = await prisma.waybill.findUnique({
        where: { id: parcel.waybillId },
        select: { route: { select: { driverId: true } } },
      });
      assignedDriverId = assignment?.route?.driverId ?? null;
    }
    const decision = validateParcelTransition({
      from: currentStatus, to: status, role: userRole,
      actorId: req.user?.id, assignedDriverId,
    });
    if (!decision.ok) {
      return res.status(decision.httpStatus).json({
        error: decision.code === 'NOT_ASSIGNED'
          ? 'Consegna non assegnata al driver corrente'
          : decision.code === 'STATUS_UNCHANGED'
            ? 'Il pacco è già nello stato richiesto'
            : 'Transizione di stato non consentita',
        code: decision.code,
      });
    }

    // Compare-and-swap: concurrent scanners/operators cannot overwrite a newer state.
    const changed = await prisma.parcel.updateMany({
      where: { id, status: currentStatus, ...(userRole === 'driver' && {waybill:{route:{driverId:req.user.id}}}) },
      data: { status, deliveredAt: status === 'DELIVERED' ? new Date() : null },
    });
    if (changed.count !== 1) {
      return res.status(409).json({ error: 'Stato modificato da un altro operatore. Ricarica il pacco.', code: 'CONCURRENT_UPDATE' });
    }
    const updatedParcel = await prisma.parcel.findUnique({ where: { id } });

    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:id, action:'status_change', oldValue:{ status:currentStatus }, newValue:{ status }, performedBy:req.user.id, performedByName:who, note:note||null, parcelId:id });

    const notifTitle = `Pacco ${parcel.code} aggiornato`;
    const notifMsg = `Stato cambiato da "${STATUS_LABELS[currentStatus]||currentStatus}" a "${STATUS_LABELS[status]||status}"${note?`: ${note}`:''}`;
    await notifyAdmins({ title:notifTitle, message:notifMsg, type:statusType(status), parcelId:id });

    if (parcel.waybillId) {
      const waybill = await prisma.waybill.findUnique({ where:{ id:parcel.waybillId }, include:{ route:{ select:{ driverId:true } } } });
      if (waybill?.route?.driverId && waybill.route.driverId !== req.user.id)
        await sendNotification({ userId:waybill.route.driverId, title:notifTitle, message:notifMsg, type:statusType(status), parcelId:id });
    }

    if (global.io) global.io.to('fleet').emit('parcelStatusChanged', { parcelId:id, code:parcel.code, oldStatus:currentStatus, newStatus:status, changedBy:who, timestamp:new Date().toISOString() });

    // L15: email per destinatario su stati rilevanti
    if (['IN_TRANSIT','DELIVERED','FAILED'].includes(status) && parcel.recipientEmail) {
      emailParcelStatusChanged(parcel, status, parcel.recipientEmail).catch(() => {});
    }

    // Webhook dispatch
    dispatch(EVENTS.PARCEL_STATUS_CHANGED, { ...updatedParcel, oldStatus: currentStatus }).catch(() => {});
    if (status === 'DELIVERED') dispatch(EVENTS.PARCEL_DELIVERED, updatedParcel).catch(() => {});
    if (status === 'FAILED') dispatch(EVENTS.PARCEL_FAILED, updatedParcel).catch(() => {});

    res.json(updatedParcel);
  } catch (err) {
    logger.error("Errore cambio status pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante il cambio dello status" });
  }
});

// ─── PUT /mark-delivered — driver confirms delivery (photo + signature) ───
router.put("/:id/mark-delivered", authenticateToken, csrfProtection, validateId, uploadDelivery.fields([
  { name:'photo', maxCount:1 }, { name:'signature', maxCount:1 },
]), async (req, res) => {
  let saved = false;
  try {
    const id = parseInt(req.params.id);
    const userRole = req.user?.role?.toLowerCase();
    if (!['driver','admin'].includes(userRole))
      return res.status(403).json({ error:"Solo driver o admin possono confermare consegne" });

    const parcel = await prisma.parcel.findUnique({ where:{ id } });
    if (!parcel) return res.status(404).json({ error:"Pacco non trovato" });
    if (parcel.status === 'DELIVERED') return res.status(409).json({ error:"Pacco già consegnato" });

    if (userRole === 'driver') {
      const assignment = parcel.waybillId
        ? await prisma.waybill.findUnique({
            where: { id: parcel.waybillId },
            select: { route: { select: { driverId: true } } },
          })
        : null;
      const decision = validateParcelTransition({
        from: parcel.status, to: 'DELIVERED', role: userRole,
        actorId: req.user?.id, assignedDriverId: assignment?.route?.driverId,
      });
      if (!decision.ok) {
        return res.status(decision.httpStatus).json({
          error: decision.code === 'NOT_ASSIGNED'
            ? 'Consegna non assegnata al driver corrente'
            : 'La consegna richiede lo stato IN_TRANSIT',
          code: decision.code,
        });
      }
    }

    const error = require('../lib/deliveryProof').proofError(parcel, req.body, req.files);
    if (error) return res.status(422).json({error});
    const { notes, location, parkedAt } = req.body;
    let locationParsed = null;
    try { locationParsed = location ? JSON.parse(location) : null; } catch {}

    if (locationParsed && !(Math.abs(locationParsed.latitude) <= 90 && Math.abs(locationParsed.longitude) <= 180 &&
        Number.isFinite(locationParsed.latitude) && Number.isFinite(locationParsed.longitude)))
      return res.status(422).json({error:'Coordinate non valide'});
    const base = process.env.BASE_URL || process.env.FRONTEND_URL || 'http://localhost:3000';

    // Validate uploaded files are real images (magic bytes)
    const uploadedFiles = [...(req.files?.photo || []), ...(req.files?.signature || [])];
    for (const file of uploadedFiles) {
      if (!validateImageMagic(file.path)) {
        // Delete invalid files
        for (const f of uploadedFiles) {
          try { fs.unlinkSync(f.path); } catch {}
        }
        return res.status(400).json({ error: 'Il file caricato non è un\'immagine valida' });
      }
    }

    const photoUrl = req.files?.photo?.[0] ? `${base}/uploads/deliveries/${req.files.photo[0].filename}` : null;
    const signatureUrl = req.files?.signature?.[0] ? `${base}/uploads/deliveries/${req.files.signature[0].filename}` : null;

    const changed = await prisma.parcel.updateMany({
      where: { id, code:parcel.code, numeroTracking:parcel.numeroTracking, status: parcel.status,
        ...(userRole === 'driver' && {waybill:{route:{driverId:req.user.id}}}) },
      data: {
        status: 'DELIVERED', deliveredAt: new Date(),
        trackingNotes: notes || parcel.trackingNotes,
        ...(photoUrl && { proofPhotoUrl: photoUrl }),
        ...(signatureUrl && { signatureUrl }),
        ...(locationParsed && { deliveryLocation: locationParsed }),
      },
    });
    if (changed.count !== 1) {
      for (const file of uploadedFiles) {
        try { fs.unlinkSync(file.path); } catch { /* already removed */ }
      }
      return res.status(409).json({
        error: 'Consegna aggiornata da un altro operatore. Riprova dopo averla ricaricata.',
        code: 'CONCURRENT_UPDATE',
      });
    }
    saved = true;
    const updated = await prisma.parcel.findUnique({ where: { id } });

    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:id, action:'status_change', oldValue:{ status:parcel.status }, newValue:{ status:'DELIVERED', parkedAt, codeVerified:true, hasPhoto:!!photoUrl, hasSignature:!!signatureUrl, location:locationParsed }, performedBy:req.user.id, performedByName:who, note:notes||'Confermato da driver', parcelId:id });

    await notifyAdmins({ title:`✅ Pacco ${parcel.code} consegnato`, message:`Il driver ${who} ha confermato la consegna a ${parcel.recipientName}${locationParsed?` (GPS: ${locationParsed.latitude?.toFixed(4)}, ${locationParsed.longitude?.toFixed(4)})`:''}.`, type:'success', parcelId:id });

    if (global.io) global.io.to('fleet').emit('parcelStatusChanged', { parcelId:id, code:parcel.code, oldStatus:parcel.status, newStatus:'DELIVERED', changedBy:who, hasProof:!!photoUrl, timestamp:new Date().toISOString() });

    res.json({ success:true, parcel:updated });
  } catch (err) {
    logger.error("Errore mark-delivered", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante la conferma consegna" });
  } finally {
    if (!saved) for (const file of Object.values(req.files || {}).flat()) {
      try { fs.unlinkSync(file.path); } catch { /* multer may have removed it */ }
    }
  }
});

// ─── POST /auto-assign ────────────────────────────────────────────────────
router.post("/auto-assign", authenticateToken, csrfProtection, requireAdmin, async (req, res) => {
  try {
    const pendingParcels = await prisma.parcel.findMany({ where:{ status:'PENDING', waybillId:null } });
    const activeRoutes = await prisma.route.findMany({
      where:{ status:{ in:['planned','assigned','in_transit'] } },
      include:{ waybills:{ include:{ parcels:true } } },
    });

    if (activeRoutes.length === 0)
      return res.json({ success:true, assigned:0, message:'Nessuna rotta attiva disponibile' });

    let assigned = 0;
    const assignments = [];

    for (const parcel of pendingParcels) {
      const city = parcel.recipientCity?.toLowerCase().trim();
      if (!city) continue;

      const matchingRoute = activeRoutes.find(r =>
        r.destination?.toLowerCase().includes(city) ||
        city.includes(r.destination?.toLowerCase().trim()||'')
      );
      if (!matchingRoute) continue;

      let waybill = matchingRoute.waybills[0];
      if (!waybill) {
        const admin = await prisma.user.findFirst({ where:{ role:{ name:'admin' }, is_deleted:false } });
        waybill = await prisma.waybill.create({
          data:{ code:`WB-AUTO-${Date.now()}-${matchingRoute.id}`, userId:admin?.id||req.user.id, routeId:matchingRoute.id },
        });
        matchingRoute.waybills.push({ ...waybill, parcels:[] });
      }

      await prisma.parcel.update({ where:{ id:parcel.id }, data:{ waybillId:waybill.id, status:'ASSIGNED' } });

      const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
      await logAction({ entityType:'parcel', entityId:parcel.id, action:'status_change', oldValue:{ status:'PENDING' }, newValue:{ status:'ASSIGNED', waybillId:waybill.id, routeId:matchingRoute.id }, performedBy:req.user.id, performedByName:who, note:`Auto-assegnato a rotta ${matchingRoute.origin} → ${matchingRoute.destination}`, parcelId:parcel.id });

      if (matchingRoute.driverId)
        await sendNotification({ userId:matchingRoute.driverId, title:'📦 Nuovo pacco assegnato', message:`Il pacco ${parcel.code} (${parcel.recipientName} - ${parcel.recipientCity}) è stato assegnato alla tua rotta.`, type:'info', parcelId:parcel.id });

      assigned++;
      assignments.push({ parcelId:parcel.id, parcelCode:parcel.code, recipientCity:parcel.recipientCity, routeId:matchingRoute.id, routeDestination:matchingRoute.destination, waybillId:waybill.id });
    }

    if (global.io && assigned > 0) global.io.to('fleet').emit('parcelsAutoAssigned', { count:assigned, assignments });

    res.json({ success:true, assigned, total:pendingParcels.length, assignments });
  } catch (err) {
    logger.error("Errore auto-assign", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante l'assegnazione automatica" });
  }
});

// ─── DELETE ───────────────────────────────────────────────────────────────
router.delete("/:id", authenticateToken, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const parcel = await prisma.parcel.findUnique({ where:{ id } });
    if (!parcel) return res.status(404).json({ error:"Pacco non trovato" });

    await prisma.$transaction(async (tx) => {
      if (parcel.waybillId) await tx.parcel.update({ where:{ id }, data:{ waybillId:null, status:"PENDING" } });
      await tx.notification.deleteMany({ where:{ parcelId:id } });
      await tx.auditLog.deleteMany({ where:{ parcelId:id } });
      await tx.parcel.delete({ where:{ id } });
    });

    res.json({ message:"Pacco eliminato" });
  } catch (err) {
    logger.error("Errore eliminazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante l'eliminazione" });
  }
});

// ─── L9: PRINTABLE LABEL HTML ───────────────────────────────────────────────
router.get('/:id/label', authenticateToken, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const parcel = await prisma.parcel.findUnique({
      where: { id },
      include: {
        waybill: { include: { route: { select: { name: true, driverId: true } } } },
      },
    });
    if (!parcel) return res.status(404).json({ error: 'Pacco non trovato' });

    const trackingUrl = `${process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:8080'}/tracking/${parcel.code}`;
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(trackingUrl)}`;

    const statusLabels = {
      PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
      IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
    };

    const html = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<title>Etichetta — ${parcel.code}</title>
<style>
  @page { size: 100mm 150mm; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: Arial, sans-serif; }
  body { width: 100mm; height: 150mm; padding: 6mm; background: #fff; }
  .header { display: flex; justify-content: space-between; align-items: center;
            border-bottom: 2px solid #1e40af; padding-bottom: 4mm; margin-bottom: 4mm; }
  .logo { font-size: 18px; font-weight: 900; color: #1e40af; letter-spacing: -0.5px; }
  .code { font-size: 13px; font-weight: 700; color: #374151; font-family: monospace; }
  .qr { text-align: center; margin: 3mm 0; }
  .qr img { width: 28mm; height: 28mm; }
  .recipient { background: #f1f5f9; border-radius: 4px; padding: 3mm; margin: 3mm 0; }
  .recipient .label { font-size: 8px; text-transform: uppercase; color: #6b7280; letter-spacing: .5px; }
  .recipient .name { font-size: 13px; font-weight: 700; color: #111827; margin: 1mm 0; }
  .recipient .addr { font-size: 10px; color: #374151; line-height: 1.4; }
  .meta { display: flex; gap: 3mm; margin-top: 3mm; }
  .meta-item { flex: 1; background: #f9fafb; border: 1px solid #e5e7eb;
               border-radius: 3px; padding: 2mm; text-align: center; }
  .meta-item .ml { font-size: 7px; text-transform: uppercase; color: #9ca3af; }
  .meta-item .mv { font-size: 11px; font-weight: 700; color: #111827; }
  .status { display: inline-block; background: #dbeafe; color: #1d4ed8;
            padding: 1mm 3mm; border-radius: 3px; font-size: 9px; font-weight: 700; margin-top: 2mm; }
  .barcode { font-family: monospace; font-size: 8px; color: #6b7280; text-align: center;
             margin-top: 2mm; letter-spacing: 3px; }
  @media print {
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
  }
  .print-btn { display: block; margin: 8px auto; padding: 8px 20px; background: #1e40af;
               color: #fff; border: none; border-radius: 5px; cursor: pointer; font-size: 14px; }
</style>
</head>
<body>
<button class="print-btn no-print" onclick="window.print()">🖨️ Stampa etichetta</button>

<div class="header">
  <span class="logo">📦 LOGSY</span>
  <span class="code">${parcel.code}</span>
</div>

<div class="qr"><img src="${qrApiUrl}" alt="QR"></div>

<div class="recipient">
  <div class="label">Destinatario</div>
  <div class="name">${parcel.recipientName || '—'}</div>
  <div class="addr">${parcel.recipientAddress || ''}</div>
  ${parcel.recipientCity ? `<div class="addr">${parcel.recipientCity}${parcel.recipientProvince ? ' (' + parcel.recipientProvince + ')' : ''}</div>` : ''}
</div>

<div class="meta">
  <div class="meta-item">
    <div class="ml">Peso</div>
    <div class="mv">${parcel.weight ? parcel.weight + ' kg' : '—'}</div>
  </div>
  <div class="meta-item">
    <div class="ml">Q.tà</div>
    <div class="mv">${parcel.quantity || 1}</div>
  </div>
  <div class="meta-item">
    <div class="ml">Stato</div>
    <div class="mv" style="font-size:9px">${statusLabels[parcel.status] || parcel.status}</div>
  </div>
</div>

${parcel.waybill?.route?.name ? `<div class="barcode">ROTTA: ${parcel.waybill.route.name}</div>` : ''}
<div class="barcode">${parcel.code}</div>
</body></html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    logger.error('Errore generazione etichetta', { error: err.message, id });
    res.status(500).json({ error: 'Errore generazione etichetta' });
  }
});

// ─── L7: PUBLIC TRACKING (no auth required) ───────────────────────────────
router.get('/public/tracking/:code', async (req, res) => {
  const { code } = req.params;
  try {
    const parcel = await prisma.parcel.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        waybill: {
          include: {
            route: {
              select: {
                origin: true,
                destination: true,
                status: true,
                driver: { select: { name: true, surname: true } },
              },
            },
          },
        },
      },
    });

    if (!parcel) return res.status(404).json({ error: 'Pacco non trovato' });

    // Return only public-safe fields
    res.json({
      code: parcel.code,
      description: parcel.description,
      status: parcel.status,
      trackingNotes: parcel.trackingNotes,
      weight: parcel.weight,
      recipientName: parcel.recipientName,
      recipientCity: parcel.recipientCity,
      recipientProvince: parcel.recipientProvince,
      deliveryAddress: parcel.recipientAddress,
      senderCity: parcel.senderCity,
      createdAt: parcel.createdAt,
      updatedAt: parcel.updatedAt,
      route: parcel.waybill?.route
        ? {
            origin: parcel.waybill.route.origin,
            destination: parcel.waybill.route.destination,
            status: parcel.waybill.route.status,
            driver: parcel.waybill.route.driver
              ? `${parcel.waybill.route.driver.name} ${parcel.waybill.route.driver.surname[0]}.`
              : null,
          }
        : null,
    });
  } catch (err) {
    logger.error('Errore public tracking', { error: err.message, code });
    res.status(500).json({ error: 'Errore interno' });
  }
});

module.exports = router;
