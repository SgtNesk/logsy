const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const { authenticateToken } = require("../middleware/auth");

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: "Accesso riservato agli admin" });
  }
  next();
}


// GET tutti gli utenti
router.get("/", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { is_deleted: false },
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        roleId: true // <-- CORRETTO
      }
    });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST - crea nuovo utente
router.post("/", authenticateToken, requireAdmin, async (req, res) => {
  const { name, surname, email, password, roleId } = req.body; // <-- CAMBIATO QUI
  try {
    const hashed = await bcrypt.hash(password, 10);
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
      res.status(500).json({ error: err.message });
    }
  }
});

// PUT - modifica utente
router.put("/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { name, surname, email, roleId } = req.body; // <-- CAMBIATO QUI
  const { id } = req.params;
  try {
    await prisma.user.update({
      where: { id: parseInt(id) },
      data: { name, surname, email, roleId } // <-- CORRETTO
    });
    res.json({ message: "Utente aggiornato" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE - soft delete
router.delete("/:id", authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.user.update({
      where: { id: parseInt(id) },
      data: { is_deleted: true }
    });
    res.json({ message: "Utente eliminato (soft)" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
