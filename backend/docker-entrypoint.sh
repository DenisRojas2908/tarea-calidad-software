#!/bin/sh
set -e

echo "======================================"
echo "Sistema de Cobranza de Sedapal - Backend"
echo "======================================"

# Función para esperar a que PostgreSQL esté listo
wait_for_postgres() {
  echo "Esperando a que PostgreSQL esté listo..."

  # Extraer host y puerto de DATABASE_URL
  DB_HOST="postgres"
  DB_PORT="5432"

  until nc -z $DB_HOST $DB_PORT 2>/dev/null; do
    echo "PostgreSQL no está listo - esperando..."
    sleep 2
  done

  # Esperar 2 segundos adicionales para asegurar que PostgreSQL esté completamente inicializado
  sleep 2

  echo "✓ PostgreSQL está listo!"
}

# Esperar a PostgreSQL
wait_for_postgres

# Ejecutar migraciones de Prisma
echo "Ejecutando migraciones de base de datos..."
npx prisma migrate deploy

# Verificar si las migraciones fueron exitosas
if [ $? -eq 0 ]; then
  echo "✓ Migraciones completadas exitosamente"
else
  echo "✗ Error al ejecutar migraciones"
  exit 1
fi

# Opcional: Seed de datos iniciales (descomentar si tienes un seed script)
# echo "Ejecutando seed de datos iniciales..."
# npx prisma db seed

echo "======================================"
echo "Iniciando servidor..."
echo "======================================"

# Iniciar la aplicación
exec node dist/app.js
