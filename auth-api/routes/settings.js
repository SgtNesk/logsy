const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { csrfProtection } = require('../middleware/csrf');

// GET /api/settings — restituisce tutte le impostazioni
router.get('/', authenticateToken, async (req, res) => {
  try {
    const settings = await prisma.setting.findMany();
    const result = {};
    for (const s of settings) {
      result[s.key] = s.value;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Errore caricamento impostazioni' });
  }
});

// PUT /api/settings — salva impostazioni (solo Admin)
router.put('/', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const entries = req.body;
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
      return res.status(400).json({ error: 'Body deve essere un oggetto { key: value }' });
    }

    const ops = Object.entries(entries).map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    );

    await prisma.$transaction(ops);
    res.json({ message: 'Impostazioni salvate' });
  } catch (err) {
    res.status(500).json({ error: 'Errore salvataggio impostazioni' });
  }
});

module.exports = router;
