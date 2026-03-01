# ── Stage 1: Build frontend (mini-logistics-app) ──
FROM node:20-alpine AS build-frontend
WORKDIR /app
COPY mini-logistics-app/package*.json ./
RUN npm install --legacy-peer-deps
COPY mini-logistics-app/ .
RUN npm run build

# ── Stage 2: Build driver mobile ──
FROM node:18-alpine AS build-driver
WORKDIR /app
COPY driver-mobile/package*.json ./
RUN npm install
COPY driver-mobile/ .
ENV VITE_API_URL=
RUN npm run build

# ── Stage 3: Nginx gateway ──
FROM nginx:alpine

# Remove default config
RUN rm -f /etc/nginx/conf.d/default.conf

# Copy built apps into separate directories
COPY --from=build-frontend /app/dist /usr/share/nginx/html/frontend
COPY --from=build-driver   /app/dist /usr/share/nginx/html/driver

# Copy gateway nginx config
COPY gateway/nginx.conf /etc/nginx/conf.d/default.conf

# Create directories for SSL and certbot challenge
RUN mkdir -p /etc/letsencrypt /var/www/certbot

# Install openssl for self-signed cert generation on first boot
RUN apk add --no-cache openssl

# Copy entrypoint that generates dummy certs if missing
COPY gateway/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80 443

ENTRYPOINT ["/entrypoint.sh"]
