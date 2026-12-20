require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { authenticateToken } = require('./middleware/auth');
const { requestLogger, logger } = require('./middleware/logger');
const { initRedis } = require('./middleware/cache');
const rateLimiters = require('./middleware/rateLimiters');
const cookieParser = require('cookie-parser');
const {ParcelStatus} = require('@prisma/client');
const routeWorkflow = require('./services/routeWorkflow');

// Import rotte
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const vehicleRoutes = require('./routes/vehicles');
const vehicleDocRoutes = require('./routes/vehicleDocuments');
const employeeRoutes = require('./routes/employees');
const employeeDocRoutes = require('./routes/employeeDocuments');
const parcelsRoute = require('./routes/parcels');
const routeRoutes = require('./routes/routes');
const dashboardRoutes = require('./routes/dashboard');
const refuelsRoutes = require('./routes/refuels');
const maintenanceRoutes = require('./routes/maintenance');
const finesRoutes = require('./routes/fines');
const archiveRoutes = require('./routes/archive');
const notificationsRoutes = require('./routes/notifications');
const reportsRoutes = require('./routes/reports');
const auditRoutes = require('./routes/audit');
const docExpiryRoutes = require('./routes/docExpiry');
const shipmentsRoutes = require('./routes/shipments');
const webhooksRoutes = require('./routes/webhooks');
const trackingRoutes = require('./routes/tracking');
const settingsRoutes = require('./routes/settings');

// ── Scheduler services ──
const { startRuleEngine } = require('./services/notificationRuleEngine');
const { startReportScheduler } = require('./services/reportScheduler');
const { startAuditBackupScheduler } = require('./services/auditBackupScheduler');
const { startArchiveScheduler } = require('./services/archiveScheduler');

const app = express();
const httpServer = createServer(app);
const prisma = require('./lib/prisma');
const PORT = process.env.PORT || 3000;

const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.DRIVER_MOBILE_URL,
  // CORS_ORIGINS: comma-separated extra origins (e.g. IP fallback)
  ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map(s => s.trim()) : []),
].filter(Boolean);

if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push(
    'http://localhost:8080',
    'http://localhost:3001',
    'http://localhost:5173',
    'http://localhost:5174'
  );
}

logger.info('[CORS] Allowed origins:', allowedOrigins);

const corsOptions = {
  origin: function(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn(`[CORS] Blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
};

const io = new Server(httpServer, { cors: corsOptions });

// Esposta io globalmente per access da rotte
global.io = io;

// Expose logger on app for routes
app.set('logger', logger);

// CORS — deve stare prima di helmet e rate limiter
app.use(cors(corsOptions));

// Risponde subito ai preflight OPTIONS senza passare per altri middleware
app.options('*', cors(corsOptions));

// Behind reverse proxy/load balancer support (correct IP for rate limiting)
app.set('trust proxy', 1);

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true
}));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(apiLimiter);

// Cookie parser — must come before routes that read req.cookies
app.use(cookieParser());

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use(requestLogger);

// Authentication is performed inside each router. Do not cache private
// responses before the caller and their permissions have been established.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

// Mount routes
app.use('/api/auth', rateLimiters.api, authRoutes);
app.use('/api/users', rateLimiters.api, userRoutes);
app.use('/api/vehicles', rateLimiters.api, vehicleRoutes);
app.use('/api/vehicle-docs', rateLimiters.fileUpload, vehicleDocRoutes);
app.use('/api/employees', rateLimiters.api, employeeRoutes);
app.use('/api/employee-docs', rateLimiters.fileUpload, employeeDocRoutes);
app.use('/api/parcels', rateLimiters.api, parcelsRoute);
app.use('/api/routes', rateLimiters.api, routeRoutes);
app.use('/api/dashboard', rateLimiters.api, dashboardRoutes);
app.use('/api/refuels', rateLimiters.api, refuelsRoutes);
app.use('/api/maintenance', rateLimiters.api, maintenanceRoutes);
app.use('/api/fines', rateLimiters.api, finesRoutes);
app.use('/api/archive', rateLimiters.api, archiveRoutes);
app.use('/api/notifications', rateLimiters.api, notificationsRoutes);
app.use('/api/reports', rateLimiters.api, reportsRoutes);
app.use('/api/audit', rateLimiters.api, auditRoutes);
app.use('/api/doc-expiry', rateLimiters.api, docExpiryRoutes);
app.use('/api/shipments', rateLimiters.api, shipmentsRoutes);
app.use('/api/webhooks', rateLimiters.api, webhooksRoutes);
app.use('/api/settings', rateLimiters.api, settingsRoutes);
app.use('/tracking', rateLimiters.tracking, trackingRoutes); // pubblico, con rate limit anti-enumerazione

// Static files — require authentication (downloads go through /api/*-docs/download routes)
app.use('/uploads', authenticateToken, express.static('uploads'));

// /api/me
app.get('/api/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        surname: true,
        roleId: true,
        role: { select: { name: true } }
      }
    });
    if (!user) return res.status(404).json({ message: 'Utente non trovato' });
    res.json(user);
  } catch (err) {
    logger.error("Errore in /api/me", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// /api/my-deliveries - Get parcels for current driver
// Parcels reach drivers through: Parcel → Waybill → Route → driver
app.get('/api/my-deliveries', authenticateToken, async (req, res) => {
  try {
    const {page,limit} = routeWorkflow.paging(req.query, 50, 100);
    const skip = (page - 1) * limit;

    // Filter by status if requested (e.g. active=true shows only non-delivered)
    const { status, active } = req.query;
    const where = {
      waybill: { route: { driverId:req.user.id, status:{not:'cancelled'} } }
    };
    if (status) {
      if (!Object.values(ParcelStatus).includes(status))
        return res.status(400).json({error:'Stato pacco non valido'});
      where.status = status;
    } else if (active === 'true') {
      where.status = { notIn: ['DELIVERED', 'ARCHIVED', 'RETURNED'] };
    }

    const [parcels, total] = await prisma.$transaction([
      prisma.parcel.findMany({
        where,
        include: {
          waybill: {
            include: {
              route: {
                include: {
                  vehicle: { select: { plate: true, model: true } }
                }
              }
            }
          }
        },
        orderBy: [{ status: 'asc' }, { routeOrder: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.parcel.count({ where }),
    ]);

    res.json({
      success: true,
      count: parcels.length,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      parcels: parcels.map(p => ({
        id: p.id,
        code: p.code,
        description: p.description,
        recipientName: p.recipientName,
        recipientPhone: p.recipientPhone,
        recipientAddress: p.recipientAddress,
        recipientCity: p.recipientCity,
        weight: p.weight,
        status: p.status,
        createdAt: p.createdAt,
        deliveredAt: p.deliveredAt,
        trackingNotes: p.trackingNotes,
        routeOrder: p.routeOrder,
        vehicle: p.waybill?.route?.vehicle?.plate || null,
        route: p.waybill?.route ? `${p.waybill.route.origin} → ${p.waybill.route.destination}` : null
      }))
    });
  } catch (err) {
    if (routeWorkflow.respond(res,err)) return;
    logger.error("Errore in /api/my-deliveries", { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// Health check — verifica DB + Redis + Email
app.get('/health', async (req, res) => {
  const checks = { api: 'ok', db: 'ok', redis: 'ok', email: 'not configured' };
  let status = 200;

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    checks.db = 'error';
    status = 503;
  }

  try {
    const { getRedisClient } = require('./middleware/cache');
    const client = getRedisClient();
    if (client) {
      await client.ping();
    } else {
      checks.redis = 'not configured';
    }
  } catch {
    checks.redis = 'error';
    status = 503;
  }

  try {
    const { isSmtpConfigured } = require('./services/emailService');
    checks.email = isSmtpConfigured() ? 'configured' : 'not configured';
  } catch {}

  checks.status = status === 200 ? 'healthy' : 'degraded';
  res.status(status).json(checks);
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled server error', {
    error: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method,
  });

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({ error: 'Errore interno al server' });
});

const jwt = require('jsonwebtoken');

// Socket.io — JWT authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error('Authentication token required'));
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.preAuth || !decoded.role) return next(new Error('Authentication incomplete'));
    socket.user = decoded;
    next();
  } catch (err) {
    logger.warn('Socket.io auth failed', { error: err.message });
    next(new Error('Invalid or expired token'));
  }
});

// Socket.io real-time events
io.on('connection', (socket) => {
  const userId = socket.user.id;
  logger.info('Client connected:', { socketId: socket.id, userId });

  // Auto-join personal room based on verified JWT identity
  socket.join(`user:${userId}`);
  const fleetUser = ['admin','dispatcher','warehouse manager'].includes(socket.user.role?.toLowerCase());
  if (fleetUser) socket.join('fleet');
  socket.on('joinFleet', () => {
    if (fleetUser) socket.join('fleet');
  });

  // WebSocket is a notification channel, never the source of truth for shipment state.
  socket.on('parcelStatusUpdate', async (data) => {
    const role = socket.user?.role?.toLowerCase();
    if (role !== 'admin' && role !== 'dispatcher') {
      return socket.emit('error', { message: 'Not authorized to update parcel status via socket' });
    }
    const parcelId = Number(data?.parcelId);
    if (!Number.isSafeInteger(parcelId) || parcelId < 1 || typeof data?.status !== 'string') {
      return socket.emit('error', { message: 'Invalid parcelStatusUpdate payload' });
    }
    try {
      const parcel = await prisma.parcel.findUnique({
        where: { id: parcelId },
        select: { id: true, code: true, status: true },
      });
      // Never rebroadcast a client-supplied status that is not committed in PostgreSQL.
      if (!parcel || parcel.status !== data.status) {
        return socket.emit('error', { message: 'Parcel status is stale. Reload and retry via REST.' });
      }
      io.to('fleet').emit('parcelStatusChanged', {
        parcelId: parcel.id, code: parcel.code, newStatus: parcel.status,
        changedBy: userId, timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Socket parcel verification failed', { error: error.message });
      socket.emit('error', { message: 'Unable to verify parcel status' });
    }
  });

  let lastLocationBroadcast = 0;
  socket.on('locationUpdate', (data) => {
    if (socket.user?.role?.toLowerCase() !== 'driver') return;
    const lat = data?.latitude;
    const lon = data?.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    const now = Date.now();
    if (now - lastLocationBroadcast < 2000) return; // per-socket flood protection
    lastLocationBroadcast = now;
    io.to('fleet').emit('driverLocation', {
      socketId: socket.id, userId, latitude: lat, longitude: lon, timestamp: new Date(now).toISOString(),
    });
  });

  socket.on('disconnect', () => {
    logger.info('Client disconnected:', { socketId: socket.id, userId });
  });
});

// Initialize Redis and start server
(async () => {
  try {
    await initRedis();
    httpServer.listen(PORT, () => {
      logger.info(`Server listening on port ${PORT}`);

      // Start all cron-based schedulers
      startRuleEngine();
      startReportScheduler();
      startAuditBackupScheduler();
      startArchiveScheduler();
    });
  } catch (err) {
    logger.error('Failed to start server:', { error: err.message });
    process.exit(1);
  }
})();
