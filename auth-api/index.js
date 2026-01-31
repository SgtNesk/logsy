require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { authenticateToken } = require('./middleware/auth');

// Import rotte
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const vehicleRoutes = require('./routes/vehicles');
const vehicleDocRoutes = require('./routes/vehicleDocuments');
const employeeRoutes = require('./routes/employees');
const employeeDocRoutes = require('./routes/employeeDocuments');
const parcelsRoute = require('./routes/parcels');
const routeRoutes = require('./routes/routes');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Security headers - configurato per non bloccare API
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }
}));

// Rate limiting - basic global limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120, // limit each IP to 120 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false
});
app.use(apiLimiter);

// CORS - configurato per frontend
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:8080',
  'http://localhost:5173',
  'http://localhost:8080'
];

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, curl, etc)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, true); // In dev, allow all
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// 🌐 Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/vehicle-docs', vehicleDocRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/employee-docs', employeeDocRoutes);
app.use('/api/parcels', parcelsRoute);
app.use('/api/routes', routeRoutes);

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
    console.error("Errore in /api/me:", err);
    res.status(500).json({ error: 'Errore interno al server' });
  }
});

// ✅ /api/vehicles - tutti i veicoli attivi
app.get('/api/vehicles', authenticateToken, async (req, res) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { status: 'attivo' },
      select: { id: true, model: true, plate: true }
    });

    res.json(vehicles);
  } catch (err) {
    console.error("Errore in /api/vehicles:", err);
    res.status(500).json({ message: 'Errore interno' });
  }
});

// ✅ /api/vehicles/:plate - dettaglio veicolo
app.get('/api/vehicles/:plate', authenticateToken, async (req, res) => {
  const { plate } = req.params;
  console.log("📥 Targa richiesta:", plate);

  try {
    const vehicle = await prisma.vehicle.findUnique({
      where: { plate },
      include: {
        assigned_user: {
          select: { id: true, name: true, surname: true, email: true }
        },
        refuels: true,
        maintenances: true,
        fines: true,
        routes: true,
        documents: true
      }
    });

    if (!vehicle) {
      console.log("⚠️ Nessun veicolo trovato per:", plate);
      return res.status(404).json({ error: "Veicolo non trovato" });
    }

    console.log("✅ Veicolo trovato:", vehicle);
    res.json(vehicle);
  } catch (err) {
    console.error("❌ Errore nel recupero del veicolo:", err);
    res.status(500).json({ error: "Errore interno del server" });
  }
});

// Health check for orchestrators/load balancers
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ▶ Avvio server
app.listen(PORT, () => {
  console.log(`🚀 Server in ascolto sulla porta ${PORT}`);
});
