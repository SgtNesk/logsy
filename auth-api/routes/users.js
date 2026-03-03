const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const { authenticateToken, requireAdmin, requireAdminOrDispatcher } = require("../middleware/auth");
const { validateId, validateSearch, validateRegister } = require("../middleware/validation");
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const prisma = require('../lib/prisma');


// 🚚 GET /api/users/drivers - Lista solo i driver
router.get("/drivers", authenticateToken, requireAdminOrDispatcher, async (req, res) => {
  try {
    const drivers = await prisma.user.findMany({
      where: { 
        is_deleted: false,
        role: {
          name: { equals: "driver", mode: "insensitive" }
        }
      },
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        vehicles: {
          select: {
            id: true,
            plate: true,
            model: true,
            assignedUserId: true,
          }
        }
      }
    });
    res.json(drivers);
  } catch (err) {
    logger.error("Errore recupero driver", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// GET tutti gli utenti
router.get("/", authenticateToken, requireAdmin, validateSearch, async (req, res) => {
  try {
    const { search, role, status } = req.query;
    
    const where = { is_deleted: false };
    
    // Filtro per ricerca nome/cognome/email
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { surname: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }
    
    // Filtro per ruolo
    if (role) {
      where.role = { name: { equals: role, mode: 'insensitive' } };
    }
    
    // Filtro per status
    if (status) {
      where.status = status;
    }
    
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        phone: true,
        status: true,
        roleId: true,
        role: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });
    res.json(users);
  } catch (err) {
    logger.error("Errore recupero utenti", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// POST - crea nuovo utente
router.post("/", authenticateToken, requireAdmin, csrfProtection, validateRegister, async (req, res) => {
  const { name, surname, email, password, roleId } = req.body; // <-- CAMBIATO QUI
  try {
    const hashed = await bcrypt.hash(password, 12);
    const newUser = await prisma.user.create({
      data: {
        name,
        surname,
        email,
        password: hashed,
        roleId // <-- CORRETTO
      }
    });
    res.status(201).json({ user_id: newUser.id });
  } catch (err) {
    if (err.code === "P2002") {
      res.status(400).json({ error: "Email già registrata." });
    } else {
      logger.error("Errore creazione utente", { error: err.message, stack: err.stack });
      res.status(500).json({ error: 'Errore interno al server' });
    }
  }
});

// PUT - modifica utente
router.put("/:id", authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  const { name, surname, email, roleId } = req.body; // <-- CAMBIATO QUI
  const { id } = req.params;
  try {
    await prisma.user.update({
      where: { id: parseInt(id) },
      data: { name, surname, email, roleId } // <-- CORRETTO
    });
    res.json({ message: "Utente aggiornato" });
  } catch (err) {
    logger.error("Errore aggiornamento utente", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// DELETE - soft delete
router.delete("/:id", authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.user.update({
      where: { id: parseInt(id) },
      data: { is_deleted: true }
    });
    res.json({ message: "Utente eliminato (soft)" });
  } catch (err) {
    logger.error("Errore eliminazione utente", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

module.exports = router;
