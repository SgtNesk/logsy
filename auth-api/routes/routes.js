const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = new PrismaClient();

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
    const { parcelIds, origin, destination } = req.body;

    if (!origin || !destination) {
      return res.status(400).json({ error: "Origine e destinazione obbligatorie" });
    }

    if (!Array.isArray(parcelIds) || parcelIds.length === 0) {
      return res.status(400).json({ error: "Seleziona almeno un pacco" });
    }

    const departure_time = new Date();
    const arrival_time = new Date(Date.now() + 2 * 60 * 60 * 1000); // +2 ore

    // Step 1: Crea la rotta
    const newRoute = await prisma.route.create({
      data: {
        origin,
        destination,
        status: "planned",
        departure_time,
        arrival_time,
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
      data: {
        waybillId: waybill.id,
        status: "ASSIGNED"
      },
    });

    // Step 4: Ritorna route con i dettagli
    const fullRoute = await prisma.route.findUnique({
      where: { id: newRoute.id },
      include: {
        waybills: {
          include: {
            parcels: true
          }
        }
      }
    });

    res.status(201).json(fullRoute);
  } catch (err) {
    logger.error("Errore creazione rotta", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore creazione rotta: " + err.message });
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

    res.json(updatedRoute);
  } catch (err) {
    logger.error("Errore assegnazione driver", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore assegnazione: " + err.message });
  }
});

// ✅ GET /api/routes - Lista tutte le rotte (con filtri)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      include: {
        driver: { select: { id: true, name: true, surname: true } },
        vehicle: true,
        waybills: {
          include: {
            parcels: true
          }
        }
      },
      orderBy: { departure_time: "desc" }
    });

    res.json(routes);
  } catch (err) {
    logger.error("Errore recupero rotte", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore recupero rotte" });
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

module.exports = router;
