const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/auth");
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');
const { emailDriverAssigned } = require('../services/emailService');

const prisma = require('../lib/prisma');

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

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Nome rotta obbligatorio" });
    }

    if (!Array.isArray(parcelIds) || parcelIds.length === 0) {
      return res.status(400).json({ error: "Seleziona almeno un pacco" });
    }

    const departure_time = new Date();
    const arrival_time = new Date(Date.now() + 8 * 60 * 60 * 1000); // +8 ore

    // Risolvi driver e veicolo se forniti
    let resolvedDriverId = null;
    let resolvedVehicleId = null;
    let initialStatus = "planned";

    if (driverId) {
      const driver = await prisma.user.findUnique({
        where: { id: parseInt(driverId) },
        include: { vehicles: true, role: true },
      });
      if (!driver) return res.status(404).json({ error: "Driver non trovato" });
      if (driver.role.name.toLowerCase() !== "driver")
        return res.status(400).json({ error: "Utente non è un driver" });
      resolvedDriverId = driver.id;
      resolvedVehicleId = driver.vehicles?.[0]?.id || null;
      initialStatus = "assigned";
    }

    // Step 1: Crea la rotta
    const newRoute = await prisma.route.create({
      data: {
        name: name.trim(),
        origin: origin?.trim() || null,
        destination: destination?.trim() || null,
        status: initialStatus,
        departure_time,
        arrival_time,
        ...(resolvedDriverId && { driverId: resolvedDriverId }),
        ...(resolvedVehicleId && { vehicleId: resolvedVehicleId }),
      },
    });

    // Step 2: Crea un waybill per questa rotta
    const waybill = await prisma.waybill.create({
      data: {
        code: `WBL-${newRoute.id}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        userId: req.user.id,
        routeId: newRoute.id,
      },
    });

    // Step 3: Associa i parcels al waybill
    await prisma.parcel.updateMany({
      where: { id: { in: parcelIds.map(id => parseInt(id)) } },
      data: { waybillId: waybill.id, status: "ASSIGNED" },
    });

    // Step 4: Notifica driver se assegnato
    if (resolvedDriverId) {
      const { sendNotification } = require('../services/notificationService');
      await sendNotification({
        userId: resolvedDriverId,
        title: `📦 Nuova rotta assegnata: ${name.trim()}`,
        message: `Ti è stata assegnata la rotta "${name.trim()}" con ${parcelIds.length} pacco${parcelIds.length !== 1 ? 'i' : ''}.`,
        type: 'info',
      });
      // L15: email al driver
      const driverForEmail = await prisma.user.findUnique({ where: { id: resolvedDriverId } });
      if (driverForEmail) emailDriverAssigned(driverForEmail, newRoute, parcelIds.length).catch(() => {});
    }

    // Step 5: Ritorna route con i dettagli
    const fullRoute = await prisma.route.findUnique({
      where: { id: newRoute.id },
      include: {
        driver: { select: { id: true, name: true, surname: true } },
        vehicle: true,
        waybills: { include: { parcels: true } },
      },
    });

    res.status(201).json(fullRoute);
  } catch (err) {
    logger.error("Errore creazione rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore creazione rotta: " + err.message });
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

    const ids = parcelIds.map(id => parseInt(id)).filter(n => !isNaN(n));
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
    logger.error("Errore ottimizzazione percorso L12", { error: err.message });
    res.status(500).json({ error: "Errore ottimizzazione: " + err.message });
  }
});

// 🚚 PATCH /api/routes/:id/assign - Assegna driver e veicolo a una rotta
router.patch("/:id/assign", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);
    const { driverId } = req.body;

    if (!driverId) {
      return res.status(400).json({ error: "driverId obbligatorio" });
    }

    // Verifica che il driver esista e abbia un veicolo
    const driver = await prisma.user.findUnique({
      where: { id: parseInt(driverId) },
      include: { vehicles: true, role: true }
    });

    if (!driver) {
      return res.status(404).json({ error: "Driver non trovato" });
    }

    if (driver.role.name.toLowerCase() !== "driver") {
      return res.status(400).json({ error: "Utente non è un driver" });
    }

    if (!driver.vehicles || driver.vehicles.length === 0) {
      return res.status(400).json({ error: "Driver non ha veicoli associati" });
    }

    const vehicle = driver.vehicles[0];

    // Aggiorna route: assegna driver e veicolo, cambia status a "assigned"
    const updatedRoute = await prisma.route.update({
      where: { id: routeId },
      data: {
        driverId: driver.id,
        vehicleId: vehicle.id,
        status: "assigned"
      },
      include: {
        driver: { select: { id: true, name: true, surname: true, email: true } },
        vehicle: true,
        waybills: { include: { parcels: true } }
      }
    });

    // L15: email al driver
    emailDriverAssigned(driver, updatedRoute, updatedRoute.waybills?.reduce((s, w) => s + w.parcels.length, 0) || 0).catch(() => {});

    res.json(updatedRoute);
  } catch (err) {
    logger.error("Errore assegnazione driver", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore assegnazione: " + err.message });
  }
});

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// ✅ GET /api/routes - Lista tutte le rotte (con filtri e paginazione)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || `${DEFAULT_PAGE_SIZE}`, 10), 1), MAX_PAGE_SIZE);

    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.driverId) where.driverId = parseInt(req.query.driverId);
    if (req.query.vehicleId) where.vehicleId = parseInt(req.query.vehicleId);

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
        orderBy: { departure_time: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({ data: routes, total, page, limit });
  } catch (err) {
    logger.error("Errore recupero rotte", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore recupero rotte" });
  }
});

// ✏️ PATCH /api/routes/:id - Modifica rotta (origine, destinazione, orari)
router.patch("/:id", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);
    const { origin, destination, departure_time, arrival_time, status } = req.body;

    const existing = await prisma.route.findUnique({ where: { id: routeId } });
    if (!existing) return res.status(404).json({ error: "Rotta non trovata" });

    const validStatuses = ['planned', 'assigned', 'in_transit', 'completed', 'cancelled'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ error: `Status non valido. Validi: ${validStatuses.join(', ')}` });
    }

    // Enforce valid status transitions
    const ROUTE_TRANSITIONS = {
      planned:    ['assigned', 'cancelled'],
      assigned:   ['in_transit', 'cancelled'],
      in_transit: ['completed', 'cancelled'],
      completed:  [], // terminal
      cancelled:  ['planned'], // can reopen to planned only
    };
    if (status && status !== existing.status) {
      const allowed = ROUTE_TRANSITIONS[existing.status] || [];
      if (!allowed.includes(status)) {
        return res.status(400).json({
          error: `Transizione non valida: ${existing.status} \u2192 ${status}. Transizioni ammesse: ${allowed.join(', ') || 'nessuna (stato terminale)'}`,
        });
      }
    }

    const updatedRoute = await prisma.route.update({
      where: { id: routeId },
      data: {
        ...(origin && { origin }),
        ...(destination && { destination }),
        ...(departure_time && { departure_time: new Date(departure_time) }),
        ...(arrival_time && { arrival_time: new Date(arrival_time) }),
        ...(status && { status }),
      },
      include: {
        driver: { select: { id: true, name: true, surname: true, email: true } },
        vehicle: true,
        waybills: { include: { parcels: true } }
      }
    });

    // Se lo stato diventa completed, segna i pacchi come DELIVERED
    if (status === 'completed') {
      const waybills = await prisma.waybill.findMany({ where: { routeId }, select: { id: true } });
      const waybillIds = waybills.map(w => w.id);
      if (waybillIds.length > 0) {
        await prisma.parcel.updateMany({
          where: { waybillId: { in: waybillIds }, status: { not: 'DELIVERED' } },
          data: { status: 'DELIVERED', deliveredAt: new Date() }
        });
      }
    }

    res.json(updatedRoute);
  } catch (err) {
    logger.error("Errore modifica rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore modifica rotta: " + err.message });
  }
});

// 🗑️ DELETE /api/routes/:id - Elimina rotta (scollega pacchi)
router.delete("/:id", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);

    const existing = await prisma.route.findUnique({
      where: { id: routeId },
      include: { waybills: { include: { parcels: true } } }
    });
    if (!existing) return res.status(404).json({ error: "Rotta non trovata" });

    // Scollega i pacchi (rimuovi waybillId, resetta status a PENDING)
    for (const waybill of existing.waybills) {
      if (waybill.parcels.length > 0) {
        await prisma.parcel.updateMany({
          where: { waybillId: waybill.id },
          data: { waybillId: null, status: 'PENDING' }
        });
      }
    }

    // Elimina waybills associati
    await prisma.waybill.deleteMany({ where: { routeId } });

    // Elimina la rotta
    await prisma.route.delete({ where: { id: routeId } });

    res.json({ message: "Rotta eliminata con successo" });
  } catch (err) {
    logger.error("Errore eliminazione rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore eliminazione rotta: " + err.message });
  }
});

// 🔎 GET /api/routes/:id - Dettaglio di una singola rotta
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);

    const route = await prisma.route.findUnique({
      where: { id: routeId },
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
    logger.error("Errore dettaglio rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore nel recupero della rotta" });
  }
});

// ─── POST /api/routes/:id/optimize-order ─────────────────────────────────────
// Ordina i pacchi della rotta con algoritmo nearest-neighbor (geocoding Nominatim)
// partendo dall'origin della rotta. Aggiorna routeOrder su ogni parcel.
router.post("/:id/optimize-order", authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  const routeId = parseInt(req.params.id);
  try {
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
        prisma.parcel.update({ where: { id: p.id }, data: { routeOrder: idx + 1 } })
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
    logger.error("Errore ottimizzazione ordine rotta", { error: err.message, stack: err.stack, routeId });
    res.status(500).json({ error: "Errore durante l'ottimizzazione: " + err.message });
  }
});


module.exports = router;

