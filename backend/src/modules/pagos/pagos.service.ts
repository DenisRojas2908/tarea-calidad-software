import prisma from '../../shared/config/database';
import { AppError } from '../../shared/middleware/errorHandler';
import { PaymentStatus, InvoiceStatus, PaymentGateway as PrismaPaymentGateway, PaymentMethod_Type } from '@prisma/client';
import { PaymentGatewayFactory } from '../../shared/adapters/gateway.factory';
import { PaymentRequest } from '../../shared/adapters/payment-gateway.interface';
import { logger } from '../../shared/utils/logger';

export class PagosService {
  /**
   * HU-PAG-001: Procesar Pago Multicanal (Web/App)
   * Escenarios del PDF:
   * 1. Pago Exitoso con Tarjeta de Crédito
   * 2. Pago Rechazado (Fondos Insuficientes)
   * 3. Pago Rechazado (Tarjeta Expirada)
   * 4. Pago Rechazado (CVV Incorrecto)
   * 5. Pago Exitoso con Billetera Digital (Yape)
   */
  async processPayment(userId: string, data: {
    invoiceIds: string[];
    paymentMethod: PaymentMethod_Type;
    gateway: PrismaPaymentGateway;
    paymentMethodId?: string;
    cardData?: {
      token: string;
      last4?: string;
    };
  }) {
    // Get user's customer record
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    // Get selected invoices
    const invoices = await prisma.invoice.findMany({
      where: {
        id: { in: data.invoiceIds },
        customerId: user.customer.id,
        status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] }
      }
    });

    if (invoices.length === 0) {
      throw new AppError('No valid invoices found', 404);
    }

    // Calculate total amount
    const totalAmount = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

    // Get payment gateway
    const gateway = PaymentGatewayFactory.getGateway(data.gateway);

    // Get payment token: either from new card data or from saved payment method
    let paymentToken = data.cardData?.token;

    if (data.paymentMethodId) {
      // Using saved payment method - retrieve token from database
      const savedMethod = await prisma.paymentMethod.findUnique({
        where: {
          id: data.paymentMethodId,
          customerId: user.customer.id,
          isActive: true
        }
      });

      if (!savedMethod) {
        throw new AppError('Payment method not found or inactive', 404);
      }

      paymentToken = savedMethod.token;
    }

    if (!paymentToken) {
      throw new AppError('Payment method token is required', 400);
    }

    // Prepare payment request
    const paymentRequest: PaymentRequest = {
      amount: totalAmount,
      currency: 'PEN',
      paymentMethod: {
        type: data.paymentMethod === PaymentMethod_Type.YAPE || data.paymentMethod === PaymentMethod_Type.PLIN ? data.paymentMethod as 'YAPE' | 'PLIN' : 'CARD',
        token: paymentToken
      },
      metadata: {
        customerId: user.customer.customerId,
        invoiceId: invoices.map(i => i.invoiceId).join(', '),
        description: `Pago de ${invoices.length} factura(s)`,
        // Include Stripe Customer ID for payment method reusability
        stripeCustomerId: user.customer.stripeCustomerId || undefined
      }
    };

    // Process payment through gateway
    const result = await gateway.processPayment(paymentRequest);

    // Create payment record
    const payment = await prisma.payment.create({
      data: {
        transactionId: result.transactionId,
        customerId: user.customer.id,
        invoiceId: invoices[0].id, // Primary invoice (for FK)
        amount: totalAmount,
        currency: 'PEN',
        paymentMethod: data.paymentMethod,
        gateway: data.gateway,
        status: result.success ? PaymentStatus.EXITOSO : PaymentStatus.RECHAZADO,
        processedAt: result.success ? new Date() : undefined,
        gatewayResponse: result.gatewayResponse,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        paymentMethodId: data.paymentMethodId
      }
    });

    // If payment successful, update invoices (HU-PAG-005: Aplicar Pago y Conciliar)
    if (result.success) {
      try {
        await this.applyPaymentToInvoices(payment.id, invoices.map(i => i.id));
        logger.info(`Payment successful: ${payment.transactionId} for customer ${user.customer.customerId}`);
      } catch (error: any) {
        // Payment was successful, but invoice update failed
        // Log the error but don't fail the payment response
        logger.error(`Payment successful but failed to apply to invoices: ${payment.transactionId}`, {
          error: error.message,
          stack: error.stack,
          paymentId: payment.id,
          invoiceIds: invoices.map(i => i.id)
        });
        // TODO: Create notification for manual review/reconciliation
      }
    } else {
      logger.warn(`Payment failed: ${payment.transactionId} - ${result.errorMessage}`);
    }

    return {
      payment: {
        id: payment.id,
        transactionId: payment.transactionId,
        amount: payment.amount,
        status: payment.status,
        errorMessage: payment.errorMessage
      },
      result
    };
  }

  /**
   * HU-PAG-005: Aplicar Pago y Conciliar con Sistema de Deuda
   */
  private async applyPaymentToInvoices(paymentId: string, invoiceIds: string[]) {
    // Update all invoices as paid
    await prisma.invoice.updateMany({
      where: { id: { in: invoiceIds } },
      data: {
        status: InvoiceStatus.PAGADO,
        paidAt: new Date()
      }
    });

    // Update dunning records (only if they exist)
    const dunningRecordsCount = await prisma.dunningRecord.count({
      where: { invoiceId: { in: invoiceIds } }
    });

    if (dunningRecordsCount > 0) {
      await prisma.dunningRecord.updateMany({
        where: { invoiceId: { in: invoiceIds } },
        data: {
          status: 'NORMAL',
          daysOverdue: 0
        }
      });
      logger.info(`Updated ${dunningRecordsCount} dunning records for paid invoices`);
    } else {
      logger.info(`No dunning records found for invoices ${invoiceIds.join(', ')}`);
    }

    // TODO: Notify external debt system (HU-INT-002)
    logger.info(`Payment applied to ${invoiceIds.length} invoices`);
  }

  /**
   * HU-PAG-004: Registrar Pago Manual (Agente/Ventanilla)
   */
  async registerManualPayment(operatorId: string, data: {
    customerId: string;
    invoiceId: string;
    amount: number;
    paymentMethod: PaymentMethod_Type;
    reference?: string;
  }) {
    // Find customer and invoice
    const customer = await prisma.customer.findFirst({
      where: { customerId: data.customerId }
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    const invoice = await prisma.invoice.findFirst({
      where: {
        invoiceId: data.invoiceId,
        customerId: customer.id
      }
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404);
    }

    const transactionId = `MANUAL_${Date.now()}_${Math.random().toString(36).substring(7).toUpperCase()}`;

    // Create manual payment record
    const payment = await prisma.payment.create({
      data: {
        transactionId,
        customerId: customer.id,
        invoiceId: invoice.id,
        amount: data.amount,
        currency: 'PEN',
        paymentMethod: data.paymentMethod,
        gateway: PrismaPaymentGateway.MANUAL,
        status: PaymentStatus.EXITOSO,
        processedAt: new Date(),
        gatewayResponse: {
          manual: true,
          registeredBy: operatorId,
          reference: data.reference
        }
      }
    });

    // Apply payment
    await this.applyPaymentToInvoices(payment.id, [invoice.id]);

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: operatorId,
        action: 'CREATE',
        entity: 'Payment',
        entityId: payment.id,
        description: `Manual payment registered: ${transactionId} for customer ${data.customerId}`,
        newData: { amount: data.amount, invoiceId: data.invoiceId }
      }
    });

    logger.info(`Manual payment registered: ${transactionId} by user ${operatorId}`);

    return payment;
  }

  /**
   * HU-PAG-006: Configurar Pago Automático
   */
  async setupAutoPayment(userId: string, data: {
    paymentMethodId: string;
    dayOfMonth: number;
  }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    // Verify payment method belongs to customer
    const paymentMethod = await prisma.paymentMethod.findFirst({
      where: {
        id: data.paymentMethodId,
        customerId: user.customer.id,
        isActive: true
      }
    });

    if (!paymentMethod) {
      throw new AppError('Payment method not found or inactive', 404);
    }

    // Deactivate existing auto-payments
    await prisma.autoPayment.updateMany({
      where: { customerId: user.customer.id },
      data: { isActive: false }
    });

    // Create new auto-payment
    const autoPayment = await prisma.autoPayment.create({
      data: {
        customerId: user.customer.id,
        paymentMethodId: data.paymentMethodId,
        dayOfMonth: data.dayOfMonth,
        isActive: true
      }
    });

    logger.info(`Auto-payment configured for customer ${user.customer.customerId}`);

    return autoPayment;
  }

  /**
   * Get Auto-Payment Configuration
   */
  async getAutoPayment(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const autoPayment = await prisma.autoPayment.findFirst({
      where: {
        customerId: user.customer.id,
        isActive: true
      },
      include: {
        paymentMethod: {
          select: {
            id: true,
            type: true,
            last4Digits: true,
            brand: true,
            expiryMonth: true,
            expiryYear: true
          }
        }
      }
    });

    return autoPayment;
  }

  /**
   * Disable Auto-Payment
   */
  async disableAutoPayment(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    await prisma.autoPayment.updateMany({
      where: {
        customerId: user.customer.id,
        isActive: true
      },
      data: { isActive: false }
    });

    logger.info(`Auto-payment disabled for customer ${user.customer.customerId}`);
  }

  /**
   * Get payment history for customer
   */
  async getPaymentHistory(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const payments = await prisma.payment.findMany({
      where: { customerId: user.customer.id },
      include: {
        invoice: {
          select: {
            invoiceId: true,
            totalAmount: true,
            dueDate: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return payments;
  }

  async getPaymentById(paymentId: string) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        customer: {
          select: {
            customerId: true,
            firstName: true,
            lastName: true
          }
        },
        invoice: true
      }
    });

    if (!payment) {
      throw new AppError('Payment not found', 404);
    }

    return payment;
  }

  /**
   * HU-PAG-006: Process Auto-Payments (Batch Job)
   * Runs daily to charge customers who have configured auto-payment for this day
   */
  async processAutoPayments(dayOfMonth: number) {
    logger.info(`Processing auto-payments for day ${dayOfMonth} of month`);

    const results = {
      processed: 0,
      successful: 0,
      failed: 0,
      errors: [] as Array<{ customerId: string; error: string }>
    };

    // Get all active auto-payments for this day
    const autoPayments = await prisma.autoPayment.findMany({
      where: {
        dayOfMonth,
        isActive: true
      },
      include: {
        customer: {
          include: {
            user: {
              select: {
                id: true,
                email: true
              }
            }
          }
        },
        paymentMethod: true
      }
    });

    logger.info(`Found ${autoPayments.length} auto-payment(s) configured for day ${dayOfMonth}`);

    for (const autoPayment of autoPayments) {
      results.processed++;

      try {
        const { customer, paymentMethod } = autoPayment;

        // Get pending invoices for this customer
        const pendingInvoices = await prisma.invoice.findMany({
          where: {
            customerId: customer.id,
            status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] }
          },
          orderBy: { dueDate: 'asc' }
        });

        if (pendingInvoices.length === 0) {
          logger.info(`No pending invoices for customer ${customer.customerId}`);
          continue;
        }

        // Calculate total amount
        const totalAmount = pendingInvoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

        logger.info(`Processing auto-payment for customer ${customer.customerId}: ${pendingInvoices.length} invoice(s), total: ${totalAmount} PEN`);

        // Determine gateway based on payment method type
        let gateway: PrismaPaymentGateway;
        if (paymentMethod.type === PaymentMethod_Type.YAPE || paymentMethod.type === PaymentMethod_Type.PLIN) {
          gateway = PrismaPaymentGateway.YAPE;
        } else {
          gateway = PrismaPaymentGateway.STRIPE;
        }

        // Get payment gateway
        const gatewayInstance = PaymentGatewayFactory.getGateway(gateway);

        // Prepare payment request
        const paymentRequest: PaymentRequest = {
          amount: totalAmount,
          currency: 'PEN',
          paymentMethod: {
            type: paymentMethod.type === PaymentMethod_Type.YAPE || paymentMethod.type === PaymentMethod_Type.PLIN
              ? paymentMethod.type as 'YAPE' | 'PLIN'
              : 'CARD',
            token: paymentMethod.token || undefined
          },
          metadata: {
            customerId: customer.customerId,
            invoiceId: pendingInvoices.map(i => i.invoiceId).join(', '),
            description: `Auto-payment: ${pendingInvoices.length} invoice(s)`
          }
        };

        // Process payment through gateway
        const result = await gatewayInstance.processPayment(paymentRequest);

        // Create payment record
        const payment = await prisma.payment.create({
          data: {
            transactionId: result.transactionId,
            customerId: customer.id,
            invoiceId: pendingInvoices[0].id,
            amount: totalAmount,
            currency: 'PEN',
            paymentMethod: paymentMethod.type,
            gateway,
            status: result.success ? PaymentStatus.EXITOSO : PaymentStatus.RECHAZADO,
            processedAt: result.success ? new Date() : undefined,
            gatewayResponse: result.gatewayResponse,
            errorCode: result.errorCode,
            errorMessage: result.errorMessage,
            paymentMethodId: paymentMethod.id
          }
        });

        if (result.success) {
          // Apply payment to invoices
          await this.applyPaymentToInvoices(payment.id, pendingInvoices.map(i => i.id));
          results.successful++;

          // Create success notification
          await prisma.notification.create({
            data: {
              customerId: customer.id,
              type: 'PAGO_EXITOSO',
              channel: 'IN_APP',
              subject: 'Pago Automático Exitoso',
              message: `Se procesó exitosamente el pago automático de ${pendingInvoices.length} factura(s) por S/ ${totalAmount.toFixed(2)}`,
              metadata: {
                paymentId: payment.id,
                autoPayment: true
              }
            }
          });

          logger.info(`Auto-payment successful for customer ${customer.customerId}: ${payment.transactionId}`);
        } else {
          results.failed++;

          // Create failure notification
          await prisma.notification.create({
            data: {
              customerId: customer.id,
              type: 'PAGO_RECHAZADO',
              channel: 'IN_APP',
              subject: 'Pago Automático Rechazado',
              message: `El pago automático fue rechazado: ${result.errorMessage || 'Error desconocido'}. Por favor, verifique su método de pago.`,
              metadata: {
                paymentId: payment.id,
                autoPayment: true,
                errorCode: result.errorCode
              }
            }
          });

          logger.warn(`Auto-payment failed for customer ${customer.customerId}: ${result.errorMessage}`);
        }

      } catch (error: any) {
        results.failed++;
        const errorMsg = error.message || 'Unknown error';
        results.errors.push({
          customerId: autoPayment.customer.customerId,
          error: errorMsg
        });

        logger.error(`Error processing auto-payment for customer ${autoPayment.customer.customerId}:`, error);

        // Create error notification
        try {
          await prisma.notification.create({
            data: {
              customerId: autoPayment.customer.id,
              type: 'PAGO_RECHAZADO',
              channel: 'IN_APP',
              subject: 'Error en Pago Automático',
              message: `Ocurrió un error al procesar su pago automático. Por favor, contacte a servicio al cliente.`,
              metadata: {
                autoPaymentId: autoPayment.id,
                autoPayment: true,
                error: errorMsg
              }
            }
          });
        } catch (notifError) {
          logger.error('Failed to create error notification:', notifError);
        }
      }
    }

    return results;
  }
}
