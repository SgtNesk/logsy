/**
 * Webhook Service — invia notifiche push a sistemi esterni su eventi parcel
 * Firma il payload con HMAC-SHA256 (header X-Logsy-Signature)
 */
const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const EVENTS = {
  PARCEL_CREATED: 'parcel.created',
  PARCEL_STATUS_CHANGED: 'parcel.status_changed',
  PARCEL_DELIVERED: 'parcel.delivered',
  PARCEL_FAILED: 'parcel.failed',
  SHIPMENT_CREATED: 'shipment.created',
};

/**
 * Firma il payload con HMAC-SHA256
 */
function signPayload(secret, payload) {
  return crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
}

/**
 * Invia il payload a un singolo webhook (con timeout 10s)
 */
async function deliverWebhook(webhook, event, payload) {
  const start = Date.now();
  const signature = signPayload(webhook.secret, payload);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(webhook.url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Logsy-Event': event,
        'X-Logsy-Signature': `sha256=${signature}`,
        'X-Logsy-Timestamp': new Date().toISOString(),
      },
      body: JSON.stringify({ event, data: payload, timestamp: new Date().toISOString() }),
    });
    clearTimeout(timeout);

    const duration = Date.now() - start;
    const success = res.ok;

    await prisma.webhookDelivery.create({
      data: {
        webhookId: webhook.id,
        event,
        payload: payload,
        statusCode: res.status,
        response: (await res.text()).slice(0, 500),
        success,
        duration,
      },
    });

    if (!success) {
      await prisma.webhook.update({
        where: { id: webhook.id },
        data: { failCount: { increment: 1 } },
      });
    } else {
      await prisma.webhook.update({
        where: { id: webhook.id },
        data: { lastTriggeredAt: new Date(), failCount: 0 },
      });
    }
  } catch (err) {
    const duration = Date.now() - start;
    await prisma.webhookDelivery.create({
      data: {
        webhookId: webhook.id,
        event,
        payload: payload,
        statusCode: null,
        response: err.message?.slice(0, 500),
        success: false,
        duration,
      },
    });
    await prisma.webhook.update({
      where: { id: webhook.id },
      data: { failCount: { increment: 1 } },
    });
  }
}

/**
 * Dispatch evento a tutti i webhook attivi che sottoscrivono quell'evento.
 * Non bloccante — errori singoli non propagano.
 */
async function dispatch(event, payload) {
  try {
    const hooks = await prisma.webhook.findMany({
      where: { active: true },
    });

    const matching = hooks.filter(
      (h) => h.events.includes(event) || h.events.includes('*')
    );

    if (matching.length === 0) return;

    // fire-and-forget su ogni webhook
    for (const hook of matching) {
      deliverWebhook(hook, event, payload).catch(() => {});
    }
  } catch (err) {
    console.error('[WebhookService] dispatch error:', err.message);
  }
}

module.exports = { dispatch, EVENTS };
