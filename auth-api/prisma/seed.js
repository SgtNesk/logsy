const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

const prisma = new PrismaClient();

// ─── Helper: genera tracking number realistico ───
function generateTracking() {
  const hex = crypto.randomBytes(8).toString('hex').toUpperCase();
  return `IT${hex}LG`;
}

// ─── Dati realistici italiani ───
const CITIES = [
  { city: 'Milano', prov: 'MI', zip: '20100' },
  { city: 'Roma', prov: 'RM', zip: '00100' },
  { city: 'Torino', prov: 'TO', zip: '10100' },
  { city: 'Napoli', prov: 'NA', zip: '80100' },
  { city: 'Bologna', prov: 'BO', zip: '40100' },
  { city: 'Firenze', prov: 'FI', zip: '50100' },
  { city: 'Genova', prov: 'GE', zip: '16100' },
  { city: 'Verona', prov: 'VR', zip: '37100' },
  { city: 'Padova', prov: 'PD', zip: '35100' },
  { city: 'Brescia', prov: 'BS', zip: '25100' },
  { city: 'Bergamo', prov: 'BG', zip: '24100' },
  { city: 'Como', prov: 'CO', zip: '22100' },
  { city: 'Monza', prov: 'MB', zip: '20900' },
  { city: 'Varese', prov: 'VA', zip: '21100' },
  { city: 'Pavia', prov: 'PV', zip: '27100' },
];

const STREETS = [
  'Via Roma', 'Corso Italia', 'Via Garibaldi', 'Via Mazzini', 'Via Dante',
  'Viale della Repubblica', 'Via XX Settembre', 'Corso Vittorio Emanuele',
  'Via Cavour', 'Via delle Rose', 'Via Marconi', 'Via Verdi', 'Via Leonardo da Vinci',
  'Piazza del Duomo', 'Via San Marco', 'Via Foscolo', 'Corso Buenos Aires',
  'Via Torino', 'Via Nazionale', 'Via della Libertà',
];

const FIRST_NAMES_M = ['Marco', 'Luca', 'Andrea', 'Davide', 'Alessandro', 'Matteo', 'Lorenzo', 'Simone', 'Fabio', 'Roberto'];
const FIRST_NAMES_F = ['Francesca', 'Giulia', 'Sara', 'Elena', 'Valentina', 'Chiara', 'Silvia', 'Martina', 'Alessia', 'Elisa'];
const SURNAMES = ['Rossi', 'Bianchi', 'Verdi', 'Neri', 'Greco', 'Conti', 'Fontana', 'Moretti', 'Colombo', 'Marino', 'Barbieri', 'Ferrari', 'Esposito', 'Romano', 'Ricci'];

const CONTENT_TYPES = [
  'Elettronica', 'Abbigliamento', 'Alimentari', 'Documenti', 'Cosmetici',
  'Ricambi auto', 'Libri', 'Farmaci', 'Arredamento', 'Giocattoli',
  'Materiale ufficio', 'Prodotti per la casa', 'Attrezzatura sportiva',
];

const PARCEL_DESCRIPTIONS = [
  'Pacco standard', 'Busta documenti', 'Scatola fragile', 'Collo voluminoso',
  'Plico assicurato', 'Pacco express', 'Bauletto rinforzato', 'Contenitore refrigerato',
  'Pacco multiplo', 'Involucro protetto', 'Cassa legno', 'Tubo porta-poster',
];

const CORRIERI = ['LOGSY', 'LOGSY', 'LOGSY', 'LOGSY', 'DHL', 'GLS', 'BRT', 'SDA', 'FEDEX']; // Weighted toward LOGSY
const SERVIZI = ['EXPRESS', 'STANDARD', 'ECONOMY', 'SAME_DAY', 'NEXT_DAY'];

const VEHICLE_DATA = [
  { plate: 'GA123BC', model: 'Fiat Ducato 35 L3H2', year: 2020, total_km: 48750 },
  { plate: 'FH456DR', model: 'Ford Transit 350', year: 2021, total_km: 32100 },
  { plate: 'EK789MS', model: 'Mercedes Sprinter 316', year: 2019, total_km: 67200 },
  { plate: 'FL234ID', model: 'Iveco Daily 35S14', year: 2020, total_km: 41800 },
  { plate: 'GN567RM', model: 'Renault Master dCi', year: 2021, total_km: 28500 },
  { plate: 'GP890CJ', model: 'Citroën Jumper 2.2 HDi', year: 2022, total_km: 18300 },
  { plate: 'GR345PB', model: 'Peugeot Boxer 335 L3', year: 2023, total_km: 9100 },
  { plate: 'GT678VC', model: 'Volkswagen Crafter 35', year: 2021, total_km: 38700 },
  { plate: 'GV901OM', model: 'Opel Movano 2.3', year: 2020, total_km: 53200 },
  { plate: 'GX234NV', model: 'Nissan NV400 2.3 dCi', year: 2019, total_km: 71500 },
  { plate: 'GZ567FD', model: 'Fiat Ducato 30 L2H1', year: 2022, total_km: 14600 },
  { plate: 'HB890MT', model: 'MAN TGE 3.140', year: 2023, total_km: 5800 },
];

// ─── Utility ───
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pickCity = () => pick(CITIES);
const pickStreet = () => `${pick(STREETS)} ${Math.floor(Math.random() * 150) + 1}`;
const phoneIt = () => `+39 ${3 + Math.floor(Math.random() * 4)}${String(Math.floor(Math.random() * 100000000)).padStart(8, '0')}`;

function generateKmMetrics(totalKm) {
  const metrics = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dailyKm = Math.floor(80 + Math.random() * 220);
    metrics.push({ data: d.toISOString().slice(0, 10), km: dailyKm });
  }
  return metrics;
}

function generateFuelMetrics() {
  const metrics = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (Math.random() > 0.65) {
      const litri = Math.floor(25 + Math.random() * 45);
      metrics.push({ data: d.toISOString().slice(0, 10), litri, costo: +(litri * (1.65 + Math.random() * 0.25)).toFixed(2) });
    }
  }
  return metrics;
}

function generateEmployeeMetrics(role) {
  if (role === 'Driver') {
    return {
      deliveries: Math.floor(100 + Math.random() * 400),
      hours: Math.floor(140 + Math.random() * 40),
      delays: Math.floor(Math.random() * 12),
      rating: +(3.5 + Math.random() * 1.5).toFixed(1),
      kmTotali: Math.floor(5000 + Math.random() * 25000),
    };
  }
  return {
    pratiche: Math.floor(200 + Math.random() * 300),
    hours: Math.floor(150 + Math.random() * 30),
    ticketRisolti: Math.floor(50 + Math.random() * 150),
  };
}

// ═══════════════════════════════════════════════════════
//                     MAIN SEED
// ═══════════════════════════════════════════════════════
async function main() {
  console.log('');
  console.log('╔═══════════════════════════════════════╗');
  console.log('║   🌱 LOGSY — Database Seed v2.0      ║');
  console.log('╚═══════════════════════════════════════╝');
  console.log('');

  // ──────────────────────────────────────
  //  1. ROLES & PERMISSIONS
  // ──────────────────────────────────────
  const admin = await prisma.role.upsert({ where: { name: 'Admin' }, update: {}, create: { name: 'Admin' } });
  const driver = await prisma.role.upsert({ where: { name: 'Driver' }, update: {}, create: { name: 'Driver' } });
  const dispatcher = await prisma.role.upsert({ where: { name: 'Dispatcher' }, update: {}, create: { name: 'Dispatcher' } });

  // Permissions
  const permNames = [
    'parcels.read', 'parcels.write', 'parcels.delete',
    'vehicles.read', 'vehicles.write', 'vehicles.delete',
    'employees.read', 'employees.write', 'employees.delete',
    'routes.read', 'routes.write', 'routes.delete',
    'reports.read', 'reports.export',
    'audit.read',
    'dashboard.read',
    'notifications.read', 'notifications.write',
    'webhooks.manage',
    'settings.manage',
  ];

  const permissions = {};
  for (const pName of permNames) {
    const perm = await prisma.permission.upsert({
      where: { name: pName },
      update: {},
      create: { name: pName },
    });
    permissions[pName] = perm;
  }

  // Admin: tutti i permessi
  for (const pName of permNames) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: admin.id, permissionId: permissions[pName].id } },
      update: {},
      create: { roleId: admin.id, permissionId: permissions[pName].id },
    });
  }

  // Dispatcher: lettura/scrittura parcels, vehicles, routes, employees, reports, dashboard, notifications
  const dispatcherPerms = [
    'parcels.read', 'parcels.write',
    'vehicles.read',
    'employees.read',
    'routes.read', 'routes.write',
    'reports.read',
    'dashboard.read',
    'notifications.read', 'notifications.write',
  ];
  for (const pName of dispatcherPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: dispatcher.id, permissionId: permissions[pName].id } },
      update: {},
      create: { roleId: dispatcher.id, permissionId: permissions[pName].id },
    });
  }

  // Driver: lettura limitata
  const driverPerms = ['parcels.read', 'vehicles.read', 'routes.read', 'dashboard.read', 'notifications.read'];
  for (const pName of driverPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: driver.id, permissionId: permissions[pName].id } },
      update: {},
      create: { roleId: driver.id, permissionId: permissions[pName].id },
    });
  }

  console.log('✅ Ruoli e permessi configurati (Admin: all, Dispatcher: 10, Driver: 5)');

  // ──────────────────────────────────────
  //  2. USERS
  // ──────────────────────────────────────
  const adminPwd = await bcrypt.hash('Admin@Logsy2025!', 12);
  const driverPwd = await bcrypt.hash('Driver@Logsy2025!', 12);
  const dispatcherPwd = await bcrypt.hash('Dispatcher@2025!', 12);

  // Admin users
  const adminUsers = [
    { name: 'Giovanni', surname: 'Marchetti', email: 'admin@logsy.it', phone: '+39 3401234567' },
    { name: 'Paola', surname: 'De Luca', email: 'paola.deluca@logsy.it', phone: '+39 3409876543' },
  ];
  for (const u of adminUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, password: adminPwd, roleId: admin.id, metrics: generateEmployeeMetrics('Admin') },
    });
  }

  // Dispatchers
  const dispatcherUsers = [
    { name: 'Giulia', surname: 'Neri', email: 'giulia.neri@logsy.it', phone: '+39 3281122334' },
    { name: 'Alessio', surname: 'Greco', email: 'alessio.greco@logsy.it', phone: '+39 3285566778' },
    { name: 'Sara', surname: 'Conti', email: 'sara.conti@logsy.it', phone: '+39 3289900112' },
  ];
  for (const u of dispatcherUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, password: dispatcherPwd, roleId: dispatcher.id, metrics: generateEmployeeMetrics('Dispatcher') },
    });
  }

  // Drivers
  const driverUsers = [
    { name: 'Marco', surname: 'Rossi', email: 'marco.rossi@logsy.it', phone: '+39 3201112233' },
    { name: 'Luca', surname: 'Bianchi', email: 'luca.bianchi@logsy.it', phone: '+39 3204455667' },
    { name: 'Francesca', surname: 'Verdi', email: 'francesca.verdi@logsy.it', phone: '+39 3207788990' },
    { name: 'Davide', surname: 'Fontana', email: 'davide.fontana@logsy.it', phone: '+39 3210011223' },
    { name: 'Elena', surname: 'Moretti', email: 'elena.moretti@logsy.it', phone: '+39 3213344556' },
    { name: 'Roberto', surname: 'Colombo', email: 'roberto.colombo@logsy.it', phone: '+39 3216677889' },
    { name: 'Simone', surname: 'Barbieri', email: 'simone.barbieri@logsy.it', phone: '+39 3219900112' },
    { name: 'Chiara', surname: 'Ferrari', email: 'chiara.ferrari@logsy.it', phone: '+39 3222233445' },
  ];
  for (const u of driverUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, password: driverPwd, roleId: driver.id, metrics: generateEmployeeMetrics('Driver') },
    });
  }

  // 1 dipendente inattivo (per test soft delete / filtri)
  await prisma.user.upsert({
    where: { email: 'ex.dipendente@logsy.it' },
    update: {},
    create: {
      name: 'Carlo',
      surname: 'Esposito',
      email: 'ex.dipendente@logsy.it',
      password: driverPwd,
      roleId: driver.id,
      is_deleted: true,
      status: 'inattivo',
      metrics: { deliveries: 215, hours: 160, delays: 8, rating: 3.2, kmTotali: 12000 },
    },
  });

  console.log('✅ Utenti creati: 2 Admin, 3 Dispatcher, 8 Driver (+1 inattivo)');
  console.log('   📧 admin@logsy.it          / Admin@Logsy2025!');
  console.log('   📧 giulia.neri@logsy.it     / Dispatcher@2025!');
  console.log('   📧 marco.rossi@logsy.it     / Driver@Logsy2025!');

  // ──────────────────────────────────────
  //  3. VEHICLES (12 mezzi con metriche)
  // ──────────────────────────────────────
  for (const v of VEHICLE_DATA) {
    const status = v.total_km > 60000 ? 'manutenzione' : 'attivo';
    await prisma.vehicle.upsert({
      where: { plate: v.plate },
      update: {},
      create: {
        ...v,
        status,
        kmMetrics: generateKmMetrics(v.total_km),
        benzinaMetrics: generateFuelMetrics(),
      },
    });
  }
  console.log(`✅ ${VEHICLE_DATA.length} veicoli creati con metriche KM e carburante`);

  // ──────────────────────────────────────
  //  4. ASSIGN VEHICLES TO DRIVERS
  // ──────────────────────────────────────
  const allDrivers = await prisma.user.findMany({
    where: { role: { name: 'Driver' }, is_deleted: false },
    orderBy: { id: 'asc' },
    select: { id: true, name: true, surname: true },
  });
  const allVehicles = await prisma.vehicle.findMany({ orderBy: { id: 'asc' }, select: { id: true, plate: true } });

  for (let i = 0; i < Math.min(allDrivers.length, allVehicles.length); i++) {
    await prisma.vehicle.update({
      where: { id: allVehicles[i].id },
      data: { assignedUserId: allDrivers[i].id },
    });
  }
  console.log('✅ Veicoli assegnati ai driver');

  // ──────────────────────────────────────
  //  5. PARCELS (60 pacchi realistici)
  // ──────────────────────────────────────
  const STATUSES = ['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'DELIVERED', 'DELIVERED', 'FAILED', 'RETURNED'];
  const parcelsData = [];

  for (let i = 0; i < 60; i++) {
    const num = String(i + 1).padStart(3, '0');
    const status = STATUSES[i % STATUSES.length];
    const senderCity = pickCity();
    let recipientCity = pickCity();
    while (recipientCity.city === senderCity.city) recipientCity = pickCity();

    const daysAgo = Math.floor(Math.random() * 30);
    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - daysAgo);
    createdAt.setHours(8 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60), 0, 0);

    const weight = +(0.3 + Math.random() * 25).toFixed(1);
    const w = 15 + Math.floor(Math.random() * 50);
    const h = 10 + Math.floor(Math.random() * 40);
    const d = 10 + Math.floor(Math.random() * 40);

    const corriere = pick(CORRIERI);
    const servizio = pick(SERVIZI);
    const firmaRichiesta = Math.random() > 0.6;

    parcelsData.push({
      code: `LGS-${num}`,
      description: pick(PARCEL_DESCRIPTIONS),
      weight,
      dimensions: `${w}x${h}x${d}`,
      quantity: Math.random() > 0.8 ? Math.floor(Math.random() * 4) + 2 : 1,
      status,
      createdAt,
      deliveredAt: status === 'DELIVERED' ? new Date(createdAt.getTime() + (1 + Math.random() * 3) * 86400000) : null,
      numeroTracking: generateTracking(),
      ordineId: `ORD-${2025}${String(i + 1).padStart(5, '0')}`,
      tipoContenuto: pick(CONTENT_TYPES),
      valoreDichiarato: Math.random() > 0.5 ? +(10 + Math.random() * 500).toFixed(2) : 0,
      corriere,
      servizioSpedizione: servizio,
      firmaRichiesta,
      assicurazione: Math.random() > 0.75,
      carrierPickup: Math.random() > 0.7,
      istruzioniSpeciali: Math.random() > 0.7 ? pick(['Fragile — maneggiare con cura', 'Non lasciare al citofono', 'Consegnare al piano 3', 'Chiamare prima della consegna', 'Lasciare al portiere']) : null,
      dataRitiroPrevista: new Date(createdAt.getTime() + 86400000),
      dataConsegnaStimata: new Date(createdAt.getTime() + (servizio === 'SAME_DAY' ? 0.5 : servizio === 'EXPRESS' ? 1 : 3) * 86400000),
      senderName: `${pick([...FIRST_NAMES_M, ...FIRST_NAMES_F])} ${pick(SURNAMES)}`,
      senderEmail: `mittente${num}@example.com`,
      senderPhone: phoneIt(),
      senderAddress: pickStreet(),
      senderCity: senderCity.city,
      senderProvince: senderCity.prov,
      senderZip: senderCity.zip,
      recipientName: `${pick([...FIRST_NAMES_M, ...FIRST_NAMES_F])} ${pick(SURNAMES)}`,
      recipientEmail: `destinatario${num}@example.com`,
      recipientPhone: phoneIt(),
      recipientAddress: pickStreet(),
      recipientCity: recipientCity.city,
      recipientProvince: recipientCity.prov,
      recipientZip: recipientCity.zip,
    });
  }

  for (const p of parcelsData) {
    await prisma.parcel.upsert({
      where: { code: p.code },
      update: {},
      create: p,
    });
  }
  console.log('✅ 60 pacchi realistici creati (con tracking, corriere, date, metriche)');

  // ──────────────────────────────────────
  //  6. ROUTES & WAYBILLS
  // ──────────────────────────────────────
  const routeDefs = [
    { origin: 'Milano', dest: 'Torino', status: 'completed', dIdx: 0, vIdx: 0, parcelSlice: [0, 6], daysAgo: 10 },
    { origin: 'Milano', dest: 'Roma', status: 'completed', dIdx: 1, vIdx: 1, parcelSlice: [6, 12], daysAgo: 9 },
    { origin: 'Milano', dest: 'Bologna', status: 'completed', dIdx: 2, vIdx: 2, parcelSlice: [12, 17], daysAgo: 8 },
    { origin: 'Torino', dest: 'Genova', status: 'completed', dIdx: 3, vIdx: 3, parcelSlice: [17, 22], daysAgo: 7 },
    { origin: 'Milano', dest: 'Brescia', status: 'completed', dIdx: 0, vIdx: 0, parcelSlice: [22, 27], daysAgo: 6 },
    { origin: 'Milano', dest: 'Firenze', status: 'completed', dIdx: 4, vIdx: 4, parcelSlice: [27, 32], daysAgo: 5 },
    { origin: 'Milano', dest: 'Varese', status: 'completed', dIdx: 1, vIdx: 1, parcelSlice: [32, 36], daysAgo: 4 },
    { origin: 'Milano', dest: 'Napoli', status: 'completed', dIdx: 5, vIdx: 5, parcelSlice: [36, 40], daysAgo: 3 },
    { origin: 'Milano', dest: 'Verona', status: 'in_transit', dIdx: 2, vIdx: 2, parcelSlice: [40, 45], daysAgo: 1 },
    { origin: 'Milano', dest: 'Padova', status: 'in_transit', dIdx: 6, vIdx: 6, parcelSlice: [45, 49], daysAgo: 1 },
    { origin: 'Bologna', dest: 'Bergamo', status: 'assigned', dIdx: 3, vIdx: 3, parcelSlice: [49, 53], daysAgo: 0 },
    { origin: 'Milano', dest: 'Como', status: 'planned', dIdx: null, vIdx: null, parcelSlice: [53, 56], daysAgo: 0 },
    { origin: 'Milano', dest: 'Monza', status: 'planned', dIdx: null, vIdx: null, parcelSlice: [56, 60], daysAgo: 0 },
  ];

  const allParcels = await prisma.parcel.findMany({ orderBy: { id: 'asc' }, select: { id: true } });

  for (const rd of routeDefs) {
    const depDate = new Date();
    depDate.setDate(depDate.getDate() - rd.daysAgo);
    depDate.setHours(6 + Math.floor(Math.random() * 4), Math.floor(Math.random() * 60), 0, 0);
    const arrDate = new Date(depDate.getTime() + (3 + Math.random() * 5) * 3600000);

    const driverId = rd.dIdx !== null ? allDrivers[rd.dIdx % allDrivers.length]?.id : null;
    const vehicleId = rd.vIdx !== null ? allVehicles[rd.vIdx % allVehicles.length]?.id : null;

    const routeName = `RT-${rd.origin.slice(0, 3).toUpperCase()}-${rd.dest.slice(0, 3).toUpperCase()}-${depDate.toISOString().slice(0, 10)}`;
    const route = await prisma.route.create({
      data: {
        name: routeName,
        origin: rd.origin,
        destination: rd.dest,
        status: rd.status,
        departure_time: depDate,
        arrival_time: arrDate,
        driverId,
        vehicleId,
      },
    });

    const parcelIds = allParcels.slice(rd.parcelSlice[0], rd.parcelSlice[1]).map(p => p.id);
    if (parcelIds.length > 0 && driverId) {
      const waybillCode = `WBL-${route.id.toString().padStart(3, '0')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const waybill = await prisma.waybill.create({
        data: { code: waybillCode, userId: driverId, routeId: route.id },
      });

      const parcelStatus = rd.status === 'completed' ? 'DELIVERED'
        : rd.status === 'in_transit' ? 'IN_TRANSIT' : 'ASSIGNED';
      await prisma.parcel.updateMany({
        where: { id: { in: parcelIds } },
        data: {
          waybillId: waybill.id,
          status: parcelStatus,
          ...(parcelStatus === 'DELIVERED' ? { deliveredAt: arrDate } : {}),
        },
      });
    }
  }
  console.log(`✅ ${routeDefs.length} rotte create con waybill e pacchi assegnati`);

  // ──────────────────────────────────────
  //  7. REFUELS (rifornimenti — 30 giorni)
  // ──────────────────────────────────────
  const refuelData = [];
  for (let day = 29; day >= 0; day--) {
    const d = new Date();
    d.setDate(d.getDate() - day);
    // ~3-4 rifornimenti al giorno
    const numRefuels = 2 + Math.floor(Math.random() * 3);
    for (let r = 0; r < numRefuels; r++) {
      const vIdx = Math.floor(Math.random() * allVehicles.length);
      const litri = +(25 + Math.random() * 50).toFixed(1);
      refuelData.push({
        vehicleId: allVehicles[vIdx].id,
        date: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 7 + Math.floor(Math.random() * 12)),
        liters: litri,
        cost: +(litri * (1.60 + Math.random() * 0.30)).toFixed(2),
      });
    }
  }
  await prisma.refuel.createMany({ data: refuelData });
  console.log(`✅ ${refuelData.length} rifornimenti creati (30 giorni)`);

  // ──────────────────────────────────────
  //  8. MAINTENANCE (manutenzioni)
  // ──────────────────────────────────────
  const maintenanceTypes = [
    { description: 'Cambio olio motore + filtri', cost: 145, workshop: 'Officina Rossi & Figli' },
    { description: 'Revisione veicolo commerciale', cost: 220, workshop: 'AutoCenter S.r.l.' },
    { description: 'Sostituzione pneumatici 4 stagioni', cost: 480, workshop: 'Gommista Bianchi' },
    { description: 'Tagliando programmato 60.000 km', cost: 380, workshop: 'Officina Rossi & Figli' },
    { description: 'Sostituzione pastiglie e dischi freno', cost: 310, workshop: 'BrakeService Italia' },
    { description: 'Sostituzione batteria 12V', cost: 195, workshop: 'Elettrauto Colombo' },
    { description: 'Riparazione impianto elettrico', cost: 250, workshop: 'Elettrauto Colombo' },
    { description: 'Cambio cinghia distribuzione', cost: 520, workshop: 'TruckService Milano' },
    { description: 'Sostituzione ammortizzatori posteriori', cost: 340, workshop: 'FleetMaster S.p.A.' },
    { description: 'Riparazione carrozzeria (urto)', cost: 680, workshop: 'Carrozzeria Fontana' },
    { description: 'Rabbocco e controllo clima AC', cost: 95, workshop: 'AutoCenter S.r.l.' },
    { description: 'Cambio olio cambio automatico', cost: 210, workshop: 'MeccanicaExpress' },
  ];

  const maintenanceData = [];
  for (let i = 0; i < maintenanceTypes.length; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (i * 12 + Math.floor(Math.random() * 5)));
    maintenanceData.push({
      vehicleId: allVehicles[i % allVehicles.length].id,
      description: maintenanceTypes[i].description,
      cost: maintenanceTypes[i].cost,
      date: d,
      workshop: maintenanceTypes[i].workshop,
    });
  }
  await prisma.maintenance.createMany({ data: maintenanceData });
  console.log(`✅ ${maintenanceData.length} manutenzioni create`);

  // ──────────────────────────────────────
  //  9. FINES (multe)
  // ──────────────────────────────────────
  const fineReasons = [
    'Eccesso di velocità (art. 142 CdS)',
    'Divieto di sosta (art. 158 CdS)',
    'Accesso non autorizzato ZTL',
    'Mancata revisione periodica',
    'Uso del telefono alla guida (art. 173 CdS)',
    'Mancato rispetto semaforo rosso (art. 146 CdS)',
    'Superamento limiti di massa',
    'Mancata esibizione documenti',
  ];
  const fineData = [];
  for (let i = 0; i < 10; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (i * 8 + Math.floor(Math.random() * 5)));
    fineData.push({
      vehicleId: allVehicles[i % allVehicles.length].id,
      date: d,
      amount: +(40 + Math.random() * 300).toFixed(2),
      reason: fineReasons[i % fineReasons.length],
      paid: i < 4, // prime 4 pagate
    });
  }
  await prisma.fine.createMany({ data: fineData });
  console.log(`✅ ${fineData.length} multe create`);

  // ──────────────────────────────────────
  //  10. VEHICLE DOCUMENTS (scadenze)
  // ──────────────────────────────────────
  const docTypes = [
    { type: 'assicurazione', description: 'Polizza RCA' },
    { type: 'revisione', description: 'Revisione periodica' },
    { type: 'bollo', description: 'Tassa automobilistica' },
    { type: 'libretto', description: 'Carta di circolazione' },
  ];

  for (let i = 0; i < Math.min(8, allVehicles.length); i++) {
    for (const doc of docTypes) {
      const expiresAt = new Date();
      // Scadenze miste: alcune già scadute (per test alert), altre future
      expiresAt.setMonth(expiresAt.getMonth() + Math.floor(Math.random() * 12) - 2);
      await prisma.vehicleDocument.create({
        data: {
          vehicleId: allVehicles[i].id,
          type: doc.type,
          description: `${doc.description} — ${allVehicles[i].plate || 'veicolo'}`,
          fileUrl: `/uploads/vehicles/doc_${doc.type}_${i + 1}.pdf`,
          expiresAt,
        },
      });
    }
  }
  console.log('✅ Documenti veicoli creati (assicurazione, revisione, bollo, libretto)');

  // ──────────────────────────────────────
  //  11. EMPLOYEE DOCUMENTS
  // ──────────────────────────────────────
  const empDocTypes = [
    { name: 'Patente di guida cat. B', type: 'pdf' },
    { name: 'Certificato medico idoneità', type: 'pdf' },
    { name: 'Patente CQC Merci', type: 'pdf' },
  ];

  for (let i = 0; i < allDrivers.length; i++) {
    for (const doc of empDocTypes) {
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + Math.floor(Math.random() * 24) - 1);
      await prisma.employeeDocument.create({
        data: {
          userId: allDrivers[i].id,
          name: doc.name,
          description: `${doc.name} per ${allDrivers[i].name} ${allDrivers[i].surname}`,
          type: doc.type,
          fileUrl: `/uploads/employees/doc_${i + 1}_${doc.type}.pdf`,
          expiresAt,
        },
      });
    }
  }
  console.log('✅ Documenti dipendenti creati (patente, CQC, certificato medico)');

  // ──────────────────────────────────────
  //  12. NOTIFICATIONS
  // ──────────────────────────────────────
  const allUsers = await prisma.user.findMany({ where: { is_deleted: false }, select: { id: true, roleId: true } });
  const adminUserIds = allUsers.filter(u => u.roleId === admin.id).map(u => u.id);
  const driverUserIds = allUsers.filter(u => u.roleId === driver.id).map(u => u.id);

  const notificationTemplates = [
    { title: 'Nuova rotta assegnata', message: 'Ti è stata assegnata la rotta RT-MIL-TOR. Controlla i dettagli.', type: 'info' },
    { title: 'Pacco consegnato', message: 'Il pacco LGS-005 è stato consegnato con successo.', type: 'success' },
    { title: 'Documento in scadenza', message: 'La polizza RCA del veicolo GA123BC scade tra 7 giorni.', type: 'warning' },
    { title: 'Manutenzione programmata', message: 'Il veicolo FH456DR ha raggiunto i 30.000 km. Tagliando consigliato.', type: 'warning' },
    { title: 'Tentativo consegna fallito', message: 'La consegna LGS-012 è fallita: destinatario assente.', type: 'error' },
    { title: 'Nuova multa registrata', message: 'Multa per eccesso di velocità registrata su veicolo EK789MS.', type: 'alert' },
    { title: 'Report settimanale pronto', message: 'Il report delle consegne della settimana è disponibile nella sezione Report.', type: 'info' },
    { title: 'Patente in scadenza', message: 'La patente del conducente Marco Rossi scade tra 15 giorni.', type: 'warning' },
  ];

  const notifData = [];
  for (const tmpl of notificationTemplates) {
    const targetUsers = tmpl.type === 'info' || tmpl.type === 'success'
      ? [...driverUserIds.slice(0, 3), ...adminUserIds]
      : adminUserIds;

    for (const uid of targetUsers) {
      const d = new Date();
      d.setDate(d.getDate() - Math.floor(Math.random() * 14));
      d.setHours(Math.floor(Math.random() * 12) + 7, Math.floor(Math.random() * 60));
      const isRead = Math.random() > 0.6;
      notifData.push({
        userId: uid,
        title: tmpl.title,
        message: tmpl.message,
        type: tmpl.type,
        read: isRead,
        readAt: isRead ? new Date(d.getTime() + Math.random() * 3600000) : null,
        createdAt: d,
      });
    }
  }
  await prisma.notification.createMany({ data: notifData });
  console.log(`✅ ${notifData.length} notifiche create`);

  // ──────────────────────────────────────
  //  13. AUDIT LOGS
  // ──────────────────────────────────────
  const adminId = (await prisma.user.findFirst({ where: { email: 'admin@logsy.it' } }))?.id || 1;
  const firstDispatcher = (await prisma.user.findFirst({ where: { role: { name: 'Dispatcher' } } }));

  const auditEntries = [
    { entityType: 'parcel', entityId: 1, action: 'create', oldValue: null, newValue: { status: 'PENDING', code: 'LGS-001' }, performedBy: adminId, performedByName: 'Giovanni Marchetti', note: 'Creazione pacco' },
    { entityType: 'parcel', entityId: 1, action: 'status_change', oldValue: { status: 'PENDING' }, newValue: { status: 'ASSIGNED' }, performedBy: firstDispatcher?.id || adminId, performedByName: firstDispatcher ? `${firstDispatcher.name} ${firstDispatcher.surname}` : 'Admin', note: 'Assegnato al driver Marco Rossi' },
    { entityType: 'parcel', entityId: 1, action: 'status_change', oldValue: { status: 'ASSIGNED' }, newValue: { status: 'IN_TRANSIT' }, performedBy: allDrivers[0]?.id || 1, performedByName: 'Marco Rossi', note: 'Pacco ritirato dal magazzino' },
    { entityType: 'parcel', entityId: 1, action: 'status_change', oldValue: { status: 'IN_TRANSIT' }, newValue: { status: 'DELIVERED' }, performedBy: allDrivers[0]?.id || 1, performedByName: 'Marco Rossi', note: 'Consegnato — firma ottenuta' },
    { entityType: 'vehicle', entityId: allVehicles[0]?.id || 1, action: 'update', oldValue: { total_km: 45000 }, newValue: { total_km: 48750 }, performedBy: adminId, performedByName: 'Giovanni Marchetti', note: 'Aggiornamento chilometraggio' },
    { entityType: 'user', entityId: allDrivers[0]?.id || 1, action: 'update', oldValue: { status: 'attivo' }, newValue: { status: 'attivo' }, performedBy: adminId, performedByName: 'Giovanni Marchetti', note: 'Aggiornamento dati dipendente' },
    { entityType: 'route', entityId: 1, action: 'create', oldValue: null, newValue: { name: 'RT-MIL-TOR', status: 'planned' }, performedBy: firstDispatcher?.id || adminId, performedByName: firstDispatcher ? `${firstDispatcher.name} ${firstDispatcher.surname}` : 'Admin', note: 'Nuova rotta creata' },
    { entityType: 'route', entityId: 1, action: 'status_change', oldValue: { status: 'planned' }, newValue: { status: 'in_transit' }, performedBy: firstDispatcher?.id || adminId, performedByName: firstDispatcher ? `${firstDispatcher.name} ${firstDispatcher.surname}` : 'Admin', note: 'Rotta partita' },
    { entityType: 'vehicle', entityId: allVehicles[2]?.id || 3, action: 'update', oldValue: { status: 'attivo' }, newValue: { status: 'manutenzione' }, performedBy: adminId, performedByName: 'Giovanni Marchetti', note: 'Veicolo messo in manutenzione — 67.200 km' },
  ];

  for (let i = 0; i < auditEntries.length; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (auditEntries.length - i));
    d.setHours(9 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60));
    await prisma.auditLog.create({
      data: { ...auditEntries[i], createdAt: d },
    });
  }
  console.log(`✅ ${auditEntries.length} audit log creati`);

  // ──────────────────────────────────────
  //  14. WEBHOOKS (configurazione demo)
  // ──────────────────────────────────────
  await prisma.webhook.upsert({
    where: { id: 1 },
    update: {},
    create: {
      url: 'https://webhook.example.com/logsy',
      secret: crypto.randomBytes(32).toString('hex'),
      events: ['parcel.status_changed', 'parcel.delivered', 'parcel.created'],
      active: true,
      description: 'Webhook principale — notifiche stato pacchi',
    },
  });
  await prisma.webhook.upsert({
    where: { id: 2 },
    update: {},
    create: {
      url: 'https://erp.example.com/api/logistics',
      secret: crypto.randomBytes(32).toString('hex'),
      events: ['parcel.delivered', 'route.completed'],
      active: true,
      description: 'Integrazione ERP — aggiornamento magazzino',
    },
  });
  console.log('✅ 2 webhook configurati');

  // ──────────────────────────────────────
  //  SUMMARY
  // ──────────────────────────────────────
  const counts = {
    users: await prisma.user.count(),
    vehicles: await prisma.vehicle.count(),
    parcels: await prisma.parcel.count(),
    routes: await prisma.route.count(),
    waybills: await prisma.waybill.count(),
    refuels: await prisma.refuel.count(),
    maintenances: await prisma.maintenance.count(),
    fines: await prisma.fine.count(),
    notifications: await prisma.notification.count(),
    auditLogs: await prisma.auditLog.count(),
    vehicleDocs: await prisma.vehicleDocument.count(),
    employeeDocs: await prisma.employeeDocument.count(),
    webhooks: await prisma.webhook.count(),
    permissions: await prisma.permission.count(),
  };

  console.log('');
  console.log('╔═══════════════════════════════════════╗');
  console.log('║         📊 SEED SUMMARY               ║');
  console.log('╠═══════════════════════════════════════╣');
  console.log(`║  👤 Utenti:          ${String(counts.users).padStart(4)}            ║`);
  console.log(`║  🚛 Veicoli:         ${String(counts.vehicles).padStart(4)}            ║`);
  console.log(`║  📦 Pacchi:          ${String(counts.parcels).padStart(4)}            ║`);
  console.log(`║  🗺️  Rotte:           ${String(counts.routes).padStart(4)}            ║`);
  console.log(`║  📋 Waybill:         ${String(counts.waybills).padStart(4)}            ║`);
  console.log(`║  ⛽ Rifornimenti:    ${String(counts.refuels).padStart(4)}            ║`);
  console.log(`║  🔧 Manutenzioni:    ${String(counts.maintenances).padStart(4)}            ║`);
  console.log(`║  🚨 Multe:           ${String(counts.fines).padStart(4)}            ║`);
  console.log(`║  🔔 Notifiche:       ${String(counts.notifications).padStart(4)}            ║`);
  console.log(`║  📝 Audit Logs:      ${String(counts.auditLogs).padStart(4)}            ║`);
  console.log(`║  📄 Doc. Veicoli:    ${String(counts.vehicleDocs).padStart(4)}            ║`);
  console.log(`║  📄 Doc. Dipendenti: ${String(counts.employeeDocs).padStart(4)}            ║`);
  console.log(`║  🔗 Webhook:         ${String(counts.webhooks).padStart(4)}            ║`);
  console.log(`║  🔑 Permessi:        ${String(counts.permissions).padStart(4)}            ║`);
  console.log('╚═══════════════════════════════════════╝');
  console.log('');
  console.log('🎉 Seeding completato con successo!');
}

main()
  .catch((e) => {
    console.error('❌ Errore durante il seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });