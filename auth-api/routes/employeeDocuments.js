const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { authenticateToken } = require('../middleware/auth');
const { uploadEmployeeDoc, handleMulterError, validateFileContent } = require('../middleware/fileUpload');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

// Sanitize filename components
const slugify = (value = '') =>
  value
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') || 'documento';

// 📄 GET documenti di un dipendente
router.get('/:userId', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const docs = await prisma.employeeDocument.findMany({
      where: { userId },
      orderBy: { uploadDate: 'desc' }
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
    logger.error('Errore download', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore download' });
  }
});

// 📄 POST /api/employee-docs - Upload documento
router.post(
  '/',
  authenticateToken,
  csrfProtection,
  uploadEmployeeDoc.single('file'),
  handleMulterError,
  async (req, res) => {
  try {
    const { userId, type, description, expiresAt, name } = req.body;
    const fileUrl = `/api/employee-docs/download/${req.file.filename}`;

    try {
      await validateFileContent(req.file.path);
    } catch (error) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ error: error.message });
    }

    const document = await prisma.employeeDocument.create({
      data: {
        name: name || req.file.originalname,
        type: type || req.file.originalname,
        description: description || '',
        fileUrl,
        userId: parseInt(userId),
        ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
      },
    });
    res.status(201).json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ✏️ PATCH rinomina documento (aggiorna nome e file fisico)
router.patch('/:id/rename', authenticateToken, csrfProtection, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { newName, expiresAt: newExpiresAt } = req.body;

    if (!newName || !newName.trim()) {
      return res.status(400).json({ error: 'Nuovo nome richiesto' });
    }

    const doc = await prisma.employeeDocument.findUnique({ where: { id } });
    if (!doc) {
      return res.status(404).json({ error: 'Documento non trovato' });
    }

    const oldFilename = doc.fileUrl.split('/').pop();
    const uploadsDir = path.join(__dirname, '../uploads/employees');
    const oldPath = path.join(uploadsDir, oldFilename);
    const ext = path.extname(oldFilename);
    const safeBase = slugify(newName);
    const newFilename = `${Date.now()}-${safeBase}${ext}`;
    const newPath = path.join(uploadsDir, newFilename);

    if (fs.existsSync(oldPath)) {
      fs.renameSync(oldPath, newPath);
    }

    const updated = await prisma.employeeDocument.update({
      where: { id },
      data: {
        name: newName.trim(),
        type: ext ? ext.replace('.', '').toUpperCase() : doc.type,
        fileUrl: `/api/employee-docs/download/${newFilename}`,
        ...(newExpiresAt !== undefined ? { expiresAt: newExpiresAt ? new Date(newExpiresAt) : null } : {}),
      },
    });

    res.json(updated);
  } catch (err) {
    logger.error('Errore rinomina documento dipendente', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// 🗑 DELETE documento
router.delete('/:id', authenticateToken, csrfProtection, async (req, res) => {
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