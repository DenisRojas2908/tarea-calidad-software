import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import cron from 'node-cron';

// Shared imports
import { logger } from './shared/utils/logger';
import { errorHandler } from './shared/middleware/errorHandler';
import { notFoundHandler } from './shared/middleware/notFoundHandler';

// Module routers
import authRouter from './modules/auth/auth.routes';
import integrationRouter from './modules/integracion/integracion.routes';
import portalClienteRouter from './modules/portal-cliente/portal-cliente.routes';
import pagosRouter from './modules/pagos/pagos.routes';
import morosidadRouter from './modules/morosidad/morosidad.routes';
import adminRouter from './modules/admin/admin.routes';

// Jobs
import { dunningBatchJob } from './jobs/dunning.job';
import { autoPaymentBatchJob } from './jobs/auto-payment.job';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================

// Security
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message: string) => logger.info(message.trim())
    }
  }));
}

// ============================================
// ROUTES
// ============================================

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV
  });
});

// API Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/invoices', integrationRouter);
app.use('/api/v1/portal', portalClienteRouter);
app.use('/api/v1/payments', pagosRouter);
app.use('/api/v1/dunning', morosidadRouter);
app.use('/api/v1/admin', adminRouter);

// 404 Handler
app.use(notFoundHandler);

// Error Handler (must be last)
app.use(errorHandler);

// ============================================
// CRON JOBS
// ============================================

// Dunning process - Runs daily at 2:00 AM
const dunningSchedule = process.env.DUNNING_CRON_SCHEDULE || '0 2 * * *';
cron.schedule(dunningSchedule, async () => {
  logger.info('Starting dunning batch job...');
  try {
    await dunningBatchJob();
    logger.info('Dunning batch job completed successfully');
  } catch (error) {
    logger.error('Dunning batch job failed:', error);
  }
}, {
  scheduled: true,
  timezone: 'America/Lima'
});

logger.info(`Dunning cron job scheduled: ${dunningSchedule} (Lima timezone)`);

// Auto-Payment process - Runs daily at 3:00 AM
const autoPaymentSchedule = process.env.AUTO_PAYMENT_CRON_SCHEDULE || '0 3 * * *';
cron.schedule(autoPaymentSchedule, async () => {
  logger.info('Starting auto-payment batch job...');
  try {
    await autoPaymentBatchJob();
    logger.info('Auto-payment batch job completed successfully');
  } catch (error) {
    logger.error('Auto-payment batch job failed:', error);
  }
}, {
  scheduled: true,
  timezone: 'America/Lima'
});

logger.info(`Auto-payment cron job scheduled: ${autoPaymentSchedule} (Lima timezone)`);

// ============================================
// SERVER
// ============================================

app.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`);
  logger.info(`📝 Environment: ${process.env.NODE_ENV}`);
  logger.info(`🌐 CORS enabled for: ${process.env.CORS_ORIGIN}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

export default app;
