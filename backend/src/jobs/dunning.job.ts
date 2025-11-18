import { MorosidadService } from '../modules/morosidad/morosidad.service';
import { logger } from '../shared/utils/logger';

/**
 * Dunning Batch Job
 * Runs daily at 2:00 AM (configured in app.ts)
 * HU-MOR-001: Ejecutar Proceso de Morosidad (Dunning Batch)
 */
export async function dunningBatchJob() {
  const startTime = Date.now();
  logger.info('='.repeat(60));
  logger.info('DUNNING BATCH JOB STARTED');
  logger.info(`Timestamp: ${new Date().toISOString()}`);
  logger.info('='.repeat(60));

  try {
    const morosidadService = new MorosidadService();
    const results = await morosidadService.executeDunningProcess();

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    logger.info('='.repeat(60));
    logger.info('DUNNING BATCH JOB COMPLETED SUCCESSFULLY');
    logger.info(`Duration: ${duration}s`);
    logger.info(`Processed: ${results.processed} invoices`);
    logger.info(`Late Fees Applied: ${results.lateFees}`);
    logger.info(`Warnings Sent: ${results.warnings}`);
    logger.info(`Cut Orders: ${results.cutOrders}`);
    logger.info(`Suspended: ${results.suspended}`);
    logger.info(`Errors: ${results.errors}`);
    logger.info('='.repeat(60));

    return results;
  } catch (error) {
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    logger.error('='.repeat(60));
    logger.error('DUNNING BATCH JOB FAILED');
    logger.error(`Duration: ${duration}s`);
    logger.error('Error:', error);
    logger.error('='.repeat(60));

    throw error;
  }
}
