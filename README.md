# Sistema de Cobranza de Sedapal (SCS)

Sistema centralizado y automatizado de gestión de cobranza para Sedapal, desplegado en Render.

## 📋 Descripción del Proyecto

Este sistema implementa la especificación funcional completa del "Sistema de Cobranza de Sedapal" basado en el documento de Historias de Usuario (HU). El sistema está diseñado para:

1. **Maximizar la Eficiencia de Recaudación**: Automatizar el ciclo de cobranza, reducir morosidad y optimizar el flujo de caja
2. **Incrementar la Satisfacción del Cliente**: Facilitar el pago mediante múltiples canales y ofrecer flexibilidad proactiva

## 🏗️ Arquitectura del Sistema

### Stack Tecnológico

**Backend:**
- Node.js + Express + TypeScript
- Prisma ORM
- PostgreSQL
- JWT Authentication
- Stripe (Sandbox) para pagos
- Node-cron para procesos batch

**Frontend:**
- React 18
- Vite
- TypeScript
- TailwindCSS
- Zustand (state management)
- Axios
- React Router DOM

**Deploy:**
- Render (Web Services + PostgreSQL + Cron Jobs)

### Módulos Implementados

#### 1. Módulo de Gestión de Pagos (PAG)
- ✅ HU-PAG-001: Procesar Pago Multicanal (Web/App)
- ✅ HU-PAG-002: Integrar Pasarela Bancos (Stripe sandbox)
- ✅ HU-PAG-003: Integrar Billeteras Digitales (Mock - Yape/Plin)
- ✅ HU-PAG-004: Registrar Pago Manual
- ✅ HU-PAG-005: Aplicar Pago y Conciliar
- ✅ HU-PAG-006: Configurar Pago Automático

#### 2. Módulo de Portal Cliente (AUT)
- ✅ HU-AUT-001: Consultar Deuda Pendiente
- ✅ HU-AUT-002: Ver Historial de Facturas
- ✅ HU-AUT-003: Ver Historial de Pagos
- ✅ HU-AUT-004: Gestionar Métodos de Pago (tokenización PCI DSS)
- ✅ HU-AUT-005: Registrar Reclamo
- ✅ HU-AUT-006: Ver Notificaciones

#### 3. Módulo de Gestión de Morosidad (MOR)
- ✅ HU-MOR-001: Ejecutar Proceso Dunning (Batch automático diario)
- ✅ HU-MOR-002: Aplicar Cargo por Mora (30 días)
- ✅ HU-MOR-003: Generar Notificación de Morosidad
- ✅ HU-MOR-004: Generar Aviso de Corte (60 días)
- ✅ HU-MOR-005: Enviar Orden de Corte
- ✅ HU-MOR-006: Enviar Orden de Reconexión
- ✅ HU-MOR-007: Suspender Proceso (por reclamo/convenio)

#### 4. Módulo de Integración (INT)
- ✅ HU-INT-001: API Recibir Datos de Facturación (OAuth 2.0)
- ✅ HU-INT-003: API Recibir Estado de Reclamo

#### 5. Módulo de Admin/Reportes (ADM)
- ✅ HU-ADM-004: Dashboard de KPIs

## 🚀 Instalación y Configuración

### Requisitos Previos
- Node.js >= 18.x
- PostgreSQL 14+
- npm o yarn

### Configuración Local

#### 1. Backend

```bash
cd backend

# Instalar dependencias
npm install

# Copiar archivo de entorno
cp .env.example .env

# Editar .env con tus credenciales
# DATABASE_URL="postgresql://user:password@localhost:5432/scs_db"
# JWT_SECRET="your-secret-key"
# STRIPE_SECRET_KEY="sk_test_..."

# Generar Prisma Client
npm run prisma:generate

# Ejecutar migraciones
npm run prisma:migrate

# Iniciar servidor de desarrollo
npm run dev
```

El backend estará disponible en `http://localhost:3000`

#### 2. Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

El frontend estará disponible en `http://localhost:5173`

## 📦 Deploy en Render

### Opción 1: Deploy Automático con Blueprint

1. Haz push del proyecto a GitHub
2. Ve a [Render Dashboard](https://dashboard.render.com/)
3. Haz clic en "New" → "Blueprint"
4. Conecta tu repositorio
5. Render detectará automáticamente el archivo `render.yaml` y desplegará todos los servicios

### Opción 2: Deploy Manual

#### Backend
1. New → Web Service
2. Connect tu repositorio
3. Configuración:
   - **Name**: scs-backend
   - **Runtime**: Node
   - **Build Command**: `cd backend && npm install && npm run prisma:generate && npm run build`
   - **Start Command**: `cd backend && npm start`
   - **Environment Variables**:
     - `DATABASE_URL` (de PostgreSQL service)
     - `JWT_SECRET` (genera uno seguro)
     - `NODE_ENV=production`

#### Frontend
1. New → Static Site
2. Connect tu repositorio
3. Configuración:
   - **Name**: scs-frontend
   - **Build Command**: `cd frontend && npm install && npm run build`
   - **Publish Directory**: `frontend/dist`
   - **Environment Variables**:
     - `VITE_API_URL` (URL de tu backend)

#### PostgreSQL
1. New → PostgreSQL
2. Name: `scs-database`
3. Copia la "Internal Database URL" y úsala como `DATABASE_URL` en el backend

#### Cron Job (Dunning Process)
1. New → Cron Job
2. Schedule: `0 2 * * *` (daily at 2 AM)
3. Build/Start commands como en render.yaml

## 🔐 Seguridad

### Cumplimiento PCI DSS
- ✅ Nunca almacenamos números de tarjeta completos (PAN) ni CVV
- ✅ Tokenización mediante Stripe
- ✅ Checkout mediante iframe/hosted para datos sensibles
- ✅ Comunicación HTTPS obligatoria en producción

### Autenticación
- JWT con expiración de 7 días
- Bcrypt para hash de contraseñas (10 rounds)
- OAuth 2.0 para sistemas externos

### RBAC (Role-Based Access Control)
- CLIENTE: Portal de autoservicio
- OPERADOR_COBRANZA: Back-office, gestión manual
- GERENTE: Dashboards, solo lectura
- AUDITOR_SUNASS: Reportes, solo lectura
- ADMIN_SISTEMA: Configuración completa

## 📊 Base de Datos

### Modelos Principales
- **User**: Usuarios del sistema (5 roles)
- **Customer**: Clientes de Sedapal
- **Invoice**: Facturas recibidas del sistema externo
- **Payment**: Transacciones de pago
- **PaymentMethod**: Tarjetas tokenizadas (PCI compliant)
- **DunningRecord**: Registros del proceso de morosidad
- **Notification**: Notificaciones y alertas
- **Claim**: Reclamos de clientes
- **LateFee**: Cargos por mora
- **AuditLog**: Auditoría completa del sistema

Ver `backend/prisma/schema.prisma` para el esquema completo.

## 🔄 Proceso de Dunning (Morosidad)

El proceso batch se ejecuta **diariamente a las 2:00 AM** (configurable) y realiza:

1. **30 días de mora**: Aplicación automática de cargo por mora + notificación
2. **60 días de mora**: Generación de aviso de corte + notificación
3. **67 días de mora**: Envío de orden de corte al sistema de operaciones

**Suspensión automática** si:
- Existe un reclamo activo
- Existe un convenio de pago vigente y al día

## 🧪 Testing

### Datos de Prueba (Tarjetas)

Según el PDF de especificación:

```
Éxito:           4242 4242 4242 4242
Fondos Insuf.:   4000 0000 0000 9995
Tarjeta Expirada: 4000 0000 0000 0069
CVV Incorrecto:  4000 0000 0000 0127
```

CVV: Cualquier 3 dígitos
Fecha: Cualquier fecha futura

### Ejecutar Tests

```bash
cd backend
npm test
```

## 📚 Documentación API

### Endpoints Principales

#### Autenticación
- `POST /api/v1/auth/register` - Registro de usuario
- `POST /api/v1/auth/login` - Login
- `GET /api/v1/auth/me` - Usuario actual

#### Portal Cliente
- `GET /api/v1/portal/dashboard` - Dashboard principal (HU-AUT-001)
- `GET /api/v1/portal/invoices` - Historial de facturas (HU-AUT-002)
- `GET /api/v1/portal/payments` - Historial de pagos (HU-AUT-003)
- `POST /api/v1/portal/payment-methods` - Agregar método de pago (HU-AUT-004)
- `POST /api/v1/portal/claims` - Crear reclamo (HU-AUT-005)
- `GET /api/v1/portal/notifications` - Ver notificaciones (HU-AUT-006)

#### Pagos
- `POST /api/v1/payments/process` - Procesar pago (HU-PAG-001)
- `POST /api/v1/payments/manual` - Pago manual (HU-PAG-004)
- `POST /api/v1/payments/auto-payment` - Config. pago automático (HU-PAG-006)

#### Integración (OAuth 2.0 requerido)
- `POST /api/v1/invoices` - Recibir factura (HU-INT-001)
- `GET /api/v1/invoices/:invoiceId` - Estado de factura

#### Morosidad
- `POST /api/v1/dunning/run-dunning` - Ejecutar dunning manual
- `GET /api/v1/dunning/overdue` - Cuentas morosas

#### Admin
- `GET /api/v1/admin/dashboard/kpis` - KPIs del sistema
- `GET /api/v1/admin/reports/collection` - Reporte de recaudación
- `GET /api/v1/admin/reports/delinquency` - Reporte de morosidad

## 🎯 Casos de Uso Implementados

### Escenarios de Pago (HU-PAG-001)
- ✅ Escenario 1: Pago Exitoso con Tarjeta
- ✅ Escenario 2: Pago Rechazado (Fondos Insuficientes)
- ✅ Escenario 3: Pago Rechazado (Tarjeta Expirada)
- ✅ Escenario 4: Pago Rechazado (CVV Incorrecto)
- ✅ Escenario 5: Pago Exitoso con Billetera Digital

### Escenarios de Dunning (HU-MOR-001)
- ✅ Escenario 1: Aplicación de Penalidad (30 días)
- ✅ Escenario 2: Generación de Aviso de Corte (60 días)
- ✅ Escenario 3: Omisión por Convenio de Pago Activo
- ✅ Escenario 4: Omisión por Reclamo Activo

### Escenarios de Dashboard (HU-AUT-001)
- ✅ Escenario 1: Cliente con Deuda Vencida
- ✅ Escenario 2: Cliente al Día (Sin Deuda Vencida)
- ✅ Escenario 3: Cliente al Día (Todo Pagado)

## 📈 Métricas y KPIs

El dashboard de admin proporciona:
- Total Facturado
- Total Recaudado
- Total Pendiente
- Tasa de Recaudación (%)
- Tasa de Morosidad (%)
- Total de Clientes
- Clientes con Deuda
- Distribución por Método de Pago

## 🔧 Mantenimiento

### Logs
Los logs se guardan en `backend/logs/`:
- `combined.log`: Todos los logs
- `error.log`: Solo errores

En producción (Render), los logs están disponibles en el dashboard de cada servicio.

### Backup de Base de Datos
Render automáticamente hace backup diario de PostgreSQL (plan Free: 7 días de retención).

### Monitoreo del Cron Job
Render envía notificaciones por email si el cron job falla.

## 📝 Licencia

Este proyecto fue desarrollado como parte de un proyecto académico para la asignatura de Calidad de Software.

## 👥 Créditos

Basado en la especificación funcional "Sistema de Cobranza de Sedapal (SCS)" desarrollada según los lineamientos de ingeniería de software y metodologías ágiles.

---

**Tiempo estimado de desarrollo**: 10-12 semanas
**Story Points totales**: ~70 puntos
**Complejidad máxima**: HU-PAG-001 (13 puntos - Integración de pasarelas con PCI DSS)
