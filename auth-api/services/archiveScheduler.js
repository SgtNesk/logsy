/**
 * Archive Scheduler — Auto-archivia pacchi DELIVERED da più di 5 giorni.
 * Eseguito ogni notte alle 02:00.
 */
const cron = require('node-cron');
const prisma = require('../lib/prisma');
const { logger } = require('../middleware/logger');

const DEFAULT_DAYS_OLD = 5;

async function autoArchiveParcels(daysOld = DEFAULT_DAYS_OLD) {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysOld);

    const eligibleParcels = await prisma.parcel.findMany({
      where: { status: 'DELIVERED', deliveredAt: { lte: cutoff } },
      include: {
        waybill: {
          include: {
            route: { select: { name: true } },
            user: { select: { name: true, surname: true } },
          },
        },
      },
    });

    if (eligibleParcels.length === 0) {
      return 0;
    }

    let archivedCount = 0;
    for (const p of eligibleParcels) {
      try {
        await prisma.archivedParcel.create({
          data: {
            originalParcelId: p.id,
            code: p.code,
            description: p.description,
            senderName: p.senderName,
            senderAddress: p.senderAddress,
            senderCity: p.senderCity,
            recipientName: p.recipientName,
            recipientAddress: p.recipientAddress,
            recipientCity: p.recipientCity,
            recipientProvince: p.recipientProvince,
            numeroTracking: p.numeroTracking,
            corriere: p.corriere,
            status: p.status,
            createdAt: p.createdAt,
            deliveredAt: p.deliveredAt,
            fullData: JSON.parse(JSON.stringify(p)),
            signatureUrl: p.signatureUrl,
            proofPhotoUrl: p.proofPhotoUrl,
            deliveryLocation: p.deliveryLocation,
            routeName: p.waybill?.route?.name || null,
            driverName: p.waybill?.user ? `${p.waybill.user.name} ${p.waybill.user.surname}` : null,
          },
        });
        archivedCount++;
      } catch (err) {
        // Skip duplicates (pacco già archiviato)
        if (err.code !== 'P2002') {
          logger.error(`[ArchiveScheduler] Error archiving parcel ${p.id}`, { error: err.message });
        }
      }
    }

    if (archivedCount > 0) {
      await prisma.parcel.updateMany({
        where: { id: { in: eligibleParcels.map(p => p.id) } },
        data: { status: 'ARCHIVED' },
      });
    }

    return archivedCount;
  } catch (err) {
    logger.error('[ArchiveScheduler] Auto-archive error', { error: err.message, stack: err.stack });
    return 0;
  }
}

let archiveTask = null;

function startArchiveScheduler() {
  // Ogni notte alle 02:00
  archiveTask = cron.schedule('0 2 * * *', async () => {
    logger.info('[ArchiveScheduler] Auto-archive started');
    const count = await autoArchiveParcels();
    if (count > 0) {
      logger.info(`[ArchiveScheduler] Archived ${count} parcels (delivered > ${DEFAULT_DAYS_OLD} days)`);
    } else {
      logger.info('[ArchiveScheduler] No parcels to archive');
    }
  });

  logger.info(`[ArchiveScheduler] Started — runs daily at 02:00 (archives DELIVERED > ${DEFAULT_DAYS_OLD} days)`);
}

function stopArchiveScheduler() {
  if (archiveTask) {
    archiveTask.stop();
    archiveTask = null;
  }
}

module.exports = {
  startArchiveScheduler,
  stopArchiveScheduler,
  autoArchiveParcels,
};
