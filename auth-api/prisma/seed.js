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

  // --- Vehicles ---
  const vehicles = [
    { plate: 'AB123CD', model: 'Fiat Ducato', year: 2020, total_km: 15000, status: 'attivo' },
    { plate: 'XY789ZW', model: 'Ford Transit', year: 2021, total_km: 8500, status: 'attivo' },
    { plate: 'LM456NO', model: 'Mercedes Sprinter', year: 2019, total_km: 25000, status: 'attivo' },
    { plate: 'GH234IJ', model: 'Iveco Daily', year: 2020, total_km: 12000, status: 'manutenzione' },
    { plate: 'PK567LM', model: 'Renault Master', year: 2021, total_km: 6500, status: 'attivo' },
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