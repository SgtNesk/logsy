const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const prisma = require('../lib/prisma');
const { authenticateToken } = require('../middleware/auth');
const { uploadEmployeeDoc, handleMulterError, validateFileContent, checkUploadQuota, recordUpload } = require('../middleware/fileUpload');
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

// Admin or document owner check
const requireAdminOrOwner = async (req, res, next) => {
  const userRole = req.user?.role?.toLowerCase();
  if (userRole === 'admin') return next();
  // For routes with :userId param
  if (req.params.userId && parseInt(req.params.userId) === req.user.id) return next();
  // For routes with :id (document id) — check document ownership
  if (req.params.id) {
    const doc = await prisma.employeeDocument.findUnique({ where: { id: parseInt(req.params.id) } });
    if (doc && doc.userId === req.user.id) return next();
  }
  return res.status(403).json({ error: 'Accesso negato' });
};

// 📄 GET documenti di un dipendente (admin o self)
router.get('/:userId', authenticateToken, requireAdminOrOwner, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const docs = await prisma.employeeDocument.findMany({
      where: { userId },
      orderBy: { uploadDate: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    logger.error('Errore recupero documenti dipendente', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// 📄 GET /api/employee-docs/download/:filename - Scarica documento
router.get('/download/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(__dirname, '../uploads/employees', filename);

    // Sicurezza: evita directory traversal (trailing separator check)
    const uploadsBase = path.join(__dirname, '../uploads/employees') + path.sep;
    if (!filepath.startsWith(uploadsBase)) {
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
  checkUploadQuota,
  uploadEmployeeDoc.single('file'),
  handleMulterError,
  async (req, res) => {
  try {
    const { userId, type, description, expiresAt, name } = req.body;

    // Only admin can upload for other users, self can upload for self
    const targetUserId = parseInt(userId);
    if (req.user.role?.toLowerCase() !== 'admin' && targetUserId !== req.user.id) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(403).json({ error: 'Puoi caricare documenti solo per il tuo profilo' });
    }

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
    recordUpload(req.user.id, req.file.size);
    res.status(201).json(document);
  } catch (error) {
    logger.error('Errore upload documento dipendente', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ✏️ PATCH rinomina documento (admin o proprietario)
router.patch('/:id/rename', authenticateToken, csrfProtection, requireAdminOrOwner, async (req, res) => {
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

    // Atomic rename — no TOCTOU race between check and rename
    try {
      fs.renameSync(oldPath, newPath);
    } catch (renameErr) {
      if (renameErr.code !== 'ENOENT') throw renameErr;
      // File already moved/deleted — continue with DB update using new filename
      logger.warn('File not found during rename, updating DB only', { oldPath });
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
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// 🗑 DELETE documento (admin o proprietario)
router.delete('/:id', authenticateToken, csrfProtection, requireAdminOrOwner, async (req, res) => {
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
    logger.error('Errore eliminazione documento dipendente', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

module.exports = router;