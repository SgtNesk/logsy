const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { validateId, validateSearch } = require('../middleware/validation');
const { csrfProtection } = require('../middleware/csrf');
const { logger } = require('../middleware/logger');

const router = express.Router();
const prisma = require('../lib/prisma');

// 🔐 Middleware protezione: admin o self
const protectEmployee = async (req, res, next) => {
  const user = req.user;
  const targetId = parseInt(req.params.id);

  // Admin vede tutto
  if (user.role?.toLowerCase() === 'admin') {
    return next();
  }

  // Driver vede solo se/stesso
  if (user.id === targetId) {
    return next();
  }

  return res.status(403).json({ error: 'Access denied' });
};

/**
 * GET /api/employees
 * Lista dipendenti (solo DRIVER/OPERATOR, admin vede tutto)
 * Query params: search (nome/email), role (DRIVER), status (attivo/inattivo)
 */
router.get('/', authenticateToken, validateSearch, async (req, res) => {
  try {
    // Solo admin vede lista completa, driver vede redirect a /employees/me
    if (req.user.role?.toLowerCase() === 'driver') {
      return res.status(403).json({ error: 'Use /api/employees/me for your profile' });
    }

    const { search, role, status } = req.query;

    // Build where clause
    const where = {
      roleId: { in: [2, 3] }, // DRIVER (2) e OPERATOR/DISPATCHER (3)
      is_deleted: false        // Never show soft-deleted employees
    };

    if (role && role !== 'all') {
      const roleId = role === 'DRIVER' ? 2 : 3;
      where.roleId = roleId;
    }

    if (status && status !== 'all') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { surname: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }

    const employees = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        phone: true,
        status: true,
        roleId: true,
        role: { select: { name: true } },
        metrics: true,
        vehicles: {
          select: {
            id: true,
            plate: true,
            model: true,
            year: true
          }
        },
        routesAsDriver: {
          take: 3,
          select: {
            id: true,
            origin: true,
            destination: true,
            departure_time: true,
            status: true
          }
        }
      },
      orderBy: { name: 'asc' }
    });

    res.json(employees);
  } catch (error) {
    logger.error('Error fetching employees', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/employees/me
 * Profilo personale driver/dispatcher
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const employee = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        phone: true,
        status: true,
        roleId: true,
        metrics: true,
        role: { select: { id: true, name: true } },
        vehicles: {
          select: {
            id: true,
            plate: true,
            model: true,
            year: true,
            total_km: true,
            status: true
          }
        },
        employeeDocuments: {
          orderBy: { uploadDate: 'desc' }
        },
        routesAsDriver: {
          take: 10,
          include: {
            vehicle: { select: { plate: true, model: true } }
          },
          orderBy: { departure_time: 'desc' }
        }
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(employee);
  } catch (error) {
    logger.error('Error fetching employee profile', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/employees/:id
 * Dettaglio dipendente (admin o self)
 */
router.get('/:id', authenticateToken, validateId, protectEmployee, async (req, res) => {
  try {
    const employee = await prisma.user.findUnique({
      where: { id: parseInt(req.params.id) },
      select: {
        id: true,
        name: true,
        surname: true,
        email: true,
        phone: true,
        status: true,
        roleId: true,
        metrics: true,
        is_deleted: true,
        role: { select: { id: true, name: true } },
        vehicles: {
          select: {
            id: true,
            plate: true,
            model: true,
            year: true,
            total_km: true,
            status: true
          }
        },
        employeeDocuments: {
          orderBy: { uploadDate: 'desc' }
        },
        routesAsDriver: {
          include: {
            vehicle: { select: { plate: true, model: true } },
            waybills: {
              include: { parcels: { select: { id: true } } }
            }
          },
          orderBy: { departure_time: 'desc' },
          take: 20
        }
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(employee);
  } catch (error) {
    logger.error('Error fetching employee', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PATCH /api/employees/:id/metrics
 * Aggiorna metriche KPI (admin only)
 */
router.patch('/:id/metrics', authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can update metrics' });
    }

    const { metrics } = req.body;

    const updated = await prisma.user.update({
      where: { id: parseInt(req.params.id) },
      data: { metrics },
      select: { id: true, name: true, surname: true, email: true, metrics: true }
    });

    res.json(updated);
  } catch (error) {
    logger.error('Error updating metrics', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/employees
 * Crea nuovo dipendente (admin only)
 */
router.post('/', authenticateToken, csrfProtection, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can create employees' });
    }

    const { name, surname, email, password, phone, roleId, status } = req.body;

    // Validazione
    if (!name || !surname || !email || !password || !roleId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Verifica email univoca
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }

    // Hash password
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 10);

    const employee = await prisma.user.create({
      data: {
        name,
        surname,
        email,
        password: hashedPassword,
        phone: phone || null,
        roleId: parseInt(roleId),
        status: status || 'attivo'
      },
      include: {
        role: true
      }
    });

    logger.info('Employee created', { employeeId: employee.id, email, createdBy: req.user.id });
    res.status(201).json({ id: employee.id, name: employee.name, surname: employee.surname, email: employee.email, role: employee.role });
  } catch (error) {
    logger.error('Error creating employee', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PATCH /api/employees/:id
 * Aggiorna dipendente (admin or self per alcuni campi)
 */
router.patch('/:id', authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);
    const isAdmin = req.user.role?.toLowerCase() === 'admin';
    const isSelf = req.user.id === targetId;

    // Solo admin o self
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { name, surname, phone, email, status, roleId } = req.body;

    const updateData = {};

    // Campi modificabili da tutti
    if (name) updateData.name = name;
    if (surname) updateData.surname = surname;
    if (phone !== undefined) updateData.phone = phone;

    // Campi solo admin
    if (isAdmin) {
      if (email) {
        // Verifica univocità email
        const existing = await prisma.user.findFirst({
          where: { email, id: { not: targetId } }
        });
        if (existing) {
          return res.status(409).json({ error: 'Email already in use' });
        }
        updateData.email = email;
      }
      if (status) updateData.status = status;
      if (roleId) updateData.roleId = parseInt(roleId);
    }

    const employee = await prisma.user.update({
      where: { id: targetId },
      data: updateData,
      select: {
        id: true, name: true, surname: true, email: true,
        phone: true, status: true, roleId: true,
        role: { select: { id: true, name: true } }
      }
    });

    logger.info('Employee updated', { employeeId: targetId, updatedBy: req.user.id });
    res.json(employee);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Employee not found' });
    }
    logger.error('Error updating employee', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * DELETE /api/employees/:id
 * Elimina dipendente (soft delete, admin only)
 */
router.delete('/:id', authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can delete employees' });
    }

    const targetId = parseInt(req.params.id);

    // Non permettere auto-eliminazione
    if (req.user.id === targetId) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }

    // Soft delete
    await prisma.user.update({
      where: { id: targetId },
      data: { 
        is_deleted: true,
        status: 'inattivo'
      }
    });

    logger.info('Employee deleted (soft)', { employeeId: targetId, deletedBy: req.user.id });
    res.json({ message: 'Employee deactivated successfully' });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Employee not found' });
    }
    logger.error('Error deleting employee', { error: error.message, stack: error.stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
