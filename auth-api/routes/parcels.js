// routes/parcels.js
const express = require("express");
const router = express.Router();
const { PrismaClient, ParcelStatus } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");
const { validateId } = require("../middleware/validation");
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

// Driver check middleware
function requireDriver(req, res, next) {
  if (req.user?.role?.toLowerCase() !== 'driver') {
    return res.status(403).json({ message: "Accesso riservato ai driver" });
  }
  next();
}

// 🔍 GET: tutti i pacchi
router.get("/", authenticateToken, async (req, res) => {
  try {
    const parcels = await prisma.parcel.findMany({
      orderBy: { createdAt: "desc" },
      include: { waybill: true }, 
    });

    const result = parcels.map((p) => ({
      ...p,
      assignedToRoute: !!p.waybillId, 
    }));

    res.json(result);
  } catch (err) {
    logger.error("Errore nel recupero pacchi", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore nel recupero pacchi" });
  }
});


// ➕ POST: aggiungi un pacco
router.post("/", authenticateToken, csrfProtection, async (req, res) => {
  try {
    const generateParcelCode = () => {
      const prefix = "PKG-";
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      const random = Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      return prefix + random;
    };

    const parcelData = {
      ...req.body,
      code: generateParcelCode(),
      weight: parseFloat(req.body.weight || "0"),
      quantity: parseInt(req.body.quantity || "1"),
      status: "PENDING"
    };
    

    logger.info("Dati ricevuti per la creazione del pacco", { parcelData });

    const newParcel = await prisma.parcel.create({ data: parcelData });

    res.status(201).json(newParcel);
  } catch (err) {
    logger.error("Errore creazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({
      error: "Errore durante la creazione del pacco",
      message: err.message,
      stack: err.stack
    });
  }
});

// ✏️ PUT: aggiorna un pacco (tutti i campi)
router.put("/:id", authenticateToken, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const updated = await prisma.parcel.update({
      where: { id },
      data: req.body,
    });
    res.json(updated);
  } catch (err) {
    logger.error("Errore aggiornamento pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore durante l'aggiornamento del pacco" });
  }
});

// 📌 PATCH /api/parcels/:id/status - Cambia solo lo status del pacco
router.patch("/:id/status", authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: "Status obbligatorio" });
    }

    // Valida che lo status sia uno dei valori enum
    const validStatuses = Object.values(ParcelStatus);
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ 
        error: `Status non valido. Valori consentiti: ${validStatuses.join(", ")}` 
      });
    }

    // Valida i cambi di stato per ruolo
    const parcel = await prisma.parcel.findUnique({ where: { id } });
    if (!parcel) {
      return res.status(404).json({ error: "Pacco non trovato" });
    }

    const userRole = req.user?.role?.toLowerCase();
    const currentStatus = parcel.status;

    // Regole di transizione per ruolo
    const statusTransitions = {
      admin: ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED", "FAILED", "RETURNED"],
      driver: {
        "ASSIGNED": ["PICKED_UP"],
        "PICKED_UP": ["IN_TRANSIT"],
        "IN_TRANSIT": ["DELIVERED", "FAILED"],
        "FAILED": ["RETURNED"],
        "DELIVERED": []  // Terminal state
      },
      dispatcher: ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT"]
    };

    // Verifica permesso di cambio stato
    if (userRole === "driver") {
      const allowedTransitions = statusTransitions.driver[currentStatus] || [];
      if (!allowedTransitions.includes(status)) {
        return res.status(403).json({ 
          error: `Non puoi passare da ${currentStatus} a ${status}. Transizioni consentite: ${allowedTransitions.join(", ")}` 
        });
      }
    } else if (userRole === "dispatcher") {
      const allowedStatuses = statusTransitions.dispatcher;
      if (!allowedStatuses.includes(status)) {
        return res.status(403).json({ 
          error: `Dispatcher può impostare solo: ${allowedStatuses.join(", ")}` 
        });
      }
    } else if (userRole !== "admin") {
      return res.status(403).json({ error: "Non autorizzato a cambiare lo status" });
    }

    // Aggiorna lo status
    const updatedParcel = await prisma.parcel.update({
      where: { id },
      data: { status }
    });

    res.json(updatedParcel);
  } catch (err) {
    logger.error("Errore cambio status pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore durante il cambio dello status" });
  }
});

// 🗑️ DELETE: elimina pacco
router.delete("/:id", authenticateToken, csrfProtection, validateId, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const parcel = await prisma.parcel.findUnique({ where: { id } });
    if (!parcel) {
      return res.status(404).json({ error: "Pacco non trovato" });
    }

    await prisma.$transaction(async (tx) => {
      if (parcel.waybillId) {
        await tx.parcel.update({
          where: { id },
          data: {
            waybillId: null,
            status: "PENDING"
          }
        });
      }

      await tx.parcel.delete({ where: { id } });
    });

    res.json({ message: "Pacco eliminato" });
  } catch (err) {
    logger.error("Errore eliminazione pacco", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore durante l'eliminazione" });
  }
});

module.exports = router;
