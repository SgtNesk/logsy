#!/bin/bash
# ─────────────────────────────────────────────────────────────
# Logsy SSL Init — Bootstrap Let's Encrypt certificates
# Run ONCE on first deploy, then certbot container handles renewal
# ─────────────────────────────────────────────────────────────
set -e

DOMAIN="logsway.it"
EMAIL="admin@logsway.it"
CERT_PATH="/etc/letsencrypt/live/$DOMAIN"

echo "══════════════════════════════════════════════"
echo "  Logsy SSL Certificate Setup"
echo "══════════════════════════════════════════════"

# Step 1: Check if real certificates already exist
if [ -f "$CERT_PATH/fullchain.pem" ] && ! openssl x509 -in "$CERT_PATH/fullchain.pem" -issuer -noout 2>/dev/null | grep -q "Fake"; then
    echo "✅ Real certificates already exist. Skipping."
    exit 0
fi

# Step 2: Create self-signed placeholder (so nginx can start)
echo "📝 Creating temporary self-signed certificate..."
mkdir -p "$CERT_PATH"
openssl req -x509 -nodes -newkey rsa:2048 \
    -days 1 \
    -keyout "$CERT_PATH/privkey.pem" \
    -out "$CERT_PATH/fullchain.pem" \
    -subj "/CN=$DOMAIN/O=Logsy/C=IT" \
    2>/dev/null
echo "✅ Temporary certificate created."

# Step 3: Start nginx in background (needs cert to boot)
echo "🔄 Starting nginx for ACME challenge..."
nginx &
NGINX_PID=$!
sleep 3

# Step 4: Request real certificate from Let's Encrypt
echo "🔐 Requesting Let's Encrypt certificate..."
certbot certonly --webroot \
    --webroot-path=/var/www/certbot \
    --email "$EMAIL" \
    --agree-tos \
    --no-eff-email \
    -d "$DOMAIN" \
    -d "www.$DOMAIN" \
    -d "app.$DOMAIN" \
    --force-renewal

# Step 5: Reload nginx with real certificate
echo "🔄 Reloading nginx with production certificate..."
nginx -s reload

echo ""
echo "══════════════════════════════════════════════"
echo "  ✅ HTTPS attivo per:"
echo "     https://$DOMAIN"
echo "     https://www.$DOMAIN"
echo "     https://app.$DOMAIN"
echo "══════════════════════════════════════════════"

# Keep nginx running in foreground
kill $NGINX_PID 2>/dev/null || true
wait $NGINX_PID 2>/dev/null || true
nginx -g "daemon off;"
