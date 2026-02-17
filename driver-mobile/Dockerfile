FROM node:18-alpine as build

WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies  
RUN npm install

# Copy source code
COPY . .

# VITE_API_URL vuoto = URL relativi, nginx fa il proxy verso api:3000
ENV VITE_API_URL=
RUN npm run build

# Production stage
FROM nginx:alpine

RUN mkdir -p /usr/share/nginx/html

COPY --from=build /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 3001

CMD ["nginx", "-g", "daemon off;"]
