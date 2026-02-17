require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('./middleware/auth');
const { requestLogger, logger } = require('./middleware/logger');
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

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Security headers - strict configuration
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
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true
}));

// Rate limiting - strict global limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // limit each IP to 60 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many requests from this IP, please try again later'
});

app.use(apiLimiter);

// CORS - strict configuration
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:8080',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:8080'
];

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests without Origin header for server-to-server calls
    // (healthchecks, internal monitoring, etc.)
    if (!origin) {
      return callback(null, true);
    }
    // Strict origin check for browser requests
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error('Not allowed by CORS');
    error.status = 403;
    return callback(error, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
}));

// Body parser with size limit
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use(requestLogger);

// 🌐 Mount API routes with advanced rate limiting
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

// 🗂️ Static files (upload documenti)
app.use('/uploads', express.static('uploads'));

// ✅ /api/me - info utente autenticato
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

// Health check for orchestrators/load balancers
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ▶ Avvio server
app.listen(PORT, () => {
  logger.info(`Server in ascolto sulla porta ${PORT}`);
});
