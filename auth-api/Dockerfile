FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma

ARG INSTALL_DEV=false
RUN if [ "$INSTALL_DEV" = "true" ]; then npm install; else npm install --production; fi

COPY . .

# Regenerate Prisma client to ensure it matches the final schema
RUN npx prisma generate

# Create uploads directory owned by node user
RUN mkdir -p /app/uploads && chown -R node:node /app

# Run as non-root user (node user is built into node:alpine images)
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$RUN_SEED\" = 'true' ] || [ \"$RUN_SEED\" = 'minimal' ]; then npx prisma db seed; fi && node index.js"]
