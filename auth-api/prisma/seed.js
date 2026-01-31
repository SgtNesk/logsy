const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Avvio seeding...');

  // --- Roles ---
  const rolesCount = await prisma.role.count();
  if (rolesCount === 0) {
    await prisma.role.createMany({
      data: [
        { id: 1, name: 'Admin' },
        { id: 2, name: 'Driver' },
        { id: 3, name: 'Dispatcher' },
      ],
    });
    console.log('Roles seeded');
  }

  // --- Users ---
  const usersCount = await prisma.user.count();
  if (usersCount === 0) {
    const hashedPassword = await bcrypt.hash('strongpassword123', 10);
    await prisma.user.createMany({
      data: [
        {
          id: 1,
          name: 'Admin',
          surname: 'User',
          email: 'admin@logistics.com',
          password: hashedPassword,
          roleId: 1,
        },
        {
          id: 2,
          name: 'Dispatcher',
          surname: 'User',
          email: 'dispatcher@logistics.com',
          password: hashedPassword,
          roleId: 3,
        },
        {
          id: 3,
          name: 'Driver',
          surname: 'One',
          email: 'driver1@logistics.com',
          password: hashedPassword,
          roleId: 2,
        },
        {
          id: 4,
          name: 'Marco',
          surname: 'Rossi',
          email: 'driver2@logistics.com',
          password: hashedPassword,
          roleId: 2,
        },
        {
          id: 5,
          name: 'Francesca',
          surname: 'Verdi',
          email: 'driver3@logistics.com',
          password: hashedPassword,
          roleId: 2,
        },
      ],
    });
    console.log('Users seeded');
  }

  // --- Vehicles ---
  const vehiclesCount = await prisma.vehicle.count();
  if (vehiclesCount === 0) {
    await prisma.vehicle.createMany({
      data: [
        {
          id: 1,
          plate: 'ABC123',
          model: 'Fiat Ducato',
          year: 2018,
          total_km: 150000,
          status: 'attivo',
          assignedUserId: 3,
        },
        {
          id: 2,
          plate: 'XYZ789',
          model: 'Ford Transit',
          year: 2020,
          total_km: 120000,
          status: 'attivo',
          assignedUserId: 3,
        },
        {
          id: 3,
          plate: 'LMN456',
          model: 'Mercedes Sprinter',
          year: 2019,
          total_km: 130000,
          status: 'attivo',
          assignedUserId: 3,
        },
      ],
    });
    console.log('Vehicles seeded');
  }

  // --- Routes ---
  const routesCount = await prisma.route.count();
  if (routesCount === 0) {
    await prisma.route.createMany({
      data: [
        {
          origin: 'Milano',
          destination: 'Roma',
          departure_time: new Date(),
          arrival_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          status: 'planned',
          vehicleId: 1,
          driverId: 3,
        },
        {
          origin: 'Torino',
          destination: 'Genova',
          departure_time: new Date(),
          arrival_time: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          status: 'planned',
          vehicleId: 2,
          driverId: 3,
        },
        {
          origin: 'Venezia',
          destination: 'Firenze',
          departure_time: new Date(),
          arrival_time: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          status: 'planned',
          vehicleId: 3,
          driverId: 3,
        },
      ],
    });
    console.log('Routes seeded');
  }

  // --- Parcels ---
  const parcelsCount = await prisma.parcel.count();
  if (parcelsCount === 0) {
    await prisma.parcel.createMany({
      data: [
        {
          code: 'PARC001',
          description: 'Elettronica',
          weight: 5.0,
          dimensions: '30x20x10',
          quantity: 1,
          status: 'Ground',
          senderName: 'Mario Rossi',
          senderPhone: '1234567890',
          senderAddress: 'Via Roma 1',
          senderCity: 'Milano',
          senderProvince: 'MI',
          senderZip: '20121',
          recipientName: 'Luigi Verdi',
          recipientPhone: '0987654321',
          recipientAddress: 'Via Dante 2',
          recipientCity: 'Roma',
          recipientProvince: 'RM',
          recipientZip: '00185',
        },
        {
          code: 'PARC002',
          description: 'Abbigliamento',
          weight: 2.0,
          dimensions: '40x30x5',
          quantity: 2,
          status: 'Ground',
          senderName: 'Anna Bianchi',
          senderPhone: '1122334455',
          senderAddress: 'Corso Italia 10',
          senderCity: 'Torino',
          senderProvince: 'TO',
          senderZip: '10121',
          recipientName: 'Giulia Neri',
          recipientPhone: '5544332211',
          recipientAddress: 'Via Porto 5',
          recipientCity: 'Genova',
          recipientProvince: 'GE',
          recipientZip: '16121',
        },
      ],
    });
    console.log('Parcels seeded');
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