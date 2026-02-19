/**
 * Webhook Service — invia notifiche push a sistemi esterni su eventi parcel
 * Firma il payload con HMAC-SHA256 (header X-Logsy-Signature)
 */
const crypto = require('crypto');
const { URL } = require('url');
const dns = require('dns');
const { promisify } = require('util');
const dnsLookup = promisify(dns.lookup);
const { logger } = require('../middleware/logger');
const prisma = require('../lib/prisma');

const EVENTS = {
  PARCEL_CREATED: 'parcel.created',
  PARCEL_STATUS_CHANGED: 'parcel.status_changed',
  PARCEL_DELIVERED: 'parcel.delivered',
  PARCEL_FAILED: 'parcel.failed',
  SHIPMENT_CREATED: 'shipment.created',
};

// ── SSRF protection ────────────────────────────────────────────────────────
const BLOCKED_HOSTS = new Set([
  'localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]',
  'metadata.google.internal', 'metadata.internal',
]);

function isPrivateIP(ip) {
  // IPv4 private/reserved ranges
  const parts = ip.split('.').map(Number);
  if (parts.length === 4) {
    if (parts[0] === 10) return true;                                    // 10.0.0.0/8
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true;              // 192.168.0.0/16
    if (parts[0] === 127) return true;                                   // 127.0.0.0/8
    if (parts[0] === 169 && parts[1] === 254) return true;              // 169.254.0.0/16 (link-local / cloud metadata)
    if (parts[0] === 0) return true;                                     // 0.0.0.0/8
  }
  // IPv6 loopback/link-local
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fd')) return true;
  return false;
}

async function validateWebhookUrl(urlString) {
  let parsed;
  try { parsed = new URL(urlString); } catch { throw new Error('URL non valido'); }

  // Only HTTPS in production
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Solo protocolli http/https sono ammessi');
  }

  // Block known dangerous hostnames
  if (BLOCKED_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error('Hostname bloccato per motivi di sicurezza');
  }

  // DNS resolution check — block private IPs (prevents DNS rebinding for initial check)
  try {
    const { address } = await dnsLookup(parsed.hostname);
    if (isPrivateIP(address)) {
      throw new Error('URL punta a un indirizzo IP privato/interno — non consentito');
    }
  } catch (err) {
    if (err.message.includes('non consentito') || err.message.includes('bloccato')) throw err;
    throw new Error(`Impossibile risolvere hostname: ${parsed.hostname}`);
  }

  return parsed;
}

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

  // Validate URL before every delivery (defends against DB tampering / DNS rebinding)
  try {
    await validateWebhookUrl(webhook.url);
  } catch (urlErr) {
    logger.warn('Webhook URL blocked (SSRF)', { webhookId: webhook.id, url: webhook.url, reason: urlErr.message });
    await prisma.webhookDelivery.create({
      data: { webhookId: webhook.id, event, payload, statusCode: null, response: `Blocked: ${urlErr.message}`, success: false, duration: 0 },
    });
    return;
  }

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
    logger.error('[WebhookService] dispatch error:', { error: err.message });
  }
}

module.exports = { dispatch, EVENTS, validateWebhookUrl };
