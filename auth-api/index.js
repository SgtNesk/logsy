require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { authenticateToken } = require('./middleware/auth');
const { requestLogger, logger } = require('./middleware/logger');
const { initRedis, cacheMiddleware } = require('./middleware/cache');
const rateLimiters = require('./middleware/rateLimiters');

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

const app = express();
const httpServer = createServer(app);
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.VERCEL_APP_URL,
  'http://localhost:8080',  // admin frontend Docker
  'http://localhost:3001',  // driver-mobile
  'http://localhost:5173',  // vite dev admin
  'http://localhost:5174',  // vite dev driver
].filter(Boolean);

const corsOptions = {
  origin: function(origin, callback) {
    // Permetti richieste senza origin (curl, same-origin, mobile)
    if (!origin) return callback(null, true);
    // Origin esplicitamente allowlistate
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Dominio Railway (*.up.railway.app)
    if (/\.up\.railway\.app$/.test(origin)) return callback(null, true);
    // Dominio Vercel (*.vercel.app)
    if (/\.vercel\.app$/.test(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
};

const io = new Server(httpServer, { cors: corsOptions });

// Esposta io globalmente per access da rotte
global.io = io;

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
app.use('/tracking', trackingRoutes); // pubblico, nessun rate limit aggressivo

// Static files
app.use('/uploads', express.static('uploads'));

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
    const parcels = await prisma.parcel.findMany({
      where: {
        waybill: {
          route: {
            driverId: req.user.id
          }
        }
      },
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
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      count: parcels.length,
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

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Socket.io real-time events
io.on('connection', (socket) => {
  logger.info('Client connected:', { socketId: socket.id });

  // Join personal user room for targeted notifications
  socket.on('authenticate', (userId) => {
    if (userId) {
      socket.join(`user:${userId}`);
      socket.join('fleet'); // also in fleet room
      logger.info('Socket authenticated', { socketId: socket.id, userId });
    }
  });

  socket.on('joinFleet', (data) => {
    socket.join('fleet');
    io.to('fleet').emit('fleetUpdate', data);
  });

  socket.on('parcelStatusUpdate', (data) => {
    io.emit('parcelStatusChanged', data);
  });

  socket.on('locationUpdate', (data) => {
    io.to('fleet').emit('driverLocation', { socketId: socket.id, ...data });
  });

  socket.on('disconnect', () => {
    logger.info('Client disconnected:', { socketId: socket.id });
  });
});

// Initialize Redis and start server
(async () => {
  try {
    await initRedis();
    httpServer.listen(PORT, () => {
      logger.info(`Server listening on port ${PORT}`);
    });
  } catch (err) {
    logger.error('Failed to start server:', { error: err.message });
    process.exit(1);
  }
})();
