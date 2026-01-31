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
    const hashedAdmin = await bcrypt.hash('admin123', 10);
    const hashedDriver = await bcrypt.hash('driver123', 10);
    
    await prisma.user.createMany({
      data: [
        {
          name: 'Admin',
          surname: 'Logsy',
          email: 'admin@logsy.it',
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
  const adminUser = await prisma.user.findFirst({ where: { email: 'admin@logsy.it' } });

  // --- Vehicles ---
  const vehiclesCount = await prisma.vehicle.count();
  if (vehiclesCount === 0 && adminUser) {
    await prisma.vehicle.createMany({
      data: [
        {
          plate: 'AB123CD',
          model: 'Fiat Ducato',
          year: 2022,
          total_km: 5000,
          status: 'attivo',
          assigned_user_id: adminUser.id,
        },
        {
          plate: 'XY789ZW',
          model: 'Ford Transit',
          year: 2021,
          total_km: 8000,
          status: 'attivo',
          assigned_user_id: adminUser.id,
        },
        {
          plate: 'LM456NO',
          model: 'Mercedes Sprinter',
          year: 2020,
          total_km: 15000,
          status: 'attivo',
          assigned_user_id: adminUser.id,
        },
      ],
      skipDuplicates: true,
    });
    console.log('✅ Vehicles seeded');
  }

  // --- Routes ---
  const routesCount = await prisma.route.count();
  if (routesCount === 0 && adminUser) {
    const firstVehicle = await prisma.vehicle.findFirst();
    
    if (firstVehicle) {
      await prisma.route.createMany({
        data: [
          {
            origin: 'Milano',
            destination: 'Roma',
            departure_time: new Date(),
            arrival_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            status: 'PLANNED',
            vehicle_id: firstVehicle.id,
            driver_id: adminUser.id,
          },
          {
            origin: 'Torino',
            destination: 'Genova',
            departure_time: new Date(),
            arrival_time: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
            status: 'PLANNED',
            vehicle_id: firstVehicle.id,
            driver_id: adminUser.id,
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
          sender_name: 'Mario Rossi S.r.l.',
          sender_phone: '+39 02 1234567',
          sender_address: 'Via Roma 1',
          sender_city: 'Milano',
          sender_province: 'MI',
          sender_zip: '20100',
          recipient_name: 'Luigi Verdi',
          recipient_phone: '+39 06 9876543',
          recipient_address: 'Via Dante 2',
          recipient_city: 'Roma',
          recipient_province: 'RM',
          recipient_zip: '00100',
        },
        {
          code: 'PKG-2026-002',
          description: 'Abbigliamento',
          weight: 2.0,
          dimensions: '40x30x5',
          quantity: 2,
          status: 'PENDING',
          sender_name: 'Fashion Store',
          sender_phone: '+39 011 1234567',
          sender_address: 'Corso Italia 10',
          sender_city: 'Torino',
          sender_province: 'TO',
          sender_zip: '10100',
          recipient_name: 'Giulia Neri',
          recipient_phone: '+39 010 5544332',
          recipient_address: 'Via Porto 5',
          recipient_city: 'Genova',
          recipient_province: 'GE',
          recipient_zip: '16100',
        },
        {
          code: 'PKG-2026-003',
          description: 'Libri e Media',
          weight: 3.2,
          dimensions: '25x25x10',
          quantity: 1,
          status: 'PENDING',
          sender_name: 'Publishing House',
          sender_phone: '+39 055 1122334',
          sender_address: 'Via dei Servi 1',
          sender_city: 'Firenze',
          sender_province: 'FI',
          sender_zip: '50100',
          recipient_name: 'Andrea Conti',
          recipient_phone: '+39 041 5544332',
          recipient_address: 'Calle larga 22',
          recipient_city: 'Venezia',
          recipient_province: 'VE',
          recipient_zip: '30100',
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