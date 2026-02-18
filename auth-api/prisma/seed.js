const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // --- Roles ---
  const admin = await prisma.role.upsert({
    where: { name: 'Admin' },
    update: {},
    create: { name: 'Admin' },
  });

  const driver = await prisma.role.upsert({
    where: { name: 'Driver' },
    update: {},
    create: { name: 'Driver' },
  });

  const dispatcher = await prisma.role.upsert({
    where: { name: 'Dispatcher' },
    update: {},
    create: { name: 'Dispatcher' },
  });

  console.log('✅ Roles created');

  // --- Admin Users ---
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const strongPassword = await bcrypt.hash('StrongPassword@123', 10);
  
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@logsy.it' },
    update: {},
    create: {
      name: 'Admin',
      surname: 'Logsy',
      email: 'admin@logsy.it',
      password: adminPassword,
      roleId: admin.id,
    },
  });

  // Main admin user - PASSWORD SICURA
  const mainAdmin = await prisma.user.upsert({
    where: { email: 'admin@logistics.com' },
    update: {},
    create: {
      name: 'Admin',
      surname: 'Logistics',
      email: 'admin@logistics.com',
      password: strongPassword,
      roleId: admin.id,
    },
  });

  console.log('✅ Admin users created');
  console.log('   - admin@logistics.com / StrongPassword@123');
  console.log('   - admin@logsy.it / Admin@123');

  // --- Test Drivers ---
  const driverPassword = await bcrypt.hash('Driver@123', 10);
  
  const drivers = [
    { name: 'Marco', surname: 'Rossi', email: 'marco@logsy.it' },
    { name: 'Luca', surname: 'Bianchi', email: 'luca@logsy.it' },
    { name: 'Francesca', surname: 'Verdi', email: 'francesca@logsy.it' },
  ];

  for (const driverData of drivers) {
    await prisma.user.upsert({
      where: { email: driverData.email },
      update: {},
      create: {
        name: driverData.name,
        surname: driverData.surname,
        email: driverData.email,
        password: driverPassword,
        roleId: driver.id,
      },
    });
  }

  console.log('✅ Drivers created');
  console.log('   - marco@logsy.it / Driver@123');
  console.log('   - luca@logsy.it / Driver@123');
  console.log('   - francesca@logsy.it / Driver@123');

  // --- Dipendenti extra (raggiungiamo almeno 10) ---
  const dispatcherPassword = await bcrypt.hash('Dispatcher@123', 10);
  const extraEmployees = [
    { name: 'Giulia', surname: 'Neri', email: 'giulia@logsy.it', roleId: dispatcher.id, password: dispatcherPassword },
    { name: 'Alessio', surname: 'Greco', email: 'alessio@logsy.it', roleId: dispatcher.id, password: dispatcherPassword },
    { name: 'Sara', surname: 'Conti', email: 'sara@logsy.it', roleId: dispatcher.id, password: dispatcherPassword },
    { name: 'Davide', surname: 'Fontana', email: 'davide@logsy.it', roleId: driver.id, password: driverPassword },
    { name: 'Elena', surname: 'Moretti', email: 'elena@logsy.it', roleId: driver.id, password: driverPassword },
  ];

  for (const emp of extraEmployees) {
    await prisma.user.upsert({
      where: { email: emp.email },
      update: {},
      create: {
        name: emp.name,
        surname: emp.surname,
        email: emp.email,
        password: emp.password,
        roleId: emp.roleId,
      },
    });
  }

  console.log('✅ Dipendenti extra creati (totale >=10)');

  // --- Vehicles (almeno 10) ---
  const vehicles = [
    { plate: 'AB123CD', model: 'Fiat Ducato', year: 2020, total_km: 15000, status: 'attivo' },
    { plate: 'XY789ZW', model: 'Ford Transit', year: 2021, total_km: 8500, status: 'attivo' },
    { plate: 'LM456NO', model: 'Mercedes Sprinter', year: 2019, total_km: 25000, status: 'attivo' },
    { plate: 'GH234IJ', model: 'Iveco Daily', year: 2020, total_km: 12000, status: 'manutenzione' },
    { plate: 'PK567LM', model: 'Renault Master', year: 2021, total_km: 6500, status: 'attivo' },
    { plate: 'TS901UV', model: 'Citroen Jumper', year: 2022, total_km: 4200, status: 'attivo' },
    { plate: 'QW345ER', model: 'Peugeot Boxer', year: 2023, total_km: 3100, status: 'attivo' },
    { plate: 'ZX654CV', model: 'Volkswagen Crafter', year: 2021, total_km: 9800, status: 'attivo' },
    { plate: 'BN765FG', model: 'Opel Movano', year: 2020, total_km: 14300, status: 'attivo' },
    { plate: 'HJ432KL', model: 'Nissan NV400', year: 2019, total_km: 22000, status: 'manutenzione' },
  ];

  for (const vData of vehicles) {
    await prisma.vehicle.upsert({
      where: { plate: vData.plate },
      update: {},
      create: {
        plate: vData.plate,
        model: vData.model,
        year: vData.year,
        total_km: vData.total_km,
        status: vData.status,
      },
    });
  }

  console.log('✅ Vehicles created');

  // --- Parcels (almeno 40) ---
  const parcelStatuses = ['PENDING', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED'];
  const parcels = Array.from({ length: 40 }).map((_, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const status = parcelStatuses[idx % parcelStatuses.length];
    return {
      code: `PKG-${num}`,
      description: `Pacco ${num}`,
      weight: 1 + (idx % 10),
      dimensions: '40x30x20',
      quantity: 1,
      status,
      senderName: `Mittente ${num}`,
      senderPhone: `+39 3200000${num}`,
      senderAddress: `Via Mittente ${num}`,
      senderCity: 'Milano',
      senderProvince: 'MI',
      senderZip: '20100',
      recipientName: `Destinatario ${num}`,
      recipientPhone: `+39 3300000${num}`,
      recipientAddress: `Via Destinatario ${num}`,
      recipientCity: idx % 2 === 0 ? 'Torino' : 'Roma',
      recipientProvince: idx % 2 === 0 ? 'TO' : 'RM',
      recipientZip: idx % 2 === 0 ? '10100' : '00100',
    };
  });

  for (const parcel of parcels) {
    await prisma.parcel.upsert({
      where: { code: parcel.code },
      update: {},
      create: parcel,
    });
  }

  console.log('✅ 40 pacchi creati');

  // --- Recupera driver e veicoli per le rotte ---
  const allDrivers = await prisma.user.findMany({
    where: { role: { name: 'Driver' } },
    select: { id: true, name: true, surname: true },
  });
  const allVehicles = await prisma.vehicle.findMany({ select: { id: true, plate: true } });

  // --- Assegna veicoli ai driver (1 a 1) ---
  for (let i = 0; i < Math.min(allDrivers.length, allVehicles.length); i++) {
    await prisma.vehicle.update({
      where: { id: allVehicles[i].id },
      data: { assignedUserId: allDrivers[i].id },
    });
  }
  console.log('✅ Veicoli assegnati ai driver');

  // --- Routes con waybill e pacchi assegnati ---
  const routeDefs = [
    { origin: 'Milano', destination: 'Torino', status: 'completed', dIdx: 0, vIdx: 0, parcelStart: 0, parcelCount: 5, daysAgo: 6 },
    { origin: 'Milano', destination: 'Roma',   status: 'completed', dIdx: 1, vIdx: 1, parcelStart: 5, parcelCount: 5, daysAgo: 5 },
    { origin: 'Milano', destination: 'Como',   status: 'completed', dIdx: 2, vIdx: 2, parcelStart: 10, parcelCount: 4, daysAgo: 4 },
    { origin: 'Milano', destination: 'Brescia',status: 'completed', dIdx: 0, vIdx: 0, parcelStart: 14, parcelCount: 5, daysAgo: 3 },
    { origin: 'Milano', destination: 'Varese', status: 'completed', dIdx: 1, vIdx: 3, parcelStart: 19, parcelCount: 4, daysAgo: 2 },
    { origin: 'Milano', destination: 'Bergamo',status: 'in_transit',dIdx: 2, vIdx: 4, parcelStart: 23, parcelCount: 3, daysAgo: 1 },
    { origin: 'Milano', destination: 'Pavia',  status: 'assigned',  dIdx: 0, vIdx: 0, parcelStart: 26, parcelCount: 4, daysAgo: 0 },
    { origin: 'Milano', destination: 'Monza',  status: 'planned',   dIdx: null, vIdx: null, parcelStart: 30, parcelCount: 3, daysAgo: 0 },
  ];

  const allParcels = await prisma.parcel.findMany({ orderBy: { id: 'asc' }, select: { id: true } });

  for (const rd of routeDefs) {
    const depDate = new Date();
    depDate.setDate(depDate.getDate() - rd.daysAgo);
    depDate.setHours(8, 0, 0, 0);
    const arrDate = new Date(depDate);
    arrDate.setHours(depDate.getHours() + 4);

    const driverId = rd.dIdx !== null ? allDrivers[rd.dIdx % allDrivers.length]?.id : null;
    const vehicleId = rd.vIdx !== null ? allVehicles[rd.vIdx % allVehicles.length]?.id : null;

    const route = await prisma.route.create({
      data: {
        name: `RT-${rd.origin}-${rd.destination}-${depDate.toISOString().slice(0,10)}`,
        origin: rd.origin,
        destination: rd.destination,
        status: rd.status,
        departure_time: depDate,
        arrival_time: arrDate,
        driverId,
        vehicleId,
      },
    });

    // Crea waybill e associa pacchi
    const parcelIds = allParcels.slice(rd.parcelStart, rd.parcelStart + rd.parcelCount).map(p => p.id);
    if (parcelIds.length > 0 && driverId) {
      const waybill = await prisma.waybill.create({
        data: {
          code: `WBL-S${route.id}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
          userId: driverId,
          routeId: route.id,
        },
      });

      const parcelStatus = rd.status === 'completed' ? 'DELIVERED' : rd.status === 'in_transit' ? 'IN_TRANSIT' : 'ASSIGNED';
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
  console.log('✅ 8 rotte con waybill e pacchi create');

  // --- Refuels (rifornimenti) ---
  const refuelData = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    for (let v = 0; v < 3; v++) {
      refuelData.push({
        vehicleId: allVehicles[v % allVehicles.length].id,
        date: d,
        liters: 35 + Math.round(Math.random() * 30),
        cost: 55 + Math.round(Math.random() * 40),
      });
    }
  }
  await prisma.refuel.createMany({ data: refuelData });
  console.log(`✅ ${refuelData.length} rifornimenti creati`);

  // --- Maintenance (manutenzioni) ---
  const maintenanceTypes = [
    { description: 'Cambio olio', cost: 45, workshop: 'Officina Rossi' },
    { description: 'Revisione', cost: 120, workshop: 'AutoCenter' },
    { description: 'Cambio gomme', cost: 280, workshop: 'Gommista Bianchi' },
    { description: 'Tagliando', cost: 180, workshop: 'Officina Rossi' },
    { description: 'Sostituzione freni', cost: 210, workshop: 'BrakeService' },
    { description: 'Sostituzione batteria', cost: 95, workshop: 'AutoCenter' },
  ];
  const maintenanceData = [];
  for (let i = 0; i < maintenanceTypes.length; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (i * 15 + 5)); // scaglionati ogni ~15 giorni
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

  // --- Fines (multe) ---
  const fineReasons = ['Eccesso velocità', 'Divieto di sosta', 'ZTL non autorizzata', 'Mancata revisione'];
  const fineData = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (i * 10 + 2));
    fineData.push({
      vehicleId: allVehicles[i % allVehicles.length].id,
      date: d,
      amount: 50 + Math.round(Math.random() * 200),
      reason: fineReasons[i % fineReasons.length],
      paid: i < 2, // prime 2 pagate
    });
  }
  await prisma.fine.createMany({ data: fineData });
  console.log(`✅ ${fineData.length} multe create`);

  console.log('✅ Seeding completato!');
}

main()
  .catch((e) => {
    console.error('Errore durante il seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });