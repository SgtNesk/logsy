const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

const router = express.Router();
const prisma = new PrismaClient();

// Setup upload directory
const uploadDir = path.join(__dirname, '../uploads/employee-docs');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uuidName = uuidv4();
    cb(null, `${uuidName}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, JPG, PNG allowed'));
    }
  }
});

/**
 * POST /api/employee-docs
 * Upload documento per dipendente (auth required, admin o self)
 */
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const userId = parseInt(req.body.userId);
    const { name, description } = req.body;

    // Protezione: admin o self
    if (req.user.id !== userId && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Verifica che l'utente esista
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'User not found' });
    }

    // Salva record nel DB (salva il nome originale per download friendly)
    const doc = await prisma.employeeDocument.create({
      data: {
        userId,
        name: name || req.file.originalname,
        description: description || '',
        type: path.extname(req.file.originalname).slice(1),
        fileUrl: `/api/employee-docs/download/${req.file.filename}`
      }
    });

    res.json({ message: 'Document uploaded', doc });
  } catch (error) {
    console.error('❌ Error uploading document:', error);
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

/**
 * GET /api/employee-docs/download/:filename
 * Scarica documento con controllo sicurezza
 */
router.get('/download/:filename', authenticateToken, async (req, res) => {
  try {
    const filename = req.params.filename;

    // Verifica nel DB che il file esista
    const doc = await prisma.employeeDocument.findFirst({
      where: {
        fileUrl: { contains: filename }
      },
      include: { user: true }
    });

    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Protezione: admin o owner
    if (req.user.id !== doc.userId && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Costruisci path sicuro
    const filePath = path.join(uploadDir, filename);
    const resolvedPath = path.resolve(filePath);

    // Prevent directory traversal
    if (!resolvedPath.startsWith(path.resolve(uploadDir))) {
      return res.status(403).json({ error: 'Invalid file path' });
    }

    // Verifica che il file esista
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    res.download(resolvedPath, doc.name);
  } catch (error) {
    console.error('❌ Error downloading document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * DELETE /api/employee-docs/:id
 * Elimina documento (admin o self)
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const docId = parseInt(req.params.id);

    const doc = await prisma.employeeDocument.findUnique({
      where: { id: docId }
    });

    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Protezione: admin o owner
    if (req.user.id !== doc.userId && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Elimina file da disco
    const filePath = path.join(uploadDir, path.basename(doc.fileUrl));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Elimina da DB
    await prisma.employeeDocument.delete({
      where: { id: docId }
    });

    res.json({ message: 'Document deleted' });
  } catch (error) {
    console.error('❌ Error deleting document:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
