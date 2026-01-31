const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Avvio seeding...');

  // --- Roles ---
  const adminRole = await prisma.role.findUnique({ where: { name: 'Admin' } });
  const driverRole = await prisma.role.findUnique({ where: { name: 'Driver' } });
  const dispatcherRole = await prisma.role.findUnique({ where: { name: 'Dispatcher' } });

  if (!adminRole || !driverRole || !dispatcherRole) {
    await prisma.role.createMany({
      data: [
        { name: 'Admin' },
        { name: 'Driver' },
        { name: 'Dispatcher' },
      ],
      skipDuplicates: true,
    });
    console.log('✅ Roles seeded');
  }

  // Get fresh role references
  const admin = await prisma.role.findUniqueOrThrow({ where: { name: 'Admin' } });
  const driver = await prisma.role.findUniqueOrThrow({ where: { name: 'Driver' } });

  // --- Users ---
  const usersCount = await prisma.user.count();
  if (usersCount === 0) {
    const hashedAdmin = await bcrypt.hash('strongpassword123', 10);
    const hashedDriver = await bcrypt.hash('driver123', 10);
    
    await prisma.user.createMany({
      data: [
        {
          name: 'Admin',
          surname: 'Logistics',
          email: 'admin@logistics.com',
          password: hashedAdmin,
          roleId: admin.id,
        },
        {
          name: 'Marco',
          surname: 'Rossi',
          email: 'marco@logsy.it',
          password: hashedDriver,
          roleId: driver.id,
        },
        {
          name: 'Luca',
          surname: 'Bianchi',
          email: 'luca@logsy.it',
          password: hashedDriver,
          roleId: driver.id,
        },
        {
          name: 'Francesca',
          surname: 'Verdi',
          email: 'francesca@logsy.it',
          password: hashedDriver,
          roleId: driver.id,
        },
      ],
      skipDuplicates: true,
    });
    console.log('✅ Users seeded');
  }

  // Get admin user for vehicle assignment
  const adminUser = await prisma.user.findFirst({ where: { email: 'admin@logistics.com' } });
  console.log('Admin user found:', adminUser ? adminUser.email : 'NOT FOUND');

  // --- Vehicles ---
  const vehiclesCount = await prisma.vehicle.count();
  console.log('Vehicles count:', vehiclesCount, 'Admin:', !!adminUser);
  if (vehiclesCount === 0) {
    const assignedId = adminUser?.id || null;
    await prisma.vehicle.createMany({
      data: [
        {
          plate: 'AB123CD',
          model: 'Fiat Ducato',
          year: 2022,
          total_km: 5000,
          status: 'attivo',
          assignedUserId: assignedId,
        },
        {
          plate: 'XY789ZW',
          model: 'Ford Transit',
          year: 2021,
          total_km: 8000,
          status: 'attivo',
          assignedUserId: assignedId,
        },
        {
          plate: 'LM456NO',
          model: 'Mercedes Sprinter',
          year: 2020,
          total_km: 15000,
          status: 'attivo',
          assignedUserId: assignedId,
        },
      ],
      skipDuplicates: true,
    });
    console.log('✅ Vehicles seeded');
  }

  // --- Routes ---
  const routesCount = await prisma.route.count();
  if (routesCount === 0) {
    const firstVehicle = await prisma.vehicle.findFirst();
    const drivers = await prisma.user.findMany({ where: { role: { name: 'Driver' } } });
    
    if (firstVehicle && drivers.length > 0) {
      await prisma.route.createMany({
        data: [
          {
            origin: 'Milano',
            destination: 'Roma',
            departure_time: new Date(),
            arrival_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            status: 'planned',
            vehicleId: firstVehicle.id,
            driverId: drivers[0].id,
          },
          {
            origin: 'Torino',
            destination: 'Genova',
            departure_time: new Date(),
            arrival_time: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
            status: 'planned',
            vehicleId: firstVehicle.id,
            driverId: drivers[1]?.id || drivers[0].id,
          },
        ],
        skipDuplicates: true,
      });
      console.log('✅ Routes seeded');
    }
  }

  // --- Parcels ---
  const parcelsCount = await prisma.parcel.count();
  if (parcelsCount === 0) {
    await prisma.parcel.createMany({
      data: [
        {
          code: 'PKG-2026-001',
          description: 'Elettronica / Componenti',
          weight: 5.5,
          dimensions: '30x20x15',
          quantity: 1,
          status: 'PENDING',
          senderName: 'Mario Rossi S.r.l.',
          senderPhone: '+39 02 1234567',
          senderAddress: 'Via Roma 1',
          senderCity: 'Milano',
          senderProvince: 'MI',
          senderZip: '20100',
          recipientName: 'Luigi Verdi',
          recipientPhone: '+39 06 9876543',
          recipientAddress: 'Via Dante 2',
          recipientCity: 'Roma',
          recipientProvince: 'RM',
          recipientZip: '00100',
        },
        {
          code: 'PKG-2026-002',
          description: 'Abbigliamento',
          weight: 2.0,
          dimensions: '40x30x5',
          quantity: 2,
          status: 'PENDING',
          senderName: 'Fashion Store',
          senderPhone: '+39 011 1234567',
          senderAddress: 'Corso Italia 10',
          senderCity: 'Torino',
          senderProvince: 'TO',
          senderZip: '10100',
          recipientName: 'Giulia Neri',
          recipientPhone: '+39 010 5544332',
          recipientAddress: 'Via Porto 5',
          recipientCity: 'Genova',
          recipientProvince: 'GE',
          recipientZip: '16100',
        },
        {
          code: 'PKG-2026-003',
          description: 'Libri e Media',
          weight: 3.2,
          dimensions: '25x25x10',
          quantity: 1,
          status: 'PENDING',
          senderName: 'Publishing House',
          senderPhone: '+39 055 1122334',
          senderAddress: 'Via dei Servi 1',
          senderCity: 'Firenze',
          senderProvince: 'FI',
          senderZip: '50100',
          recipientName: 'Andrea Conti',
          recipientPhone: '+39 041 5544332',
          recipientAddress: 'Calle larga 22',
          recipientCity: 'Venezia',
          recipientProvince: 'VE',
          recipientZip: '30100',
        },
      ],
      skipDuplicates: true,
    });
    console.log('✅ Parcels seeded');
  }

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