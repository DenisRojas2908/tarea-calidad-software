# Multi-stage build para optimizar tamaño de imagen

# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./
COPY prisma ./prisma/

# Instalar dependencias (incluyendo dev dependencies para build)
RUN npm install

# Copiar código fuente
COPY . .

# Generar Prisma Client
RUN npm run prisma:generate

# Compilar TypeScript
RUN npm run build

# Stage 2: Production
FROM node:18-alpine

WORKDIR /app

# Instalar dumb-init y openssl para Prisma
RUN apk add --no-cache dumb-init openssl

# Copiar archivos de dependencias
COPY package*.json ./
COPY prisma ./prisma/

# Instalar solo dependencias de producción
RUN npm install --only=production

# Copiar Prisma Client generado desde builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Copiar código compilado desde builder
COPY --from=builder /app/dist ./dist

# Copiar script de entrada
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

# Crear directorio para logs y ajustar permisos
RUN mkdir -p logs && \
    chown -R node:node /app

# Cambiar a usuario no-root
USER node

# Exponer puerto
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Usar dumb-init para manejar señales
ENTRYPOINT ["dumb-init", "--"]

# Ejecutar script de entrada
CMD ["./docker-entrypoint.sh"]
