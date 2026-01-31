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
  const dispatcher = await prisma.role.findUniqueOrThrow({ where: { name: 'Dispatcher' } });

  // --- Users ---
  const usersCount = await prisma.user.count();
  if (usersCount === 0) {
    const hashedAdmin = await bcrypt.hash('strongpassword123', 10);
    const hashedEmployee = await bcrypt.hash('employee123', 10);

    const employees = [
      { name: 'Marco', surname: 'Rossi', email: 'marco@logsy.it', roleId: driver.id },
      { name: 'Luca', surname: 'Bianchi', email: 'luca@logsy.it', roleId: driver.id },
      { name: 'Francesca', surname: 'Verdi', email: 'francesca@logsy.it', roleId: driver.id },
      { name: 'Giulia', surname: 'Neri', email: 'giulia@logsy.it', roleId: driver.id },
      { name: 'Paolo', surname: 'Conti', email: 'paolo@logsy.it', roleId: driver.id },
      { name: 'Sara', surname: 'Galli', email: 'sara@logsy.it', roleId: driver.id },
      { name: 'Andrea', surname: 'Fontana', email: 'andrea@logsy.it', roleId: dispatcher.id },
      { name: 'Elena', surname: 'Marino', email: 'elena@logsy.it', roleId: dispatcher.id },
      { name: 'Davide', surname: 'Ricci', email: 'davide@logsy.it', roleId: dispatcher.id },
      { name: 'Chiara', surname: 'Greco', email: 'chiara@logsy.it', roleId: dispatcher.id },
    ];

    await prisma.user.createMany({
      data: [
        {
          name: 'Admin',
          surname: 'Logistics',
          email: 'admin@logistics.com',
          password: hashedAdmin,
          roleId: admin.id,
        },
        ...employees.map((u) => ({
          ...u,
          password: hashedEmployee,
        })),
      ],
      skipDuplicates: true,
    });
    console.log('✅ Users seeded');
  }

  // Get admin user for vehicle assignment
  const adminUser = await prisma.user.findFirst({ where: { email: 'admin@logistics.com' } });
  const drivers = await prisma.user.findMany({ where: { role: { name: 'Driver' } } });
  console.log('Admin user found:', adminUser ? adminUser.email : 'NOT FOUND');

  // --- Vehicles ---
  const vehiclesCount = await prisma.vehicle.count();
  console.log('Vehicles count:', vehiclesCount, 'Admin:', !!adminUser);
  if (vehiclesCount === 0) {
    const fallbackId = adminUser?.id || null;
    const models = [
      'Fiat Ducato',
      'Ford Transit',
      'Mercedes Sprinter',
      'Iveco Daily',
      'Renault Master',
      'Peugeot Boxer',
      'Citroën Jumper',
      'Volkswagen Crafter',
      'Nissan NV400',
      'Opel Movano',
    ];
    const plates = [
      'AB123CD', 'XY789ZW', 'LM456NO', 'GH234IJ', 'PK567LM',
      'RT890UV', 'WX123YZ', 'CD345EF', 'MN678OP', 'QS901TU',
    ];

    const vehicles = models.map((model, idx) => ({
      plate: plates[idx],
      model,
      year: 2018 + (idx % 7),
      total_km: 3000 + idx * 1800,
      status: idx % 5 === 0 ? 'manutenzione' : 'attivo',
      assignedUserId: drivers[idx % Math.max(drivers.length, 1)]?.id || fallbackId,
    }));

    await prisma.vehicle.createMany({
      data: vehicles,
      skipDuplicates: true,
    });
    console.log('✅ Vehicles seeded');
  }

  // --- Routes ---
  const routesCount = await prisma.route.count();
  if (routesCount === 0) {
    const vehicles = await prisma.vehicle.findMany();
    const cities = [
      'Milano', 'Roma', 'Torino', 'Genova', 'Bologna',
      'Firenze', 'Venezia', 'Napoli', 'Bari', 'Palermo',
    ];

    if (vehicles.length > 0 && drivers.length > 0) {
      const routes = vehicles.slice(0, 6).map((v, idx) => ({
        origin: cities[idx % cities.length],
        destination: cities[(idx + 3) % cities.length],
        departure_time: new Date(Date.now() + idx * 6 * 60 * 60 * 1000),
        arrival_time: new Date(Date.now() + (idx * 6 + 24) * 60 * 60 * 1000),
        status: idx % 3 === 0 ? 'in_progress' : 'planned',
        vehicleId: v.id,
        driverId: drivers[idx % drivers.length].id,
      }));

      await prisma.route.createMany({
        data: routes,
        skipDuplicates: true,
      });
      console.log('✅ Routes seeded');
    }
  }

  // --- Parcels ---
  const parcelsCount = await prisma.parcel.count();
  if (parcelsCount === 0) {
    const senderCities = [
      { city: 'Milano', province: 'MI', zip: '20100' },
      { city: 'Roma', province: 'RM', zip: '00100' },
      { city: 'Torino', province: 'TO', zip: '10100' },
      { city: 'Genova', province: 'GE', zip: '16100' },
      { city: 'Bologna', province: 'BO', zip: '40100' },
    ];
    const recipientCities = [
      { city: 'Firenze', province: 'FI', zip: '50100' },
      { city: 'Venezia', province: 'VE', zip: '30100' },
      { city: 'Napoli', province: 'NA', zip: '80100' },
      { city: 'Bari', province: 'BA', zip: '70100' },
      { city: 'Palermo', province: 'PA', zip: '90100' },
    ];
    const descriptions = [
      'Elettronica',
      'Abbigliamento',
      'Libri',
      'Ricambi auto',
      'Cosmetici',
      'Alimentari',
      'Forniture ufficio',
      'Elettrodomestici',
      'Giocattoli',
      'Prodotti casa',
    ];

    const parcels = Array.from({ length: 100 }, (_, idx) => {
      const sender = senderCities[idx % senderCities.length];
      const recipient = recipientCities[idx % recipientCities.length];
      const weight = Number((1.2 + (idx % 15) * 0.4).toFixed(1));
      const quantity = (idx % 3) + 1;
      const size = 20 + (idx % 5) * 5;

      return {
        code: `PKG-2026-${String(idx + 1).padStart(3, '0')}`,
        description: descriptions[idx % descriptions.length],
        weight,
        dimensions: `${size}x${size}x${Math.max(10, size - 5)}`,
        quantity,
        status: 'PENDING',
        senderName: `Sender ${idx + 1} S.r.l.`,
        senderPhone: `+39 0${idx % 9} ${String(1000000 + idx).padStart(7, '0')}`,
        senderAddress: `Via Roma ${idx % 50 + 1}`,
        senderCity: sender.city,
        senderProvince: sender.province,
        senderZip: sender.zip,
        recipientName: `Recipient ${idx + 1}`,
        recipientPhone: `+39 3${idx % 9} ${String(2000000 + idx).padStart(7, '0')}`,
        recipientAddress: `Via Dante ${idx % 60 + 1}`,
        recipientCity: recipient.city,
        recipientProvince: recipient.province,
        recipientZip: recipient.zip,
      };
    });

    await prisma.parcel.createMany({
      data: parcels,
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