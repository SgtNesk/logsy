require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { authenticateToken } = require('./middleware/auth');
const { requestLogger, logger } = require('./middleware/logger');
const { initRedis, cacheMiddleware } = require('./middleware/cache');
const rateLimiters = require('./middleware/rateLimiters');
const cookieParser = require('cookie-parser');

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

// Mount routes
app.use('/api/auth', rateLimiters.api, authRoutes);
app.use('/api/users', rateLimiters.api, userRoutes);
app.use('/api/vehicles', rateLimiters.api, cacheMiddleware(300), vehicleRoutes);
app.use('/api/vehicle-docs', rateLimiters.fileUpload, vehicleDocRoutes);
app.use('/api/employees', rateLimiters.api, cacheMiddleware(300), employeeRoutes);
app.use('/api/employee-docs', rateLimiters.fileUpload, employeeDocRoutes);
app.use('/api/parcels', rateLimiters.api, cacheMiddleware(300), parcelsRoute);
app.use('/api/routes', rateLimiters.api, cacheMiddleware(300), routeRoutes);
app.use('/api/dashboard', rateLimiters.api, cacheMiddleware(600), dashboardRoutes);
app.use('/api/refuels', rateLimiters.api, cacheMiddleware(300), refuelsRoutes);
app.use('/api/maintenance', rateLimiters.api, cacheMiddleware(300), maintenanceRoutes);
app.use('/api/fines', rateLimiters.api, cacheMiddleware(300), finesRoutes);
app.use('/api/archive', rateLimiters.api, cacheMiddleware(600), archiveRoutes);
app.use('/api/notifications', rateLimiters.api, notificationsRoutes);
app.use('/api/reports', rateLimiters.api, cacheMiddleware(300), reportsRoutes);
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
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    // Filter by status if requested (e.g. active=true shows only non-delivered)
    const { status, active } = req.query;
    const where = {
      waybill: { route: { driverId: req.user.id } }
    };
    if (status) {
      where.status = status;
    } else if (active === 'true') {
      where.status = { notIn: ['DELIVERED', 'ARCHIVED', 'RETURNED', 'FAILED'] };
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
  socket.join('fleet');

  socket.on('joinFleet', (data) => {
    // Validate data before broadcasting
    if (data && typeof data === 'object') {
      io.to('fleet').emit('fleetUpdate', { userId, ...data });
    }
  });

  // parcelStatusUpdate — only admin/dispatcher can emit; drivers use the REST endpoint
  socket.on('parcelStatusUpdate', (data) => {
    const role = socket.user?.role?.toLowerCase();
    if (role !== 'admin' && role !== 'dispatcher') {
      return socket.emit('error', { message: 'Not authorized to update parcel status via socket' });
    }
    if (!data || typeof data !== 'object' || !data.parcelId) {
      return socket.emit('error', { message: 'Invalid parcelStatusUpdate payload' });
    }
    io.emit('parcelStatusChanged', { ...data, changedBy: userId });
  });

  socket.on('locationUpdate', (data) => {
    // Only emit if data has valid coordinates
    if (data && typeof data === 'object' && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
      io.to('fleet').emit('driverLocation', { socketId: socket.id, userId, latitude: data.latitude, longitude: data.longitude, timestamp: new Date().toISOString() });
    }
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
