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
    });
    res.json(parcels);
  } catch (err) {
    console.error("❌ Errore nel recupero pacchi:", err);
    res.status(500).json({ error: "Errore nel recupero pacchi" });
  }
});

// ➕ POST: aggiungi un pacco
router.post("/", authenticateToken, async (req, res) => {
  try {
    // Funzione per generare automaticamente un codice pacco leggibile e unico, max 16 caratteri.
    const generateParcelCode = () => {
      const prefix = "PKG-"; // prefisso per rendere il codice immediatamente riconoscibile
      const length = 8;      // genera 8 caratteri casuali (in totale 4+8=12 caratteri, rientrano nei 16)
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let result = '';
      for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return prefix + result;
    };

    // Prepara i dati, sovrascrivendo qualsiasi eventuale 'code' inviato dal client.
    const parcelData = {
      ...req.body,
      code: generateParcelCode()
    };

    const newParcel = await prisma.parcel.create({
      data: parcelData,
    });
    res.status(201).json(newParcel);
  } catch (err) {
    console.error("❌ Errore creazione pacco:", err.message, err.stack);
    res.status(500).json({ error: "Errore durante la creazione del pacco", details: err.message });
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
