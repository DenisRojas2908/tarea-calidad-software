# Sistema de Cobranza de Sedapal - Docker

Guía completa para ejecutar el Sistema de Cobranza de Sedapal usando Docker Desktop.

## Requisitos Previos

- **Docker Desktop** instalado y en ejecución
- **Git** (opcional, para clonar el repositorio)
- Al menos **4GB de RAM** disponible para Docker
- Puertos **3000**, **5173**, y **5432** disponibles

## Arquitectura de Contenedores

El sistema se compone de 3 servicios Docker:

```
┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
│                 │      │                 │      │                 │
│   Frontend      │─────▶│    Backend      │─────▶│   PostgreSQL    │
│  (Nginx:80)     │      │  (Node:3000)    │      │   (Port:5432)   │
│                 │      │                 │      │                 │
└─────────────────┘      └─────────────────┘      └─────────────────┘
  Puerto: 5173             Puerto: 3000             Puerto: 5432
```

## Inicio Rápido

### 1. Clonar o navegar al proyecto

```bash
cd "C:\Dev\Clases\25-2\Calidad\Sistema cobranza - Sedapal"
```

### 2. Configurar variables de entorno (Opcional)

Si necesitas configurar Stripe u otros servicios, crea un archivo `.env` en la raíz:

```bash
# Windows (PowerShell)
echo "STRIPE_SECRET_KEY=sk_test_tu_clave_aqui" > .env
echo "STRIPE_PUBLISHABLE_KEY=pk_test_tu_clave_aqui" >> .env

# O copia el archivo de ejemplo
cp backend\.env.example .env
```

Para desarrollo local básico, NO es necesario crear el archivo `.env`, el docker-compose ya tiene valores por defecto.

### 3. Levantar todos los servicios

```bash
docker-compose up --build
```

Este comando:
- Construye las imágenes Docker (primera vez puede tardar 5-10 minutos)
- Inicia PostgreSQL
- Ejecuta las migraciones de Prisma automáticamente
- Inicia el backend API
- Inicia el frontend

### 4. Acceder a la aplicación

Una vez que veas el mensaje:
```
scs-backend    | ======================================
scs-backend    | Iniciando servidor...
scs-backend    | ======================================
scs-frontend   | /docker-entrypoint.sh: Configuration complete; ready for start up
```

Abre tu navegador en:

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **API Health Check**: http://localhost:3000/health

## Comandos Útiles

### Ver logs en tiempo real

```bash
# Todos los servicios
docker-compose logs -f

# Solo backend
docker-compose logs -f backend

# Solo frontend
docker-compose logs -f frontend

# Solo base de datos
docker-compose logs -f postgres
```

### Detener los servicios

```bash
# Detener (conserva los datos)
docker-compose stop

# Detener y eliminar contenedores (conserva volúmenes)
docker-compose down

# Detener, eliminar contenedores Y volúmenes (limpieza completa)
docker-compose down -v
```

### Reiniciar un servicio específico

```bash
docker-compose restart backend
docker-compose restart frontend
```

### Reconstruir después de cambios en el código

```bash
# Reconstruir solo backend
docker-compose up --build -d backend

# Reconstruir solo frontend
docker-compose up --build -d frontend

# Reconstruir todo
docker-compose up --build
```

### Ejecutar comandos dentro de los contenedores

```bash
# Acceder al shell del backend
docker-compose exec backend sh

# Acceder al shell de PostgreSQL
docker-compose exec postgres psql -U scs_user -d scs_db

# Ejecutar migraciones manualmente
docker-compose exec backend npx prisma migrate deploy

# Ver estado de migraciones
docker-compose exec backend npx prisma migrate status
```

## Gestión de Base de Datos

### Ver datos en PostgreSQL

```bash
# Conectar a PostgreSQL
docker-compose exec postgres psql -U scs_user -d scs_db

# Dentro de psql:
\dt              # Listar tablas
\d "User"        # Describir tabla User
SELECT * FROM "User";
\q               # Salir
```

### Reset completo de la base de datos

```bash
# Detener servicios
docker-compose down

# Eliminar volumen de PostgreSQL
docker volume rm scs-postgres-data

# Levantar de nuevo (creará BD desde cero)
docker-compose up --build
```

### Backup de la base de datos

```bash
# Crear backup
docker-compose exec postgres pg_dump -U scs_user scs_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Restaurar backup
docker-compose exec -T postgres psql -U scs_user -d scs_db < backup_20250109_120000.sql
```

## Solución de Problemas

### Error: Puerto ya en uso

Si ves errores como `port is already allocated`:

```bash
# Verificar qué está usando el puerto
netstat -ano | findstr :3000
netstat -ano | findstr :5173
netstat -ano | findstr :5432

# Detener el proceso o cambiar el puerto en docker-compose.yml
```

### Backend no se conecta a PostgreSQL

```bash
# Verificar que PostgreSQL esté corriendo
docker-compose ps

# Ver logs de PostgreSQL
docker-compose logs postgres

# Reiniciar servicios
docker-compose restart postgres
docker-compose restart backend
```

### Frontend no se conecta al Backend

Verifica que `VITE_API_URL` apunte correctamente:

```bash
# En docker-compose.yml, sección frontend > build > args
VITE_API_URL: http://localhost:3000/api/v1
```

Si cambias esto, reconstruye:
```bash
docker-compose up --build frontend
```

### Limpiar todo (reset completo)

```bash
# Detener y eliminar todo
docker-compose down -v

# Eliminar imágenes construidas
docker rmi scs-backend scs-frontend

# Limpiar sistema Docker (opcional, libera espacio)
docker system prune -a

# Reconstruir desde cero
docker-compose up --build
```

### Ver estado de salud de los servicios

```bash
docker-compose ps
```

Deberías ver algo como:
```
NAME            STATUS                    PORTS
scs-backend     Up (healthy)              0.0.0.0:3000->3000/tcp
scs-frontend    Up (healthy)              0.0.0.0:5173->80/tcp
scs-postgres    Up (healthy)              0.0.0.0:5432->5432/tcp
```

## Configuración Avanzada

### Variables de Entorno Personalizadas

Crea un archivo `.env` en la raíz del proyecto:

```env
# Stripe Real (no sandbox)
STRIPE_SECRET_KEY=sk_live_tu_clave_real
STRIPE_PUBLISHABLE_KEY=pk_live_tu_clave_real

# Cambiar puerto del frontend
FRONTEND_PORT=8080

# Cambiar puerto del backend
BACKEND_PORT=4000
```

Luego modifica `docker-compose.yml` para usar estas variables:

```yaml
services:
  backend:
    ports:
      - "${BACKEND_PORT:-3000}:3000"

  frontend:
    ports:
      - "${FRONTEND_PORT:-5173}:80"
```

### Modo Producción

Para simular producción localmente:

```yaml
# En docker-compose.yml, sección backend
environment:
  NODE_ENV: production
  LOG_LEVEL: warn
```

### Ejecutar el Dunning Job manualmente

```bash
# Conectar al contenedor
docker-compose exec backend sh

# Ejecutar el job
node -e "require('./dist/jobs/dunning.job.js').dunningBatchJob()"
```

## Datos de Prueba

### Crear usuario de prueba

```bash
# POST http://localhost:3000/api/v1/auth/register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@sedapal.com",
    "password": "password123",
    "firstName": "Juan",
    "lastName": "Pérez",
    "documentNumber": "12345678"
  }'
```

### Tarjetas de prueba (Stripe Sandbox)

```
Éxito:              4242 4242 4242 4242
Fondos Insuficientes: 4000 0000 0000 9995
Tarjeta Expirada:   4000 0000 0000 0069
CVV Incorrecto:     4000 0000 0000 0127
```

CVV: Cualquier 3 dígitos
Fecha: Cualquier fecha futura

## Estructura de Volúmenes

Los datos persisten en volúmenes Docker:

```bash
# Listar volúmenes
docker volume ls

# Inspeccionar volumen de PostgreSQL
docker volume inspect scs-postgres-data

# Ver tamaño de volúmenes
docker system df -v
```

## Monitoreo

### Ver recursos consumidos

```bash
# CPU, memoria, I/O en tiempo real
docker stats
```

### Ver logs con timestamps

```bash
docker-compose logs -f --timestamps backend
```

## Desarrollo Local

Si quieres desarrollar sin reconstruir constantemente:

### Backend con hot-reload

```bash
# Comentar backend en docker-compose.yml y ejecutar localmente:
cd backend
npm install
cp .env.example .env
# Editar .env para usar localhost:5432
npm run dev
```

### Frontend con hot-reload

```bash
# Comentar frontend en docker-compose.yml y ejecutar localmente:
cd frontend
npm install
echo "VITE_API_URL=http://localhost:3000/api/v1" > .env
npm run dev
```

## Seguridad

En desarrollo local:
- Las contraseñas están en texto plano en docker-compose.yml (OK para desarrollo)
- El JWT_SECRET es simple (cambiar en producción)
- Los puertos están expuestos al host (OK para desarrollo)

Para producción:
- Usar Docker Secrets o variables de entorno externas
- Cambiar todos los secretos
- Implementar HTTPS
- Usar redes privadas

## Ayuda Adicional

Si encuentras problemas:

1. Revisa los logs: `docker-compose logs`
2. Verifica el estado: `docker-compose ps`
3. Consulta el README.md principal del proyecto
4. Revisa la documentación de Docker: https://docs.docker.com

## Detener y Limpiar

Al finalizar tu sesión de desarrollo:

```bash
# Opción 1: Solo detener (rápido inicio la próxima vez)
docker-compose stop

# Opción 2: Detener y limpiar contenedores (conserva datos)
docker-compose down

# Opción 3: Limpieza completa (elimina todo)
docker-compose down -v
docker rmi scs-backend scs-frontend
```
