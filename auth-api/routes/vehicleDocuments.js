const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');

const prisma = new PrismaClient();

// 📁 Setup storage Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/'); // cartella locale montata
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

// 📄 GET documenti di un veicolo
router.get('/:vehicleId', authenticateToken, async (req, res) => {
  const vehicleId = parseInt(req.params.vehicleId);
  try {
    const docs = await prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📄 POST upload documento (multipart/form-data)
router.post('/:vehicleId', authenticateToken, upload.single('file'), async (req, res) => {
  const vehicleId = parseInt(req.params.vehicleId);
  const { type, description } = req.body;
  const fileUrl = `/uploads/${req.file.filename}`;

  try {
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
  const id = parseInt(req.params.id);
  try {
    await prisma.vehicleDocument.delete({ where: { id } });
    res.json({ message: 'Documento eliminato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
