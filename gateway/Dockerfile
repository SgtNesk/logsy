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

# ── Stage 3: Nginx gateway (HTTP only) ──
FROM nginx:alpine

RUN rm -f /etc/nginx/conf.d/default.conf

COPY --from=build-frontend /app/dist /usr/share/nginx/html/frontend
COPY --from=build-driver   /app/dist /usr/share/nginx/html/driver

COPY gateway/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
