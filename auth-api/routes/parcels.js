// routes/parcels.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { ParcelStatus } = require("@prisma/client");
const { authenticateToken, requireRole } = require("../middleware/auth");
const flow = require('../services/routeWorkflow');
const {normalize, statusFilter} = require('../services/parcelInput');
const warehouse = requireRole(['Admin', 'Dispatcher', 'Warehouse Manager']);
const scope = user => user.role?.toLowerCase() === 'driver'
  ? {waybill: {route: {driverId:user.id, status:{not:"cancelled"}}}} : {};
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
    cb(null, `delivery_${req.params.id}_${crypto.randomUUID()}${ext}`);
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
    const {page,limit} = flow.paging(req.query, MAX_PAGE_SIZE, MAX_PAGE_SIZE);
    const status = req.query.status ? String(req.query.status).toUpperCase() : "";
    if (status && !Object.values(ParcelStatus).includes(status))
      return res.status(400).json({error:'Stato pacco non valido'});
    const available = req.query.available === 'true';
    if (available && status && status !== 'PENDING')
      return res.status(400).json({error:'I pacchi disponibili devono essere in attesa'});
    const sortField = SORT_FIELDS.has(req.query.sortField) ? req.query.sortField : "createdAt";
    const sortDir = req.query.sortDir === "asc" ? "asc" : "desc";
    const searchWhere = buildSearchWhere(req.query.q);

    const where = {
      ...scope(req.user),
      ...(available ? flow.available : {}),
      ...(searchWhere || {}),
      ...(status ? { status } : {}),
    };

    const [total, parcels, counts] = await prisma.$transaction([
      prisma.parcel.count({ where }),
      prisma.parcel.findMany({
        where,
        orderBy: [{ [sortField]: sortDir }, {id:sortDir}],
        include: { waybill: true },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.parcel.groupBy({
        by: ["status"],
        _count: { status: true },
        where: { ...scope(req.user), ...(available ? flow.available : {}), ...searchWhere },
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
    if (flow.respond(res, err)) return;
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
        status: {not:'ARCHIVED'},
        waybill: {
          route: { driverId, status: {not:'cancelled'} }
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
      where: { id, ...scope(req.user) },
      include: {
        waybill: { include: { route: { include: { vehicle: true } } } },
        auditLogs: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!parcel) return res.status(404).json({ error: "Pacco non trovato" });
    res.json(parcel);
  } catch (err) {
    logger.error("Errore recupero pacco", { error: err.message });
    res.status(500).json({ error: "Errore interno" });
  }
});

// ─── POST ─────────────────────────────────────────────────────────────────
router.post("/", authenticateToken, warehouse, csrfProtection, async (req, res) => {
  try {
    const code = generateParcelCode();
    // Whitelist allowed fields to prevent mass assignment
    const safeData = {};
    for (const key of PARCEL_UPDATABLE_FIELDS) {
      if (req.body[key] !== undefined) safeData[key] = req.body[key];
    }
    const newParcel = await prisma.parcel.create({
      data: { ...safeData, code, ...normalize(req.body), status:"PENDING" },
    });
    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:newParcel.id, action:'create', newValue:{code:newParcel.code,status:'PENDING'}, performedBy:req.user.id, performedByName:who, parcelId:newParcel.id });
    // L15: email notification (non-blocking)
    if (req.body.notifyEmail) emailParcelCreated(newParcel, req.body.notifyEmail).catch(() => {});
    else emailParcelCreated(newParcel, req.user.email).catch(() => {});
    res.status(201).json(newParcel);
  } catch (err) {
    if (flow.respond(res, err)) return;
    if (err.name === 'PrismaClientValidationError') return res.status(400).json({error:'Dati del pacco non validi.'});
    logger.error("Errore creazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante la creazione del pacco" });
  }
});

// ─── POST /bulk ───────────────────────────────────────────────────────────
router.post("/bulk", authenticateToken, warehouse, csrfProtection, async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : [];
    if (!items.length) return res.status(400).json({ error: "Array vuoto" });

    const errors = [];
    const seenTracking = new Set();
    const data = [];

    items.forEach((raw, index) => {
      const item = raw || {};
      let fields;
      try { fields = normalize(item); }
      catch (error) {
        errors.push({index, message:error.message});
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
        ...fields, numeroTracking: numeroTracking || null,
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
    if (flow.respond(res,err)) return;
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

    const ids = flow.idsOf(parcelIds);
    const extraData = status === "DELIVERED" ? { deliveredAt: new Date() } :
      status === "ARCHIVED" ? {} : { deliveredAt:null };

    const result = await flow.transaction(prisma, async tx => {
      const updated = await tx.parcel.updateMany({
        where: {id:{in:ids}, ...statusFilter(status)},
        data: {status, ...extraData},
      });
      if (updated.count !== ids.length) throw new flow.WorkflowError(409,'Nessuna modifica. Controlla gli esiti finali e usa la rotta per assegnare o rimuovere i pacchi.');
      return updated;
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
    if (flow.respond(res,err)) return;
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

    const ids = flow.idsOf(parcelIds);

    const result = await flow.transaction(prisma, async tx => {
      const changed = await tx.parcel.updateMany({
        where: {id:{in:ids}, status:{in:['ASSIGNED','PENDING']}, deliveredAt:null,
          waybill:{route:{status:{in:['assigned','planned']}}}},
        data: {waybillId:null, status:'PENDING', routeOrder:null},
      });
      if (changed.count !== ids.length) throw new flow.WorkflowError(409,'Selezione cambiata o già lavorata. Nessuna modifica.');
      return changed;
    });

    const who = `${req.user.name || ""} ${req.user.surname || ""}`.trim() || req.user.email;
    logger.info("Bulk disassign", { count: result.count, by: who });

    for (const id of ids) {
      await logAction({ entityType: "parcel", entityId: id, action: "disassign", oldValue: { waybillId: "removed" }, newValue: { status: "PENDING" }, performedBy: req.user.id, performedByName: who, note: `Disassegnazione di gruppo (${ids.length} pacchi)`, parcelId: id }).catch(() => {});
    }

    if (global.io) global.io.to("fleet").emit("fleetUpdate", { type: "bulk-disassign", count: result.count });

    res.json({ updated: result.count, message: `${result.count} pacchi disassegnati` });
  } catch (err) {
    if (flow.respond(res,err)) return;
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

router.put("/:id", authenticateToken, warehouse, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    // Only allow whitelisted fields — prevents mass assignment
    const safeData = {};
    for (const key of PARCEL_UPDATABLE_FIELDS) {
      if (req.body[key] !== undefined) safeData[key] = req.body[key];
    }

    const updated = await prisma.parcel.update({ where:{ id }, data:{...safeData,...normalize(req.body,true)} });
    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:id, action:'update', newValue:safeData, performedBy:req.user.id, performedByName:who, parcelId:id });
    res.json(updated);
  } catch (err) {
    if (flow.respond(res, err)) return;
    if (err.name === 'PrismaClientValidationError') return res.status(400).json({error:'Dati del pacco non validi.'});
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
    const currentStatus = parcel.status;
    if (['DELIVERED','RETURNED','ARCHIVED'].includes(currentStatus))
      return res.status(409).json({error:'Il pacco ha già un esito finale.'});
    const filters = statusFilter(status);
    if ((filters.waybillId === null) !== (parcel.waybillId === null))
      return res.status(409).json({error:'Usa la rotta per assegnare o rimuovere il pacco.'});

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
      where: { id, status: currentStatus, waybillId:parcel.waybillId, ...scope(req.user) },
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
    if (flow.respond(res, err)) return;
    if (err.name === 'PrismaClientValidationError') return res.status(400).json({error:'Dati del pacco non validi.'});
    logger.error("Errore cambio status pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante il cambio dello status" });
  }
});

// ─── PUT /mark-delivered — driver confirms delivery (photo + signature) ───
router.put("/:id/mark-delivered", authenticateToken, csrfProtection, validateId, uploadDelivery.fields([
  { name:'photo', maxCount:1 }, { name:'signature', maxCount:1 },
]), async (req, res) => {
  // Multer has already stored the files. Discard them on early rejection.
  const uploadedFiles = [...(req.files?.photo || []), ...(req.files?.signature || [])];
  let committed = false;
  try {
    const id = parseInt(req.params.id);
    const userRole = req.user?.role?.toLowerCase();
    if (!['driver','admin'].includes(userRole))
      return res.status(403).json({ error:"Solo driver o admin possono confermare consegne" });

    const parcel = await prisma.parcel.findUnique({ where:{ id } });
    if (!parcel) return res.status(404).json({ error:"Pacco non trovato" });
    if (parcel.status !== 'IN_TRANSIT' || !parcel.waybillId)
      return res.status(409).json({error:'La consegna richiede un pacco in transito su una rotta.'});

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

    const { notes, location } = req.body;
    let locationParsed = null;
    try { locationParsed = location ? JSON.parse(location) : null; } catch {}

    const base = process.env.BASE_URL || process.env.FRONTEND_URL || 'http://localhost:3000';

    // Validate uploaded files are real images (magic bytes)
    for (const file of uploadedFiles) {
      if (!validateImageMagic(file.path)) {
        return res.status(400).json({ error: 'Il file caricato non è un\'immagine valida' });
      }
    }

    const photoUrl = req.files?.photo?.[0] ? `${base}/uploads/deliveries/${req.files.photo[0].filename}` : null;
    const signatureUrl = req.files?.signature?.[0] ? `${base}/uploads/deliveries/${req.files.signature[0].filename}` : null;

    const changed = await prisma.parcel.updateMany({
      where: { id, status: parcel.status, waybillId:parcel.waybillId, ...scope(req.user) },
      data: {
        status: 'DELIVERED', deliveredAt: new Date(),
        trackingNotes: notes || parcel.trackingNotes,
        ...(photoUrl && { proofPhotoUrl: photoUrl }),
        ...(signatureUrl && { signatureUrl }),
        ...(locationParsed && { deliveryLocation: locationParsed }),
      },
    });
    if (changed.count !== 1) {
      return res.status(409).json({
        error: 'Consegna aggiornata da un altro operatore. Riprova dopo averla ricaricata.',
        code: 'CONCURRENT_UPDATE',
      });
    }
    committed = true;
    const updated = await prisma.parcel.findUnique({ where: { id } });

    const who = `${req.user.name||''} ${req.user.surname||''}`.trim() || req.user.email;
    await logAction({ entityType:'parcel', entityId:id, action:'status_change', oldValue:{ status:parcel.status }, newValue:{ status:'DELIVERED', hasPhoto:!!photoUrl, hasSignature:!!signatureUrl, location:locationParsed }, performedBy:req.user.id, performedByName:who, note:notes||'Confermato da driver', parcelId:id });

    await notifyAdmins({ title:`✅ Pacco ${parcel.code} consegnato`, message:`Il driver ${who} ha confermato la consegna a ${parcel.recipientName}${locationParsed?` (GPS: ${locationParsed.latitude?.toFixed(4)}, ${locationParsed.longitude?.toFixed(4)})`:''}.`, type:'success', parcelId:id });

    if (global.io) global.io.to('fleet').emit('parcelStatusChanged', { parcelId:id, code:parcel.code, oldStatus:parcel.status, newStatus:'DELIVERED', changedBy:who, hasProof:!!photoUrl, timestamp:new Date().toISOString() });

    res.json({ success:true, parcel:updated });
  } catch (err) {
    logger.error("Errore mark-delivered", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante la conferma consegna" });
  } finally {
    if (!committed) await Promise.all(uploadedFiles.map(file =>
      fs.promises.unlink(file.path).catch(() => logger.warn('Pulizia allegato non riuscita'))));
  }
});

// ─── POST /auto-assign ────────────────────────────────────────────────────
router.post("/auto-assign", authenticateToken, csrfProtection, requireAdmin, async (req, res) => {
  try {
    const pendingParcels = await prisma.parcel.findMany({ where: flow.available });
    const activeRoutes = await prisma.route.findMany({
      where:{ status:{ in:['planned','assigned'] } },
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
        r.destination?.trim().toLowerCase() === city
      );
      if (!matchingRoute) continue;
      let waybill;
      try {
        waybill = await flow.transaction(prisma, async tx => {
          const route = await flow.loadRoute(tx, matchingRoute.id);
          if (route.destination?.trim().toLowerCase() !== city) return null;
          return flow.attach(tx, route, [parcel.id], req.user.id);
        });
      } catch (error) {
        if (error.status === 409 || error.code === 'P2034') continue;
        throw error;
      }
      if (!waybill) continue;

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
router.delete("/:id", authenticateToken, warehouse, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await flow.transaction(prisma, async tx => {
      const parcel = await tx.parcel.findUnique({where:{id}});
      if (!parcel) throw new flow.WorkflowError(404,'Pacco non trovato');
      if (parcel.waybillId || parcel.deliveredAt || parcel.status !== 'PENDING')
        throw new flow.WorkflowError(409,'Puoi eliminare solo pacchi in attesa senza rotta.');
      // The optional relations use ON DELETE SET NULL. Preserve existing audit records.
      await tx.parcel.delete({where:{id,...flow.available}});
      await tx.auditLog.create({data:{
        entityType:'parcel', entityId:id, action:'delete', performedBy:req.user.id,
        performedByName:[req.user.name,req.user.surname].filter(Boolean).join(' ') || req.user.email,
        oldValue:{status:parcel.status}
      }});
    });

    res.json({ message:"Pacco eliminato" });
  } catch (err) {
    if (flow.respond(res, err)) return;
    if (err.name === 'PrismaClientValidationError') return res.status(400).json({error:'Dati del pacco non validi.'});
    logger.error("Errore eliminazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error:"Errore durante l'eliminazione" });
  }
});

// ─── L9: PRINTABLE LABEL HTML ───────────────────────────────────────────────
router.get('/:id/label', authenticateToken, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const parcel = await prisma.parcel.findUnique({
      where: { id, ...scope(req.user) },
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
