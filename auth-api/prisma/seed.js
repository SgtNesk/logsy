const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Avvio seeding...");

  // Ruoli
  const existingRoles = await prisma.role.findMany();
  if (existingRoles.length === 0) {
    await prisma.role.createMany({
      data: [
        { id: 1, name: 'admin' },
        { id: 2, name: 'driver' },
        { id: 3, name: 'operator' },
      ],
    });
  }

  // Permessi
  const permissions = [
    'manage_users',
    'manage_vehicles',
    'view_routes',
    'edit_parcels',
  ];

  for (const name of permissions) {
    await prisma.permission.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // Collega permessi ad admin
  const adminPermissions = await prisma.rolePermission.findMany({ where: { roleId: 1 } });
  if (adminPermissions.length === 0) {
    const allPermissions = await prisma.permission.findMany();
    for (const p of allPermissions) {
      await prisma.rolePermission.create({
        data: {
          roleId: 1,
          permissionId: p.id,
        },
      });
    }
  }

  // Admin users
  const admins = [
    { email: 'admin@root.com', name: 'Mario', surname: 'Rossi' },
    { email: 'admin2@root.com', name: 'Lucia', surname: 'Verdi' },
  ];

  for (const user of admins) {
    const exists = await prisma.user.findUnique({ where: { email: user.email } });
    if (!exists) {
      const hashed = await bcrypt.hash('admin123', 10);
      await prisma.user.create({
        data: {
          email: user.email,
          name: user.name,
          surname: user.surname,
          password: hashed,
          roleId: 1,
        },
      });
    }
  }

  // Veicoli (mock)
  const vehiclesCount = await prisma.vehicle.count();
  if (vehiclesCount < 5) {
    for (let i = 1; i <= 5; i++) {
      await prisma.vehicle.upsert({
        where: { plate: `TEST00${i}` },
        update: {},
        create: {
          model: `Modello ${i}`,
          plate: `TEST00${i}`,
          year: 2020 + i,
          total_km: 10000 * i,
          status: 'attivo',
        },
      });
    }
  }

  // Pacchi (mock)
  const parcelsCount = await prisma.parcel.count();
  if (parcelsCount < 10) {
    for (let i = 1; i <= 10; i++) {
      await prisma.parcel.upsert({
        where: { code: `PKG${i.toString().padStart(3, '0')}` },
        update: {},
        create: {
          code: `PKG${i.toString().padStart(3, '0')}`,
          description: `Pacco numero ${i}`,
          weight: 2.5 + i,
          dimensions: `30x20x${10 + i}cm`,
          quantity: 1,
          status: 'Ground',
          senderName: `Mittente ${i}`,
          senderPhone: `33300000${i}`,
          senderAddress: `Via Mittente ${i}, Città`,
          recipientName: `Destinatario ${i}`,
          recipientPhone: `33399999${i}`,
          recipientAddress: `Via Destinatario ${i}, Città`
        },
      });
    }
  }

  console.log("✅ Seeding completato con admin, veicoli e pacchi.");
}

main()
  .catch((e) => {
    console.error("❌ Errore durante seeding:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
