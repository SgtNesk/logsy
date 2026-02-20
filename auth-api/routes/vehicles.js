const express = require('express');
const router = express.Router();
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { validateId, validatePlate, validateSearch, validateVehicle } = require('../middleware/validation');
const { logger, auditLog } = require('../middleware/logger');
const { csrfProtection } = require('../middleware/csrf');
const prisma = require('../lib/prisma');

const MAX_PAGE_SIZE = 200;
const DEFAULT_PAGE_SIZE = 100;

// 🚗 GET /api/vehicles - Lista veicoli con filtri e paginazione
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, search, sortBy = 'plate', sortOrder = 'asc', vehicleType, fuelType } = req.query;
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || `${DEFAULT_PAGE_SIZE}`, 10), 1), MAX_PAGE_SIZE);

    // Build filter
    const where = {};
    if (status) where.status = status;
    if (vehicleType) where.vehicleType = vehicleType;
    if (fuelType) where.fuelType = fuelType;
    if (search) {
      where.OR = [
        { plate: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Build orderBy
    const orderBy = {};
    if (sortBy === 'km') {
      orderBy.total_km = sortOrder.toLowerCase();
    } else if (sortBy === 'year') {
      orderBy.year = sortOrder.toLowerCase();
    } else {
      orderBy.plate = sortOrder.toLowerCase();
    }

    const [total, vehicles] = await prisma.$transaction([
      prisma.vehicle.count({ where }),
      prisma.vehicle.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          assigned_user: {
            select: { id: true, name: true, surname: true }
          },
          documents: true
        }
      }),
    ]);

    res.json({ data: vehicles, total, page, limit });
  } catch (err) {
    logger.error('Errore lista veicoli', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore nel recupero veicoli' });
  }
});

// 🚗 GET /api/vehicles/:id - Dettaglio veicolo completo
router.get('/:id', authenticateToken, validateId, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: {
        assigned_user: {
          select: { id: true, name: true, surname: true, email: true, role: { select: { name: true } } }
        },
        documents: { orderBy: { createdAt: 'desc' } },
        refuels: { orderBy: { date: 'desc' }, take: 10 },
        maintenances: { orderBy: { date: 'desc' }, take: 10 },
        fines: { orderBy: { date: 'desc' }, take: 10 },
        routes: { take: 5 }
      }
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    // Check access: only admin or assigned user can view
    if (req.user.role.toLowerCase() !== 'admin' && req.user.id !== vehicle.assignedUserId) {
      logger.warn('Unauthorized vehicle access attempt', { userId: req.user.id, vehicleId });
      return res.status(403).json({ error: 'Accesso negato' });
    }

    // Add mock metrics if empty
    if (!vehicle.kmMetrics || vehicle.kmMetrics.length === 0) {
      vehicle.kmMetrics = [
        { data: '2025-01-20', km: 450 },
        { data: '2025-01-21', km: 320 },
        { data: '2025-01-22', km: 580 },
        { data: '2025-01-23', km: 410 },
        { data: '2025-01-24', km: 520 },
        { data: '2025-01-25', km: 390 },
        { data: '2025-01-26', km: 610 }
      ];
    }

    if (!vehicle.benzinaMetrics || vehicle.benzinaMetrics.length === 0) {
      vehicle.benzinaMetrics = [
        { data: '2025-01-20', litri: 50, costo: 75 },
        { data: '2025-01-21', litri: 40, costo: 60 },
        { data: '2025-01-22', litri: 60, costo: 90 },
        { data: '2025-01-23', litri: 45, costo: 67.50 },
        { data: '2025-01-24', litri: 55, costo: 82.50 },
        { data: '2025-01-25', litri: 38, costo: 57 },
        { data: '2025-01-26', litri: 65, costo: 97.50 }
      ];
    }

    res.json(vehicle);
  } catch (err) {
    logger.error("Vehicle detail error:", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno del server' });
  }
});

// 🚗 GET /api/vehicles/by-plate/:plate - Dettaglio veicolo via targa
router.get('/by-plate/:plate', authenticateToken, validatePlate, async (req, res) => {
  try {
    const { plate } = req.params;

    const vehicle = await prisma.vehicle.findUnique({
      where: { plate },
      include: {
        assigned_user: {
          select: {
            id: true,
            name: true,
            surname: true,
            email: true,
          }
        },
        documents: { orderBy: { createdAt: 'desc' } },
        refuels: { orderBy: { date: 'desc' }, take: 10 },
        maintenances: { orderBy: { date: 'desc' }, take: 10 },
        fines: { orderBy: { date: 'desc' }, take: 10 },
        routes: { take: 5 }
      }
    });

    if (!vehicle) {
      return res.status(404).json({ error: "Veicolo non trovato" });
    }

    // Access control: admin or assigned user only
    if (req.user.role.toLowerCase() !== 'admin' && req.user.id !== vehicle.assignedUserId) {
      logger.warn('Unauthorized vehicle plate access attempt', { userId: req.user.id, plate });
      return res.status(403).json({ error: 'Accesso negato' });
    }

    res.json(vehicle);
  } catch (err) {
    logger.error("Vehicle plate lookup error:", { error: err.message, stack: err.stack });
    res.status(500).json({ error: "Errore interno del server" });
  }
});

// 🚗 POST /api/vehicles - Crea nuovo veicolo
router.post('/', authenticateToken, requireAdmin, csrfProtection, validateVehicle, async (req, res) => {
  try {
    const {
      plate, model, year, status = 'attivo', total_km = 0,
      // Nuovi campi
      vehicleType, brand, vin, fuelType, engineDisplacement, horsePower,
      maxPayload, cargoVolume, numAxles, color,
      purchaseDate, purchasePrice, leasingCompany, leasingExpiry,
      insuranceCompany, insurancePolicy, insuranceExpiry, insuranceType,
      lastRevisionDate, nextRevisionDate, taxPaidUntil,
      gpsDeviceId, qrCode, notes
    } = req.body;

    // Check if vehicle already exists
    const existing = await prisma.vehicle.findUnique({ where: { plate } });
    if (existing) {
      return res.status(400).json({ error: 'Veicolo già esistente' });
    }

    const newVehicle = await prisma.vehicle.create({
      data: {
        plate: plate.toUpperCase(),
        model,
        year: parseInt(year),
        status,
        total_km: parseInt(total_km),
        // Nuovi campi
        ...(vehicleType && { vehicleType }),
        ...(brand && { brand }),
        ...(vin && { vin }),
        ...(fuelType && { fuelType }),
        ...(engineDisplacement && { engineDisplacement: parseInt(engineDisplacement) }),
        ...(horsePower && { horsePower: parseInt(horsePower) }),
        ...(maxPayload && { maxPayload: parseFloat(maxPayload) }),
        ...(cargoVolume && { cargoVolume: parseFloat(cargoVolume) }),
        ...(numAxles && { numAxles: parseInt(numAxles) }),
        ...(color && { color }),
        ...(purchaseDate && { purchaseDate: new Date(purchaseDate) }),
        ...(purchasePrice && { purchasePrice: parseFloat(purchasePrice) }),
        ...(leasingCompany && { leasingCompany }),
        ...(leasingExpiry && { leasingExpiry: new Date(leasingExpiry) }),
        ...(insuranceCompany && { insuranceCompany }),
        ...(insurancePolicy && { insurancePolicy }),
        ...(insuranceExpiry && { insuranceExpiry: new Date(insuranceExpiry) }),
        ...(insuranceType && { insuranceType }),
        ...(lastRevisionDate && { lastRevisionDate: new Date(lastRevisionDate) }),
        ...(nextRevisionDate && { nextRevisionDate: new Date(nextRevisionDate) }),
        ...(taxPaidUntil && { taxPaidUntil: new Date(taxPaidUntil) }),
        ...(gpsDeviceId && { gpsDeviceId }),
        ...(qrCode && { qrCode }),
        ...(notes && { notes }),
      },
      include: {
        assigned_user: {
          select: { id: true, name: true, surname: true }
        }
      }
    });

    auditLog('VEHICLE_CREATED', req.user.id, { plate, model, year });
    res.status(201).json(newVehicle);
  } catch (err) {
    logger.error("Vehicle creation error:", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore nella creazione del veicolo' });
  }
});

// 📄 GET /api/vehicles/:id/docs - Lista documenti
router.get('/:id/docs', authenticateToken, validateId, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);
    const docs = await prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(docs);
  } catch (err) {
    logger.error("Vehicle documents list error:", { error: err.message });
    res.status(500).json({ error: 'Errore durante il recupero documenti' });
  }
});

// 📄 POST /api/vehicles/:id/docs - Aggiungi documento
router.post('/:id/docs', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);
    const { type, description, fileUrl } = req.body;

    const newDoc = await prisma.vehicleDocument.create({
      data: {
        vehicleId,
        type,
        description,
        fileUrl,
      },
    });
    res.status(201).json(newDoc);
  } catch (err) {
    res.status(500).json({ error: 'Errore durante creazione documento' });
  }
});

// 📄 DELETE /api/vehicles/docs/:docId - Elimina documento
router.delete('/docs/:docId', authenticateToken, requireAdmin, csrfProtection, async (req, res) => {
  try {
    const docId = parseInt(req.params.docId);
    await prisma.vehicleDocument.delete({ where: { id: docId } });
    res.json({ message: 'Documento eliminato' });
  } catch (err) {
    res.status(500).json({ error: 'Errore durante eliminazione documento' });
  }
});

// 📊 PATCH /api/vehicles/:id - Aggiorna veicolo
router.patch('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);
    const {
      plate, model, year, status, total_km,
      vehicleType, brand, vin, fuelType, engineDisplacement, horsePower,
      maxPayload, cargoVolume, numAxles, color,
      purchaseDate, purchasePrice, leasingCompany, leasingExpiry,
      insuranceCompany, insurancePolicy, insuranceExpiry, insuranceType,
      lastRevisionDate, nextRevisionDate, taxPaidUntil,
      gpsDeviceId, qrCode, notes
    } = req.body;

    // Se cambia targa, verifica unicità
    if (plate) {
      const existing = await prisma.vehicle.findUnique({ where: { plate: plate.toUpperCase() } });
      if (existing && existing.id !== vehicleId) {
        return res.status(400).json({ error: 'Targa già in uso' });
      }
    }

    const updated = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        ...(plate && { plate: plate.toUpperCase() }),
        ...(model && { model }),
        ...(year && { year: parseInt(year) }),
        ...(status && { status }),
        ...(total_km !== undefined && { total_km: parseInt(total_km) }),
        // Nuovi campi
        ...(vehicleType && { vehicleType }),
        ...(brand !== undefined && { brand: brand || null }),
        ...(vin !== undefined && { vin: vin || null }),
        ...(fuelType && { fuelType }),
        ...(engineDisplacement !== undefined && { engineDisplacement: engineDisplacement ? parseInt(engineDisplacement) : null }),
        ...(horsePower !== undefined && { horsePower: horsePower ? parseInt(horsePower) : null }),
        ...(maxPayload !== undefined && { maxPayload: maxPayload ? parseFloat(maxPayload) : null }),
        ...(cargoVolume !== undefined && { cargoVolume: cargoVolume ? parseFloat(cargoVolume) : null }),
        ...(numAxles !== undefined && { numAxles: numAxles ? parseInt(numAxles) : null }),
        ...(color !== undefined && { color: color || null }),
        ...(purchaseDate !== undefined && { purchaseDate: purchaseDate ? new Date(purchaseDate) : null }),
        ...(purchasePrice !== undefined && { purchasePrice: purchasePrice ? parseFloat(purchasePrice) : null }),
        ...(leasingCompany !== undefined && { leasingCompany: leasingCompany || null }),
        ...(leasingExpiry !== undefined && { leasingExpiry: leasingExpiry ? new Date(leasingExpiry) : null }),
        ...(insuranceCompany !== undefined && { insuranceCompany: insuranceCompany || null }),
        ...(insurancePolicy !== undefined && { insurancePolicy: insurancePolicy || null }),
        ...(insuranceExpiry !== undefined && { insuranceExpiry: insuranceExpiry ? new Date(insuranceExpiry) : null }),
        ...(insuranceType !== undefined && { insuranceType: insuranceType || null }),
        ...(lastRevisionDate !== undefined && { lastRevisionDate: lastRevisionDate ? new Date(lastRevisionDate) : null }),
        ...(nextRevisionDate !== undefined && { nextRevisionDate: nextRevisionDate ? new Date(nextRevisionDate) : null }),
        ...(taxPaidUntil !== undefined && { taxPaidUntil: taxPaidUntil ? new Date(taxPaidUntil) : null }),
        ...(gpsDeviceId !== undefined && { gpsDeviceId: gpsDeviceId || null }),
        ...(qrCode !== undefined && { qrCode: qrCode || null }),
        ...(notes !== undefined && { notes: notes || null }),
      },
      include: {
        assigned_user: { select: { id: true, name: true, surname: true } }
      }
    });

    auditLog('VEHICLE_UPDATED', req.user.id, { vehicleId });
    res.json(updated);
  } catch (err) {
    logger.error("Vehicle update error:", { error: err.message });
    res.status(500).json({ error: 'Errore aggiornamento veicolo' });
  }
});

// 🗑️ DELETE /api/vehicles/:id - Elimina veicolo
router.delete('/:id', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);

    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle) {
      return res.status(404).json({ error: 'Veicolo non trovato' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.route.updateMany({
        where: { vehicleId },
        data: { vehicleId: null }
      });

      await tx.vehicleDocument.deleteMany({ where: { vehicleId } });
      await tx.refuel.deleteMany({ where: { vehicleId } });
      await tx.maintenance.deleteMany({ where: { vehicleId } });
      await tx.fine.deleteMany({ where: { vehicleId } });

      await tx.vehicle.delete({ where: { id: vehicleId } });
    });

    auditLog('VEHICLE_DELETED', req.user.id, { vehicleId });
    res.json({ message: 'Veicolo eliminato' });
  } catch (err) {
    logger.error("Vehicle deletion error:", { error: err.message });
    res.status(500).json({ error: 'Errore eliminazione veicolo' });
  }
});

// 📊 PATCH /api/vehicles/:id/metrics - Aggiorna metriche
router.patch('/:id/metrics', authenticateToken, requireAdmin, csrfProtection, validateId, async (req, res) => {
  try {
    const vehicleId = parseInt(req.params.id);
    const { kmMetrics, benzinaMetrics } = req.body;

    const updated = await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        kmMetrics: kmMetrics || undefined,
        benzinaMetrics: benzinaMetrics || undefined
      }
    });

    auditLog('VEHICLE_METRICS_UPDATE', req.user.id, { vehicleId });
    res.json(updated);
  } catch (err) {
    logger.error("Vehicle metrics update error:", { error: err.message });
    res.status(500).json({ error: 'Errore aggiornamento metriche' });
  }
});

module.exports = router;
  
