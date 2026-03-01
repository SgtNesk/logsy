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

# ── Stage 3: Caddy gateway ──
FROM caddy:2-alpine

COPY --from=build-frontend /app/dist /srv/frontend
COPY --from=build-driver   /app/dist /srv/driver

COPY gateway/Caddyfile /etc/caddy/Caddyfile

EXPOSE 80 443

CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
