#!/bin/sh
set -e

DOMAIN="logsway.it"
CERT_PATH="/etc/letsencrypt/live/$DOMAIN"

# If real certs don't exist yet, generate self-signed dummy certs
# so nginx can start and serve the ACME challenge for certbot
if [ ! -f "$CERT_PATH/fullchain.pem" ]; then
  echo "🔐 No SSL certificate found — generating self-signed dummy for initial boot..."
  mkdir -p "$CERT_PATH"
  openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
    -keyout "$CERT_PATH/privkey.pem" \
    -out    "$CERT_PATH/fullchain.pem" \
    -subj   "/CN=$DOMAIN"
  echo "✅ Dummy cert created. Run certbot to replace with real Let's Encrypt cert."
fi

echo "🚀 Starting nginx..."
exec nginx -g "daemon off;"
