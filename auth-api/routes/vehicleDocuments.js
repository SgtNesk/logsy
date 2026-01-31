const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');

const prisma = new PrismaClient();

// 📁 Setup storage Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

// 📄 GET documenti di un veicolo
router.get('/:vehicleId', authenticateToken, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.vehicleId);
    const docs = await prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📄 GET /api/vehicle-docs/download/:filename - Scarica documento
router.get('/download/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(__dirname, '../uploads', filename);

    // Sicurezza: evita directory traversal
    if (!filepath.startsWith(path.join(__dirname, '../uploads'))) {
      return res.status(403).json({ error: 'Accesso negato' });
    }

    // Controlla se file esiste
    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'File non trovato' });
    }

    res.download(filepath, filename);
  } catch (err) {
    console.error('❌ Errore download:', err);
    res.status(500).json({ error: 'Errore download' });
  }
});

// 📄 POST upload documento (multipart/form-data)
router.post('/:vehicleId', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.vehicleId);
    const { type, description } = req.body;
    const fileUrl = `/api/vehicle-docs/download/${req.file.filename}`;

    const newDoc = await prisma.vehicleDocument.create({
      data: {
        vehicleId,
        type,
        description,
        fileUrl
      }
    });
    res.status(201).json(newDoc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🗑 DELETE documento
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const doc = await prisma.vehicleDocument.findUnique({ where: { id } });
    
    if (!doc) {
      return res.status(404).json({ error: 'Documento non trovato' });
    }

    // Elimina file fisico se esiste
    const filename = doc.fileUrl.split('/').pop();
    const filepath = path.join(__dirname, '../uploads', filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }

    await prisma.vehicleDocument.delete({ where: { id } });
    res.json({ message: 'Documento eliminato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
