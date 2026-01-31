const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { authenticateToken } = require('../middleware/auth');

// 📁 Setup storage Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/employees/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({ storage });

// 📄 GET documenti di un dipendente
router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const docs = await prisma.employeeDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📄 GET /api/employee-docs/download/:filename - Scarica documento
router.get('/download/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(__dirname, '../uploads/employees', filename);

    // Sicurezza: evita directory traversal
    if (!filepath.startsWith(path.join(__dirname, '../uploads/employees'))) {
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

// 📄 POST /api/employee-docs - Upload documento
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { userId, type, description } = req.body;
    const fileUrl = `/api/employee-docs/download/${req.file.filename}`;

    const document = await prisma.employeeDocument.create({
      data: {
        name: req.file.originalname,
        type: type || req.file.originalname,
        description: description || '',
        fileUrl,
        userId: parseInt(userId),
      },
    });
    res.status(201).json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 🗑 DELETE documento
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const doc = await prisma.employeeDocument.findUnique({ where: { id } });
    
    if (!doc) {
      return res.status(404).json({ error: 'Documento non trovato' });
    }

    // Elimina file fisico se esiste
    const filename = doc.fileUrl.split('/').pop();
    const filepath = path.join(__dirname, '../uploads/employees', filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }

    await prisma.employeeDocument.delete({ where: { id } });
    res.json({ message: 'Documento eliminato' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;