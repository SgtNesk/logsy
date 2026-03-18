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

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    const [employees, total] = await Promise.all([
      prisma.user.findMany({
      where,
      skip,
      take: limit,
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
        // Nuovi campi
        fiscalCode: true,
        birthDate: true,
        hireDate: true,
        badgeNumber: true,
        department: true,
        position: true,
        licenseType: true,
        licenseExpiry: true,
        vehicles: {
          select: {
            id: true,
            plate: true,
            model: true,
            year: true
          }
        },
        contracts: {
          where: { active: true },
          select: { id: true, contractType: true, endDate: true, level: true },
          take: 1,
          orderBy: { createdAt: 'desc' }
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
    }),
    prisma.user.count({ where }),
  ]);

  res.json({ data: employees, total, page, limit, pages: Math.ceil(total / limit) });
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
        // Nuovi campi
        fiscalCode: true,
        birthDate: true,
        birthPlace: true,
        nationality: true,
        address: true,
        city: true,
        province: true,
        zip: true,
        emergencyContact: true,
        emergencyPhone: true,
        hireDate: true,
        badgeNumber: true,
        department: true,
        position: true,
        workSchedule: true,
        licenseType: true,
        licenseNumber: true,
        licenseExpiry: true,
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
        contracts: {
          where: { active: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, contractType: true, startDate: true, endDate: true, level: true }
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
        // Nuovi campi anagrafici
        fiscalCode: true,
        birthDate: true,
        birthPlace: true,
        nationality: true,
        address: true,
        city: true,
        province: true,
        zip: true,
        emergencyContact: true,
        emergencyPhone: true,
        // Dati lavorativi
        hireDate: true,
        endDate: true,
        badgeNumber: true,
        department: true,
        position: true,
        workSchedule: true,
        // Patente
        licenseType: true,
        licenseNumber: true,
        licenseExpiry: true,
        // Note
        notes: true,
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
        contracts: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, contractType: true, startDate: true, endDate: true,
            ccnl: true, level: true, grossSalary: true, netSalary: true,
            hoursPerWeek: true, active: true, notes: true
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

    const { name, surname, email, password, phone, roleId, status,
      // Nuovi campi anagrafici e lavorativi
      fiscalCode, birthDate, birthPlace, nationality, address, city, province, zip,
      emergencyContact, emergencyPhone, hireDate, endDate, badgeNumber,
      department, position, workSchedule, licenseType, licenseNumber, licenseExpiry, notes
    } = req.body;

    // Validazione
    if (!name || !surname || !email || !password || !roleId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Verifica email univoca
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }

    // Verifica codice fiscale univoco
    if (fiscalCode) {
      const existingCF = await prisma.user.findUnique({ where: { fiscalCode } });
      if (existingCF) {
        return res.status(409).json({ error: 'Codice fiscale already in use' });
      }
    }

    // Hash password
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 12);

    const employee = await prisma.user.create({
      data: {
        name,
        surname,
        email,
        password: hashedPassword,
        phone: phone || null,
        roleId: parseInt(roleId),
        status: status || 'attivo',
        // Nuovi campi
        ...(fiscalCode && { fiscalCode }),
        ...(birthDate && { birthDate: new Date(birthDate) }),
        ...(birthPlace && { birthPlace }),
        ...(nationality && { nationality }),
        ...(address && { address }),
        ...(city && { city }),
        ...(province && { province }),
        ...(zip && { zip }),
        ...(emergencyContact && { emergencyContact }),
        ...(emergencyPhone && { emergencyPhone }),
        ...(hireDate && { hireDate: new Date(hireDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(badgeNumber && { badgeNumber }),
        ...(department && { department }),
        ...(position && { position }),
        ...(workSchedule && { workSchedule }),
        ...(licenseType && { licenseType }),
        ...(licenseNumber && { licenseNumber }),
        ...(licenseExpiry && { licenseExpiry: new Date(licenseExpiry) }),
        ...(notes && { notes }),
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

    const {
      name, surname, phone, email, status, roleId,
      // Nuovi campi
      fiscalCode, birthDate, birthPlace, nationality, address, city, province, zip,
      emergencyContact, emergencyPhone, hireDate, endDate, badgeNumber,
      department, position, workSchedule, licenseType, licenseNumber, licenseExpiry, notes
    } = req.body;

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

      // Nuovi campi (solo admin)
      if (fiscalCode !== undefined) updateData.fiscalCode = fiscalCode || null;
      if (birthDate !== undefined) updateData.birthDate = birthDate ? new Date(birthDate) : null;
      if (birthPlace !== undefined) updateData.birthPlace = birthPlace || null;
      if (nationality !== undefined) updateData.nationality = nationality || null;
      if (address !== undefined) updateData.address = address || null;
      if (city !== undefined) updateData.city = city || null;
      if (province !== undefined) updateData.province = province || null;
      if (zip !== undefined) updateData.zip = zip || null;
      if (emergencyContact !== undefined) updateData.emergencyContact = emergencyContact || null;
      if (emergencyPhone !== undefined) updateData.emergencyPhone = emergencyPhone || null;
      if (hireDate !== undefined) updateData.hireDate = hireDate ? new Date(hireDate) : null;
      if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
      if (badgeNumber !== undefined) updateData.badgeNumber = badgeNumber || null;
      if (department !== undefined) updateData.department = department || null;
      if (position !== undefined) updateData.position = position || null;
      if (workSchedule !== undefined) updateData.workSchedule = workSchedule || null;
      if (licenseType !== undefined) updateData.licenseType = licenseType || null;
      if (licenseNumber !== undefined) updateData.licenseNumber = licenseNumber || null;
      if (licenseExpiry !== undefined) updateData.licenseExpiry = licenseExpiry ? new Date(licenseExpiry) : null;
      if (notes !== undefined) updateData.notes = notes || null;
    }

    const employee = await prisma.user.update({
      where: { id: targetId },
      data: updateData,
      select: {
        id: true, name: true, surname: true, email: true,
        phone: true, status: true, roleId: true,
        fiscalCode: true, birthDate: true, hireDate: true,
        badgeNumber: true, department: true, position: true,
        licenseType: true, licenseExpiry: true, notes: true,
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

// ═══════════════════════════════════════════
//  EMPLOYEE CONTRACTS — CRUD
// ═══════════════════════════════════════════

/**
 * GET /api/employees/:id/contracts
 * Lista contratti di un dipendente (admin o self)
 */
router.get('/:id/contracts', authenticateToken, validateId, protectEmployee, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const contracts = await prisma.employeeContract.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(contracts);
  } catch (error) {
    logger.error('Error fetching contracts', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/employees/:id/contracts
 * Crea nuovo contratto (admin only)
 */
router.post('/:id/contracts', authenticateToken, csrfProtection, validateId, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can create contracts' });
    }

    const userId = parseInt(req.params.id);
    const {
      contractType = 'INDETERMINATO', startDate, endDate,
      ccnl, level, grossSalary, netSalary, hoursPerWeek,
      trialEndDate, notes, fileUrl
    } = req.body;

    if (!startDate) {
      return res.status(400).json({ error: 'startDate is required' });
    }

    // Disattiva contratti precedenti
    await prisma.employeeContract.updateMany({
      where: { userId, active: true },
      data: { active: false },
    });

    const contract = await prisma.employeeContract.create({
      data: {
        userId,
        contractType,
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : null,
        ccnl: ccnl || null,
        level: level || null,
        grossSalary: grossSalary ? parseFloat(grossSalary) : null,
        netSalary: netSalary ? parseFloat(netSalary) : null,
        hoursPerWeek: hoursPerWeek ? parseFloat(hoursPerWeek) : 40,
        trialEndDate: trialEndDate ? new Date(trialEndDate) : null,
        notes: notes || null,
        fileUrl: fileUrl || null,
        active: true,
      },
    });

    logger.info('Contract created', { contractId: contract.id, userId, createdBy: req.user.id });
    res.status(201).json(contract);
  } catch (error) {
    logger.error('Error creating contract', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PATCH /api/employees/contracts/:contractId
 * Aggiorna contratto (admin only)
 */
router.patch('/contracts/:contractId', authenticateToken, csrfProtection, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can update contracts' });
    }

    const contractId = parseInt(req.params.contractId);
    const {
      contractType, startDate, endDate, ccnl, level,
      grossSalary, netSalary, hoursPerWeek, trialEndDate, notes, fileUrl, active
    } = req.body;

    const updateData = {};
    if (contractType !== undefined) updateData.contractType = contractType;
    if (startDate !== undefined) updateData.startDate = new Date(startDate);
    if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
    if (ccnl !== undefined) updateData.ccnl = ccnl || null;
    if (level !== undefined) updateData.level = level || null;
    if (grossSalary !== undefined) updateData.grossSalary = grossSalary ? parseFloat(grossSalary) : null;
    if (netSalary !== undefined) updateData.netSalary = netSalary ? parseFloat(netSalary) : null;
    if (hoursPerWeek !== undefined) updateData.hoursPerWeek = hoursPerWeek ? parseFloat(hoursPerWeek) : null;
    if (trialEndDate !== undefined) updateData.trialEndDate = trialEndDate ? new Date(trialEndDate) : null;
    if (notes !== undefined) updateData.notes = notes || null;
    if (fileUrl !== undefined) updateData.fileUrl = fileUrl || null;
    if (active !== undefined) updateData.active = active;

    const contract = await prisma.employeeContract.update({
      where: { id: contractId },
      data: updateData,
    });

    logger.info('Contract updated', { contractId, updatedBy: req.user.id });
    res.json(contract);
  } catch (error) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Contract not found' });
    logger.error('Error updating contract', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * DELETE /api/employees/contracts/:contractId
 * Elimina contratto (admin only)
 */
router.delete('/contracts/:contractId', authenticateToken, csrfProtection, async (req, res) => {
  try {
    if (req.user.role?.toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Only admin can delete contracts' });
    }

    const contractId = parseInt(req.params.contractId);
    await prisma.employeeContract.delete({ where: { id: contractId } });

    logger.info('Contract deleted', { contractId, deletedBy: req.user.id });
    res.json({ success: true });
  } catch (error) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Contract not found' });
    logger.error('Error deleting contract', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
