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