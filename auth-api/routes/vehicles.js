const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();


// ✅ Ottieni documenti di un veicolo
router.get('/:id/docs', authenticateToken, async (req, res) => {
  const vehicleId = parseInt(req.params.id);
  try {
    const docs = await prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: 'Errore durante il recupero documenti' });
  }
});

// ✅ Aggiungi documento a veicolo
router.post('/:id/docs', authenticateToken, async (req, res) => {
  const vehicleId = parseInt(req.params.id);
  const { type, description, fileUrl } = req.body;

  try {
    const newDoc = await prisma.vehicleDocument.create({
      data: {
        vehicleId,
        type,
        description,
        fileUrl,
      },
    });
    res.status(201).json(newDoc);
  } catch (err) {
    res.status(500).json({ error: 'Errore durante creazione documento' });
  }
});

// ✅ Elimina documento
router.delete('/docs/:docId', authenticateToken, async (req, res) => {
  const docId = parseInt(req.params.docId);
  try {
    await prisma.vehicleDocument.delete({ where: { id: docId } });
    res.json({ message: 'Documento eliminato' });
  } catch (err) {
    res.status(500).json({ error: 'Errore durante eliminazione documento' });
  }
});

module.exports = router;

// ✅ Dettaglio veicolo completo
router.get('/:id', authenticateToken, async (req, res) => {
    const id = parseInt(req.params.id);
  
    try {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id },
        include: {
          assigned_user: {
            select: { id: true, name: true, surname: true, email: true }
          },
          documents: true,
          refuels: true,
          maintenances: true,
          fines: true
        }
      });
  
      if (!vehicle) {
        return res.status(404).json({ error: 'Veicolo non trovato' });
      }
  
      res.json(vehicle);
    } catch (err) {
      console.error('Errore nel recupero del veicolo:', err);
      res.status(500).json({ error: 'Errore interno del server' });
    }
  });
  // ✅ Dettaglio veicolo via targa
  router.get('/by-plate/:plate', authenticateToken, async (req, res) => {
    const { plate } = req.params;
  
    try {
      const vehicle = await prisma.vehicle.findUnique({
        where: { plate },
        include: {
          assigned_user: true,
          documents: true,
          refuels: true,
          maintenances: true,
          fines: true,
          routes: true
        }
      });
  
      if (!vehicle) {
        return res.status(404).json({ error: "Veicolo non trovato" });
      }
  
      res.json(vehicle);
    } catch (err) {
      console.error("❌ Errore nel recupero del veicolo:", err.message);
      res.status(500).json({ error: "Errore interno del server" });
    }
  });
  
