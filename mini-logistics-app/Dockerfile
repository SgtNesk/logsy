# Build phase
FROM node:20 AS build
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies with legacy peer deps to handle any conflicts
RUN npm install --legacy-peer-deps

# Copy source code
COPY . .

# Railway passa VITE_API_URL come build arg → baked nel bundle Vite
# Lokale con Docker Compose rimane vuoto → nginx proxya verso auth_api:3000
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Production: serve with nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx.prod.conf /etc/nginx/conf.d/nginx.prod.conf

# Se VITE_API_URL era impostato (Railway/prod) usa conf senza proxy interno Docker
ARG VITE_API_URL=
RUN if [ -n "$VITE_API_URL" ]; then cp /etc/nginx/conf.d/nginx.prod.conf /etc/nginx/conf.d/default.conf; fi

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
