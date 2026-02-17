const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('../middleware/auth');
const { validateId, validateSearch } = require('../middleware/validation');

const router = express.Router();
const prisma = new PrismaClient();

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
      roleId: { in: [2, 3] } // DRIVER (2) e OPERATOR/DISPATCHER (3)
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
    console.error('❌ Error fetching employees:', error);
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
      include: {
        role: true,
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
    console.error('❌ Error fetching employee profile:', error);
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
      include: {
        role: true,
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
    console.error('❌ Error fetching employee:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PATCH /api/employees/:id/metrics
 * Aggiorna metriche KPI (admin only)
 */
router.patch('/:id/metrics', authenticateToken, validateId, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can update metrics' });
    }

    const { metrics } = req.body;

    const updated = await prisma.user.update({
      where: { id: parseInt(req.params.id) },
      data: { metrics }
    });

    res.json(updated);
  } catch (error) {
    console.error('❌ Error updating metrics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
