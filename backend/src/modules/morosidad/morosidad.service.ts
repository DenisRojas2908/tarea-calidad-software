import prisma from '../../shared/config/database';
import { AppError } from '../../shared/middleware/errorHandler';
import { DunningStatus, NotificationType, NotificationChannel, InvoiceStatus } from '@prisma/client';
import { logger } from '../../shared/utils/logger';

export class MorosidadService {
  /**
   * HU-MOR-001: Ejecutar Proceso de Morosidad (Dunning Batch)
   * This is the main dunning engine that runs daily
   */
  async executeDunningProcess() {
    logger.info('Starting dunning batch process...');

    const results = {
      processed: 0,
      lateFees: 0,
      warnings: 0,
      cutOrders: 0,
      suspended: 0,
      errors: 0
    };

    try {
      // Get all pending/overdue invoices
      const overdueInvoices = await prisma.invoice.findMany({
        where: {
          status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] },
          dueDate: { lt: new Date() }
        },
        include: {
          customer: true,
          dunningRecords: true
        }
      });

      logger.info(`Found ${overdueInvoices.length} overdue invoices to process`);

      for (const invoice of overdueInvoices) {
        try {
          // Calculate days overdue
          const daysOverdue = Math.floor(
            (new Date().getTime() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24)
          );

          // Get or create dunning record
          let dunningRecord = invoice.dunningRecords[0];
          if (!dunningRecord) {
            dunningRecord = await prisma.dunningRecord.create({
              data: {
                customerId: invoice.customer.id,
                invoiceId: invoice.id,
                status: DunningStatus.NORMAL,
                daysOverdue: 0
              }
            });
          }

          // Check if suspended (HU-MOR-007: Escenarios 3 y 4)
          const hasActiveClaim = await this.hasActiveClaim(invoice.customer.id, invoice.id);
          const hasActiveAgreement = await this.hasActivePaymentAgreement(invoice.customer.id);

          if (hasActiveClaim) {
            await this.suspendDunning(dunningRecord.id, 'Active claim');
            results.suspended++;
            continue;
          }

          if (hasActiveAgreement) {
            await this.suspendDunning(dunningRecord.id, 'Active payment agreement');
            results.suspended++;
            continue;
          }

          // Update days overdue
          await prisma.dunningRecord.update({
            where: { id: dunningRecord.id },
            data: { daysOverdue, processedAt: new Date() }
          });

          // HU-MOR-002: Apply late fee at configured days (default: 30 days) (Escenario 1)
          const latePenaltyDays = parseInt(process.env.DUNNING_LATE_PENALTY_DAYS || '30', 10);
          if (daysOverdue >= latePenaltyDays && !dunningRecord.lateFeeApplied) {
            await this.applyLateFee(invoice.id, daysOverdue);
            await prisma.dunningRecord.update({
              where: { id: dunningRecord.id },
              data: {
                lateFeeApplied: true,
                lateFeeAppliedAt: new Date(),
                status: DunningStatus.LATE_FEE_APPLIED
              }
            });
            results.lateFees++;

            // HU-MOR-003: Send late fee notification
            await this.sendMorosidadNotification(invoice.customer.id, invoice.id, latePenaltyDays);
          }

          // HU-MOR-004: Send cut warning at configured days (default: 60 days) (Escenario 2)
          const cutWarningDays = parseInt(process.env.DUNNING_CUT_WARNING_DAYS || '60', 10);
          if (daysOverdue >= cutWarningDays && !dunningRecord.cutWarningNotificationSent) {
            await this.sendCutWarning(invoice.customer.id, invoice.id);
            await prisma.dunningRecord.update({
              where: { id: dunningRecord.id },
              data: {
                cutWarningNotificationSent: true,
                cutWarningNotificationSentAt: new Date(),
                status: DunningStatus.CUT_WARNING_SENT
              }
            });
            results.warnings++;
          }

          // HU-MOR-005: Generate cut order after grace period (default: 60 + 7 = 67 days)
          const cutGraceDays = parseInt(process.env.DUNNING_CUT_GRACE_DAYS || '7', 10);
          const totalDaysBeforeCut = cutWarningDays + cutGraceDays;
          if (daysOverdue >= totalDaysBeforeCut && !dunningRecord.cutOrderSent) {
            await this.sendCutOrder(invoice.customer.id, invoice.id);
            await prisma.dunningRecord.update({
              where: { id: dunningRecord.id },
              data: {
                cutOrderSent: true,
                cutOrderSentAt: new Date(),
                status: DunningStatus.CUT_ORDER_GENERATED
              }
            });
            results.cutOrders++;
          }

          results.processed++;
        } catch (error) {
          logger.error(`Error processing invoice ${invoice.invoiceId}:`, error);
          results.errors++;
        }
      }

      logger.info('Dunning batch process completed', results);
      return results;
    } catch (error) {
      logger.error('Dunning batch process failed:', error);
      throw error;
    }
  }

  /**
   * HU-MOR-002: Aplicar Cargo por Mora
   */
  private async applyLateFee(invoiceId: string, daysLate: number) {
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) return;

    // Get late fee rate from environment variable (default: 2%)
    const lateFeeRate = parseFloat(process.env.DUNNING_LATE_FEE_RATE || '0.02');
    const lateFeeAmount = Number(invoice.totalAmount) * lateFeeRate;

    await prisma.lateFee.create({
      data: {
        invoiceId,
        amount: lateFeeAmount,
        daysLate
      }
    });

    logger.info(`Late fee applied: ${lateFeeAmount} PEN (${lateFeeRate * 100}%) for invoice ${invoice.invoiceId}`);
  }

  /**
   * HU-MOR-003: Generar Notificación de Morosidad (30 días)
   */
  private async sendMorosidadNotification(customerId: string, invoiceId: string, daysOverdue: number) {
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) return;

    await prisma.notification.create({
      data: {
        customerId,
        type: NotificationType.MOROSIDAD_30_DIAS,
        channel: NotificationChannel.EMAIL,
        subject: 'Notificación de Morosidad',
        message: `Su factura tiene ${daysOverdue} días de mora. Se ha aplicado un cargo por mora. Por favor, regularice su pago.`,
        metadata: { invoiceId: invoice.invoiceId, daysOverdue }
      }
    });

    logger.info(`30-day morosidad notification sent for invoice ${invoice.invoiceId}`);
  }

  /**
   * HU-MOR-004: Generar Aviso de Corte (60 días)
   */
  private async sendCutWarning(customerId: string, invoiceId: string) {
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) return;

    const cutDate = new Date();
    cutDate.setDate(cutDate.getDate() + 7); // 7 days grace period

    await prisma.notification.create({
      data: {
        customerId,
        type: NotificationType.AVISO_CORTE_60_DIAS,
        channel: NotificationChannel.EMAIL,
        subject: 'Aviso de Desconexión de Servicio',
        message: `Su servicio presenta una deuda de 60 días. Regularice su pago antes de ${cutDate.toLocaleDateString()} para evitar la desconexión.`,
        metadata: { invoiceId: invoice.invoiceId, cutDate }
      }
    });

    logger.info(`Cut warning sent for invoice ${invoice.invoiceId}`);
  }

  /**
   * HU-MOR-005: Enviar Orden de Corte al Sistema de Operaciones
   */
  private async sendCutOrder(customerId: string, invoiceId: string) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });

    if (!customer || !invoice) return;

    // TODO: Integrate with external Operations System API
    // For now, just log and create notification
    logger.info(`Cut order generated for customer ${customer.customerId}, invoice ${invoice.invoiceId}`);

    await prisma.notification.create({
      data: {
        customerId,
        type: NotificationType.CORTE_SERVICIO,
        channel: NotificationChannel.EMAIL,
        subject: 'Orden de Corte de Servicio Generada',
        message: `Se ha generado una orden de corte de servicio debido a deuda prolongada. Contacte a Sedapal urgentemente.`,
        metadata: { invoiceId: invoice.invoiceId }
      }
    });
  }

  /**
   * HU-MOR-007: Suspender Proceso de Morosidad
   */
  private async suspendDunning(dunningRecordId: string, reason: string) {
    await prisma.dunningRecord.update({
      where: { id: dunningRecordId },
      data: {
        status: reason.includes('claim') ? DunningStatus.SUSPENDED_CLAIM : DunningStatus.SUSPENDED_AGREEMENT,
        suspendedReason: reason,
        suspendedAt: new Date()
      }
    });

    logger.info(`Dunning suspended for record ${dunningRecordId}: ${reason}`);
  }

  /**
   * Check if customer has active claim (HU-INT-003)
   */
  private async hasActiveClaim(customerId: string, invoiceId: string): Promise<boolean> {
    const claims = await prisma.claim.findMany({
      where: {
        customerId,
        status: { in: ['ABIERTO', 'EN_PROCESO'] }
      }
    });

    return claims.length > 0;
  }

  /**
   * Check if customer has active payment agreement
   */
  private async hasActivePaymentAgreement(customerId: string): Promise<boolean> {
    const agreements = await prisma.paymentAgreement.findMany({
      where: {
        customerId,
        status: 'ACTIVO'
      }
    });

    return agreements.length > 0;
  }

  async getCustomerDunningRecords(customerId: string) {
    const customer = await prisma.customer.findFirst({ where: { customerId } });
    if (!customer) throw new AppError('Customer not found', 404);

    return await prisma.dunningRecord.findMany({
      where: { customerId: customer.id },
      include: { invoice: true },
      orderBy: { daysOverdue: 'desc' }
    });
  }

  async getOverdueAccounts() {
    return await prisma.dunningRecord.findMany({
      where: {
        status: { not: DunningStatus.NORMAL },
        daysOverdue: { gt: 0 }
      },
      include: {
        customer: {
          select: {
            customerId: true,
            firstName: true,
            lastName: true,
            district: true
          }
        },
        invoice: {
          select: {
            invoiceId: true,
            totalAmount: true,
            dueDate: true
          }
        }
      },
      orderBy: { daysOverdue: 'desc' }
    });
  }
}
