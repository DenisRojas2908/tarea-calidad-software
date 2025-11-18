import { PagosService } from '../modules/pagos/pagos.service';
import { logger } from '../shared/utils/logger';

/**
 * Auto-Payment Batch Job
 * Runs daily at 3:00 AM (configured in app.ts)
 * HU-PAG-006: Process Auto-Payments
 *
 * Processes automatic payments for customers who have configured
 * auto-payment for the current day of the month.
 */
export async function autoPaymentBatchJob() {
  const startTime = Date.now();
  const currentDay = new Date().getDate();

  logger.info('='.repeat(60));
  logger.info('AUTO-PAYMENT BATCH JOB STARTED');
  logger.info(`Timestamp: ${new Date().toISOString()}`);
  logger.info(`Day of Month: ${currentDay}`);
  logger.info('='.repeat(60));

  try {
    const pagosService = new PagosService();
    const results = await pagosService.processAutoPayments(currentDay);

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    logger.info('='.repeat(60));
    logger.info('AUTO-PAYMENT BATCH JOB COMPLETED SUCCESSFULLY');
    logger.info(`Duration: ${duration}s`);
    logger.info(`Processed: ${results.processed} auto-payment(s)`);
    logger.info(`Successful: ${results.successful}`);
    logger.info(`Failed: ${results.failed}`);

    if (results.errors.length > 0) {
      logger.warn('Errors encountered:');
      results.errors.forEach(err => {
        logger.warn(`  - Customer ${err.customerId}: ${err.error}`);
      });
    }

    logger.info('='.repeat(60));

    return results;
  } catch (error) {
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    logger.error('='.repeat(60));
    logger.error('AUTO-PAYMENT BATCH JOB FAILED');
    logger.error(`Duration: ${duration}s`);
    logger.error('Error:', error);
    logger.error('='.repeat(60));

    throw error;
  }
}
