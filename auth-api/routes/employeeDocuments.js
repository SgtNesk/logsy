const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { authenticateToken } = require('../middleware/auth');

const upload = multer({ dest: 'uploads/employees/' });

// POST /api/employee-docs - Upload documento
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { userId } = req.body; // o employeeId, adatta al tuo schema
    const document = await prisma.employeeDocument.create({
      data: {
        name: req.file.originalname,
        url: `/uploads/employees/${req.file.filename}`,
        userId: parseInt(userId),
      },
    });
    res.json(document);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/employee-docs/:filename - Download documento
router.get('/:filename', authenticateToken, (req, res) => {
  const filePath = path.join(__dirname, '../../uploads/employees/', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

module.exports = router;