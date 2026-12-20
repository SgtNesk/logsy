const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/auth");
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { emailDriverAssigned } = require('../services/emailService');

const prisma = require('../lib/prisma');
const flow = require('../services/routeWorkflow');

function refreshDriver(id) {
  if (id) global.io?.to('user:' + id).emit('parcelUpdated');
}

// Admin check middleware
function requireAdmin(req, res, next) {
  if (req.user?.role?.toLowerCase() !== 'admin') {
    return res.status(403).json({ message: "Accesso riservato agli admin" });
  }
  next();
}

// 📦 POST /api/routes/create - Crea una nuova rotta con parcels selezionati
router.post("/create", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const { parcelIds, name, origin, destination, driverId } = req.body;

    if ([origin,destination].some(v => v != null && typeof v !== 'string'))
      return res.status(400).json({error: 'Origine o destinazione non valida'});
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "Nome rotta obbligatorio" });
    }

    const ids = flow.idsOf(parcelIds);
    const departure_time = new Date();
    const arrival_time = new Date(Date.now() + 8 * 60 * 60 * 1000); // +8 ore

    // Risolvi driver se fornito (veicolo assegnato separatamente via QR scan)
    let resolvedDriverId = null;
    let initialStatus = "planned";

    if (driverId) {
      const driver = await prisma.user.findUnique({
        where: { id: flow.positive(driverId) },
        include: { role: true },
      });
      if (!driver || driver.is_deleted || driver.status !== 'attivo') return res.status(404).json({ error: "Driver non trovato" });
      if (driver.role.name.toLowerCase() !== "driver")
        return res.status(400).json({ error: "Utente non è un driver" });
      resolvedDriverId = driver.id;
      initialStatus = "assigned";
    }

    const newRoute = await flow.transaction(prisma, async tx => {
      const route = await tx.route.create({
        data: {
          name: name.trim(), origin: origin?.trim() || null, destination: destination?.trim() || null,
          status: initialStatus, departure_time, arrival_time, driverId: resolvedDriverId
        },
        include: { waybills: true }
      });
      await flow.attach(tx, route, ids, req.user.id);
      return tx.route.findUniqueOrThrow({
        where: { id: route.id },
        include: {
          driver: { select: { id: true, name: true, surname: true } },
          vehicle: true, waybills: { include: { parcels: true } }
        }
      });
    });

    // Only notify after commit. A notification failure must not invite a second creation.
    if (resolvedDriverId) {
      const { sendNotification } = require('../services/notificationService');
      await sendNotification({
        userId: resolvedDriverId,
        title: `📦 Nuova rotta assegnata: ${name.trim()}`,
        message: `Ti è stata assegnata la rotta "${name.trim()}" con ${parcelIds.length} pacco${parcelIds.length !== 1 ? 'i' : ''}.`,
        type: 'info',
      }).catch(() => logger.warn('Notifica rotta non inviata'));
      // L15: email al driver
      const driverForEmail = await prisma.user.findUnique({ where: { id: resolvedDriverId } }).catch(() => null);
      if (driverForEmail) emailDriverAssigned(driverForEmail, newRoute, parcelIds.length).catch(() => {});
    }

    refreshDriver(resolvedDriverId);
    res.status(201).json(newRoute);
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore creazione rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore creazione rotta." });
  }
});

// ─── POST /api/routes/optimize — L12 Nearest-neighbor TSP su pacchi selezionati ─
// DEVE stare prima di /:id/* per evitare che Express catturi /optimize come :id
router.post("/optimize", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const { parcelIds } = req.body;
    if (!Array.isArray(parcelIds) || parcelIds.length < 2) {
      return res.status(400).json({ error: "Servono almeno 2 pacchi per ottimizzare" });
    }

    const ids = flow.idsOf(parcelIds);
    const parcels = await prisma.parcel.findMany({
      where: { id: { in: ids } },
      select: { id: true, code: true, recipientName: true, recipientCity: true, recipientZip: true },
    });

    if (parcels.length < 2) {
      return res.status(400).json({ error: "Pacchi non trovati o insufficienti" });
    }

    // Nearest-neighbor TSP sulla vicinanza numerica del CAP
    const visited = new Set();
    const ordered = [];
    let current = parcels[0];
    visited.add(current.id);
    ordered.push(current);

    while (ordered.length < parcels.length) {
      let nearest = null;
      let minDist = Infinity;
      const zipA = parseInt(current.recipientZip) || 0;
      for (const p of parcels) {
        if (visited.has(p.id)) continue;
        const zipB = parseInt(p.recipientZip) || 0;
        const dist = Math.abs(zipA - zipB);
        if (dist < minDist) { minDist = dist; nearest = p; }
      }
      if (!nearest) break;
      visited.add(nearest.id);
      ordered.push(nearest);
      current = nearest;
    }

    // Stima km: ogni 1000 diff CAP ≈ 30 km
    let totalZipDiff = 0;
    for (let i = 1; i < ordered.length; i++) {
      const a = parseInt(ordered[i - 1].recipientZip) || 0;
      const b = parseInt(ordered[i].recipientZip) || 0;
      totalZipDiff += Math.abs(a - b);
    }
    const estimatedKm = Math.round((totalZipDiff / 1000) * 30);

    const who = `${req.user.name || ""} ${req.user.surname || ""}`.trim() || req.user.email;
    logger.info("Percorso ottimizzato (L12 TSP)", { parcels: ordered.length, estimatedKm, by: who });

    res.json({ order: ordered, estimatedKm });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore ottimizzazione percorso L12", { error: err.message });
    res.status(500).json({ error: "Errore ottimizzazione." });
  }
});

// 🚚 PATCH /api/routes/:id/assign - Assegna driver a una rotta (senza richiedere veicolo)
router.patch("/:id/assign", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const { driverId } = req.body;

    if (!driverId) {
      return res.status(400).json({ error: "driverId obbligatorio" });
    }

    // Verifica che il driver esista
    const driver = await prisma.user.findUnique({
      where: { id: flow.positive(driverId) },
      include: { role: true }
    });

    if (!driver || driver.is_deleted || driver.status !== 'attivo') {
      return res.status(404).json({ error: "Driver non trovato" });
    }

    if (driver.role.name.toLowerCase() !== "driver") {
      return res.status(400).json({ error: "Utente non è un driver" });
    }

    const previous = await flow.loadRoute(prisma, routeId);
    // Assegna driver alla rotta — il veicolo verrà assegnato via QR scan dal driver
    const updatedRoute = await prisma.route.update({
      where: { id: routeId, driverId:previous.driverId, status: previous.status },
      data: {
        driverId: driver.id,
        status: "assigned"
      },
      include: {
        driver: { select: { id: true, name: true, surname: true, email: true } },
        vehicle: true,
        waybills: { include: { parcels: true } }
      }
    });

    if (previous.driverId !== driver.id) refreshDriver(previous.driverId);
    // L15: email al driver
    emailDriverAssigned(driver, updatedRoute, updatedRoute.waybills?.reduce((s, w) => s + w.parcels.length, 0) || 0).catch(() => {});

    refreshDriver(updatedRoute.driverId);
    res.json(updatedRoute);
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore assegnazione driver", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore assegnazione." });
  }
});

// 🔗 POST /api/routes/:id/assign-vehicle — Driver scansiona QR del veicolo per presa in carico
router.post("/:id/assign-vehicle", authenticateToken, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const { vehiclePlate } = req.body;

    if (typeof vehiclePlate !== 'string' || !vehiclePlate.trim()) {
      return res.status(400).json({ error: "Targa veicolo obbligatoria" });
    }

    const route = await prisma.route.findUnique({
      where: { id: routeId },
      include: { driver: true }
    });

    if (!route) return res.status(404).json({ error: "Rotta non trovata" });

    if (!['assigned','in_transit'].includes(route.status))
      return res.status(409).json({error:'Il veicolo richiede una rotta assegnata o in transito.'});

    // Solo il driver assegnato alla rotta (o un admin) può scansionare il veicolo
    const isAdmin = req.user.role?.toLowerCase() === "admin";
    if (!isAdmin && route.driverId !== req.user.id) {
      return res.status(403).json({ error: "Solo il driver assegnato a questa rotta può prendere in carico il veicolo" });
    }

    // Trova il veicolo dalla targa
    const vehicle = await prisma.vehicle.findUnique({
      where: { plate: vehiclePlate.toUpperCase().trim() }
    });

    if (!vehicle) {
      return res.status(404).json({ error: `Veicolo con targa "${vehiclePlate}" non trovato` });
    }

    if (vehicle.status !== "attivo") {
      return res.status(400).json({ error: `Veicolo ${vehicle.plate} non è attivo (stato: ${vehicle.status})` });
    }

    // Assegna il veicolo alla rotta
    const updatedRoute = await prisma.route.update({
      where: { id: routeId, driverId: route.driverId, status: route.status },
      data: { vehicleId: vehicle.id },
      include: {
        driver: { select: { id: true, name: true, surname: true } },
        vehicle: true,
        waybills: { include: { parcels: true } }
      }
    });

    // Log dell'assegnazione veicolo
    const who = `${req.user.name || ""} ${req.user.surname || ""}`.trim() || req.user.email;
    logger.info("Veicolo assegnato a rotta via QR", { routeId, vehiclePlate: vehicle.plate, vehicleId: vehicle.id, by: who });

    // Notifica admin
    const { notifyAdmins } = require('../services/notificationService');
    await notifyAdmins({
      title: `🚐 Veicolo ${vehicle.plate} preso in carico`,
      message: `${who} ha preso in carico il veicolo ${vehicle.model} (${vehicle.plate}) per la rotta "${route.name}"`,
      type: "info"
    }).catch(() => {});

    // Audit log
    const { logAction } = require('../services/auditService');
    await logAction({
      entityType: "route", entityId: routeId,
      action: "vehicle_assigned",
      oldValue: { vehicleId: route.vehicleId },
      newValue: { vehicleId: vehicle.id, plate: vehicle.plate },
      performedBy: req.user.id, performedByName: who,
      note: `Presa in carico veicolo ${vehicle.plate} via QR scan`
    }).catch(() => {});

    if (global.io) global.io.to("fleet").emit("fleetUpdate", { type: "vehicle-assigned", routeId, vehiclePlate: vehicle.plate });

    res.json({ success: true, route: updatedRoute, vehicle: { id: vehicle.id, plate: vehicle.plate, model: vehicle.model } });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore assegnazione veicolo a rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore assegnazione veicolo." });
  }
});

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// ✅ GET /api/routes - Lista tutte le rotte (con filtri e paginazione)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const {page,limit} = flow.paging(req.query, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.user.role?.toLowerCase() === 'driver') where.driverId = req.user.id;
    else if (req.query.driverId) where.driverId = flow.positive(req.query.driverId);
    if (req.query.vehicleId) where.vehicleId = flow.positive(req.query.vehicleId);

    // Search by name, origin, destination, or driver name
    if (req.query.search) {
      const s = String(req.query.search).trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { origin: { contains: s, mode: 'insensitive' } },
        { destination: { contains: s, mode: 'insensitive' } },
        { driver: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    // Sort
    const sortField = req.query.sortBy || 'departure_time';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
    const allowedSortFields = ['departure_time', 'name', 'status'];
    const orderBy = allowedSortFields.includes(sortField)
      ? { [sortField]: sortOrder }
      : { departure_time: 'desc' };

    const [total, routes] = await prisma.$transaction([
      prisma.route.count({ where }),
      prisma.route.findMany({
        where,
        include: {
          driver: { select: { id: true, name: true, surname: true } },
          vehicle: true,
          waybills: {
            include: {
              parcels: true
            }
          }
        },
        orderBy: [orderBy, { id: sortOrder }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ data: routes, total, page, limit });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore recupero rotte", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore recupero rotte" });
  }
});

// ✏️ PATCH /api/routes/:id - Modifica rotta (origine, destinazione, orari)
router.patch("/:id", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const { origin, destination, departure_time, arrival_time, status } = req.body;

    const updatedRoute = await flow.transaction(prisma, async tx => {
      const existing = await flow.loadRoute(tx, routeId, null);
      if (existing.status === 'completed')
        throw new flow.WorkflowError(409, 'Lo storico delle rotte completate è in sola lettura.');
      if ([origin,destination].some(v => v != null && typeof v !== 'string'))
        throw new flow.WorkflowError(400, 'Origine o destinazione non valida.');
      await flow.validateChange(tx, existing, status);
      if ([departure_time,arrival_time].some(v => v !== undefined && (typeof v !== 'string' || !v)))
        throw new flow.WorkflowError(400, 'Orario non valido.');
      const start = departure_time ? new Date(departure_time) : existing.departure_time;
      const end = arrival_time ? new Date(arrival_time) : existing.arrival_time;
      if ((departure_time || arrival_time) && !(start <= end))
        throw new flow.WorkflowError(400, 'Verifica orari di partenza e arrivo.');
      return tx.route.update({
        where: { id: routeId },
        data: {
          ...(origin && {origin}), ...(destination && {destination}),
          ...(departure_time && {departure_time:start}), ...(arrival_time && {arrival_time:end}),
          ...(status && {status})
        },
        include: {
          driver: {select: {id:true, name:true, surname:true, email:true}},
          vehicle: true, waybills: {include: {parcels:true}}
        }
      });
    });

    refreshDriver(updatedRoute.driverId);
    res.json(updatedRoute);
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore modifica rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore modifica rotta." });
  }
});

// 🗑️ DELETE /api/routes/:id - Elimina rotta (scollega pacchi)
router.delete("/:id", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);

    const affectedDriver = await flow.transaction(prisma, async tx => {
      const current = await flow.loadRoute(tx, routeId, ['planned','assigned','cancelled']);
      await flow.detach(tx, current);
      await tx.waybill.deleteMany({where:{routeId}});
      await tx.route.delete({where:{id:routeId}});
      return current.driverId;
    });
    refreshDriver(affectedDriver);

    res.json({ message: "Rotta eliminata con successo" });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore eliminazione rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore eliminazione rotta." });
  }
});

// 🔎 GET /api/routes/:id - Dettaglio di una singola rotta
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);

    const route = await prisma.route.findUnique({
      where: { id: routeId, ...(req.user.role?.toLowerCase() === 'driver' && {driverId:req.user.id}) },
      include: {
        driver: { select: { id: true, name: true, surname: true, email: true } },
        vehicle: true,
        waybills: {
          include: {
            parcels: true,
            user: { select: { id: true, name: true, surname: true } }
          }
        }
      }
    });

    if (!route) {
      return res.status(404).json({ error: "Rotta non trovata" });
    }

    res.json(route);
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore dettaglio rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore nel recupero della rotta" });
  }
});

// ─── POST /api/routes/:id/optimize-order ─────────────────────────────────────
// Ordina i pacchi della rotta con algoritmo nearest-neighbor (geocoding Nominatim)
// partendo dall'origin della rotta. Aggiorna routeOrder su ogni parcel.
router.post("/:id/optimize-order", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const route = await prisma.route.findUnique({
      where: { id: routeId },
      include: {
        waybills: { include: { parcels: true } },
      },
    });

    if (!route) return res.status(404).json({ error: "Rotta non trovata" });
    if (['completed', 'cancelled'].includes(route.status))
      return res.status(400).json({ error: "Impossibile ottimizzare una rotta completata o annullata" });

    // Raccolta di tutti i pacchi con indirizzo destinatario
    const parcels = route.waybills.flatMap(w => w.parcels).filter(p => p.recipientAddress && p.recipientCity);
    if (parcels.length < 2)
      return res.json({ success: true, optimized: 0, message: "Meno di 2 pacchi con indirizzo: nessuna ottimizzazione necessaria", routeOrder: [] });

    // ── Geocoding con Nominatim ──────────────────────────────────────────────
    const delay = ms => new Promise(r => setTimeout(r, ms));
    const cache = {};

    const geocode = async (address, city, province) => {
      const key = `${address},${city}`.toLowerCase();
      if (cache[key]) return cache[key];
      try {
        const q = encodeURIComponent(`${address}, ${city}, ${province || ''}, Italy`);
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1`,
          { headers: { 'User-Agent': 'Logsy-Server/1.0 (logistics@logsy.app)' } }
        );
        const d = await r.json();
        if (d && d[0]) {
          const coords = { lat: parseFloat(d[0].lat), lon: parseFloat(d[0].lon) };
          cache[key] = coords;
          return coords;
        }
      } catch { /* ignorato */ }
      return null;
    };

    // Geocodifica punto di partenza (origin della rotta)
    let startCoords = null;
    if (route.origin) {
      startCoords = await geocode(route.origin, route.origin, '');
      await delay(1100);
    }
    // Fallback: usa le coordinate del primo pacco come start
    if (!startCoords && parcels[0]) {
      startCoords = await geocode(parcels[0].recipientAddress, parcels[0].recipientCity, parcels[0].recipientProvince);
      await delay(1100);
    }

    // Geocodifica tutti i pacchi (con rate-limit 1 req/sec Nominatim ToS)
    const coordsMap = {}; // parcelId → {lat, lon}
    for (const p of parcels) {
      const c = await geocode(p.recipientAddress, p.recipientCity, p.recipientProvince);
      if (c) coordsMap[p.id] = c;
      await delay(1100);
    }

    // ── Nearest-Neighbor ────────────────────────────────────────────────────
    const haversine = (a, b) => {
      const R = 6371;
      const dLat = (b.lat - a.lat) * Math.PI / 180;
      const dLon = (b.lon - a.lon) * Math.PI / 180;
      const s = Math.sin(dLat / 2) ** 2 +
        Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
      return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
    };

    const withCoords = parcels.filter(p => coordsMap[p.id]);
    const withoutCoords = parcels.filter(p => !coordsMap[p.id]);

    const ordered = [];
    const remaining = [...withCoords];
    let current = startCoords || (withCoords[0] ? coordsMap[withCoords[0].id] : null);

    while (remaining.length > 0) {
      if (!current) { ordered.push(...remaining); break; }
      let bestIdx = 0;
      let bestDist = Infinity;
      remaining.forEach((p, i) => {
        const d = haversine(current, coordsMap[p.id]);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      });
      const next = remaining.splice(bestIdx, 1)[0];
      ordered.push(next);
      current = coordsMap[next.id];
    }

    // Pacchi senza coordinate vengono messi in fondo nell'ordine originale
    const finalOrder = [...ordered, ...withoutCoords];

    // ── Scrittura routeOrder in DB (transazione) ─────────────────────────────
    await prisma.$transaction(
      finalOrder.map((p, idx) =>
        prisma.parcel.update({ where: { id:p.id, waybillId:p.waybillId,
          waybill:{route:{id:routeId,status:{in:['planned','assigned','in_transit']}}} },
          data: { routeOrder: idx + 1 } })
      )
    );

    const who = `${req.user.name || ''} ${req.user.surname || ''}`.trim() || req.user.email;
    logger.info('Ordine consegne ottimizzato', { routeId, parcels: finalOrder.length, by: who });

    res.json({
      success: true,
      optimized: withCoords.length,
      skipped: withoutCoords.length,
      routeOrder: finalOrder.map((p, i) => ({ id: p.id, code: p.code, order: i + 1, geocoded: !!coordsMap[p.id] })),
    });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore ottimizzazione ordine rotta", { error: err.message, stack: err.stack, routeId:req.params.id });
    res.status(500).json({ error: "Errore durante l'ottimizzazione." });
  }
});

// 📦 POST /api/routes/:id/parcels - Aggiungi pacchi a una rotta esistente
router.post("/:id/parcels", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const ids = flow.idsOf(req.body.parcelIds);
    const affectedDriver = await flow.transaction(prisma, async tx => {
      const route = await flow.loadRoute(tx, routeId);
      await flow.attach(tx, route, ids, req.user.id);
      return route.driverId;
    });
    refreshDriver(affectedDriver);
    res.json({ success:true, assigned:ids.length });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore aggiunta pacchi a rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore aggiunta pacchi" });
  }
});

// 🗑️ DELETE /api/routes/:id/parcels/:parcelId - Rimuovi un pacco da una rotta
router.delete("/:id/parcels/:parcelId", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = flow.positive(req.params.id);
    const parcelId = flow.positive(req.params.parcelId);
    const affectedDriver = await flow.transaction(prisma, async tx => {
      const route = await flow.loadRoute(tx, routeId);
      await flow.detach(tx, route, parcelId);
      return route.driverId;
    });
    refreshDriver(affectedDriver);
    res.json({ success: true });
  } catch (err) {
    if (flow.respond(res, err)) return;
    logger.error("Errore rimozione pacco da rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore rimozione pacco" });
  }
});


module.exports = router;

