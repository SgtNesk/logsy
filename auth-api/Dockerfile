FROM node:18

# Set working directory
WORKDIR /app

# Copy package files first and install deps
COPY package*.json ./
COPY prisma ./prisma

# Install production deps by default; full install allowed via build-arg
ARG INSTALL_DEV=false
RUN if [ "$INSTALL_DEV" = "true" ]; then npm install; else npm install --production; fi

# Create non-root user and set ownership
RUN adduser --disabled-password --gecos "" app || true
RUN chown -R app:app /app || true

# Copy application source
COPY --chown=app:app . .

# Generate Prisma client
RUN npx prisma generate

USER app

EXPOSE 3000

# Start: apply migrations THEN seed THEN start
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node index.js"]
