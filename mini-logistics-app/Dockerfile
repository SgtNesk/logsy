# Build phase
FROM node:18 AS build
WORKDIR /app

COPY package*.json ./
RUN npm install

# Copia anche il file .env
COPY . .

# ⛳ Il valore verrà letto in build-time da Vite
RUN npm run build

# Serve con nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
