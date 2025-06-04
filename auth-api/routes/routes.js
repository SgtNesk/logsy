const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");

const prisma = new PrismaClient();

// 📦 Crea una nuova rotta con pacchi selezionati
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { parcelIds, origin, destination } = req.body;

    if (!origin || !destination) {
      return res.status(400).json({ error: "Origine e destinazione obbligatorie" });
    }

    const departure_time = new Date();
    const arrival_time = new Date(Date.now() + 2 * 60 * 60 * 1000); // +2 ore

    const newRoute = await prisma.route.create({
      data: {
        origin,
        destination,
        vehicleId: null,
        driverId: null,
        status: "planned", // AGGIUNTO
        departure_time,
        arrival_time,
        waybills: {
          create: parcelIds.map((parcelId) => ({
            code: `WBL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
            userId: req.user.id,
            parcels: {
              connect: [{ id: parcelId }]
            }
          }))
        }
      },
      include: {
        waybills: true
      }
    });

    res.status(201).json(newRoute);
  } catch (err) {
    console.error("❌ Errore creazione rotta:", err);
    res.status(500).json({ error: "Errore creazione rotta" });
  }
});

// 🚚 Assegna una rotta a un driver (e veicolo associato)
router.put("/:id/assign", authenticateToken, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);
    const { driverId } = req.body;

    const driver = await prisma.user.findUnique({
      where: { id: driverId },
      include: { vehicles: true, role: true }
    });

    if (!driver || driver.role.name !== "driver") {
      return res.status(400).json({ error: "Driver non valido" });
    }

    if (!driver.vehicles || driver.vehicles.length === 0) {
      return res.status(400).json({ error: "Driver senza veicoli associati" });
    }

    const vehicle = driver.vehicles[0];

    const updatedRoute = await prisma.route.update({
      where: { id: routeId },
      data: {
        vehicleId: vehicle.id,
        driverId: driver.id,
        status: "ongoing"
      }
    });

    res.json({ message: "Driver assegnato", route: updatedRoute });
  } catch (err) {
    console.error("❌ Errore assegnazione rotta:", err);
    res.status(500).json({ error: "Errore durante l'assegnazione" });
  }
});

// ✅ Completa una rotta
router.put("/:id/complete", authenticateToken, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);

    const completedRoute = await prisma.route.update({
      where: { id: routeId },
      data: {
        status: "completed",
        arrival_time: new Date()
      }
    });

    res.json({ message: "Rotta completata", route: completedRoute });
  } catch (err) {
    console.error("❌ Errore completamento rotta:", err);
    res.status(500).json({ error: "Errore completamento rotta" });
  }
});

// 📋 Lista tutte le rotte
router.get("/", authenticateToken, async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      include: {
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
    console.error("❌ Errore recupero rotte:", err);
    res.status(500).json({ error: "Errore recupero rotte" });
  }
});

// 🔎 Dettaglio di una singola rotta
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const routeId = parseInt(req.params.id);

    const route = await prisma.route.findUnique({
      where: { id: routeId },
      include: {
        vehicle: true,
        waybills: {
          include: {
            parcels: true,
            user: true
          }
        }
      }
    });

    if (!route) {
      return res.status(404).json({ error: "Rotta non trovata" });
    }

    res.json(route);
  } catch (err) {
    console.error("❌ Errore dettaglio rotta:", err);
    res.status(500).json({ error: "Errore nel recupero della rotta" });
  }
});

module.exports = router;
