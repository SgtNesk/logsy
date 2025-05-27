// routes/parcels.js
const express = require("express");
const router = express.Router();
const { PrismaClient } = require("@prisma/client");
const { authenticateToken } = require("../middleware/auth");

const prisma = new PrismaClient();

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
    console.error("❌ Errore nel recupero pacchi:", err);
    res.status(500).json({ error: "Errore nel recupero pacchi" });
  }
});


// ➕ POST: aggiungi un pacco
router.post("/", authenticateToken, async (req, res) => {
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
      status: "Ground"
    };
    

    console.log("🛠️ Dati ricevuti per la creazione del pacco:", parcelData);

    const newParcel = await prisma.parcel.create({ data: parcelData });

    res.status(201).json(newParcel);
  } catch (err) {
    console.error("❌ Errore creazione pacco:", err.message, err.stack);
    res.status(500).json({
      error: "Errore durante la creazione del pacco",
      message: err.message,
      stack: err.stack
    });
  }
});

// ✏️ PUT: aggiorna un pacco
router.put("/:id", authenticateToken, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const updated = await prisma.parcel.update({
      where: { id },
      data: req.body,
    });
    res.json(updated);
  } catch (err) {
    console.error("❌ Errore aggiornamento pacco:", err);
    res.status(500).json({ error: "Errore durante l'aggiornamento del pacco" });
  }
});

// 🗑️ DELETE: elimina pacco
router.delete("/:id", authenticateToken, async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    await prisma.parcel.delete({ where: { id } });
    res.json({ message: "Pacco eliminato" });
  } catch (err) {
    console.error("❌ Errore eliminazione pacco:", err);
    res.status(500).json({ error: "Errore durante l'eliminazione" });
  }
});

module.exports = router;
