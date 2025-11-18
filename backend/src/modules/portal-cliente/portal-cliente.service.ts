import prisma from '../../shared/config/database';
import { AppError } from '../../shared/middleware/errorHandler';
import { InvoiceStatus, ClaimStatus, NotificationType, NotificationChannel } from '@prisma/client';
import { PaymentGatewayFactory } from '../../shared/adapters/gateway.factory';
import { StripeAdapter } from '../../shared/adapters/stripe.adapter';
import { logger } from '../../shared/utils/logger';

export class PortalClienteService {
  /**
   * HU-AUT-001: Consultar Deuda Pendiente y Recibo Actual
   * Escenarios: Cliente con deuda, sin deuda, todo pagado
   */
  async getDashboard(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    // Get overdue invoices
    const overdueInvoices = await prisma.invoice.findMany({
      where: {
        customerId: user.customer.id,
        status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] },
        dueDate: { lt: new Date() }
      }
    });

    const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

    // Get latest invoice
    const latestInvoice = await prisma.invoice.findFirst({
      where: { customerId: user.customer.id },
      orderBy: { issueDate: 'desc' }
    });

    // Get unread notifications count
    const unreadNotifications = await prisma.notification.count({
      where: {
        customerId: user.customer.id,
        isRead: false
      }
    });

    return {
      customer: {
        id: user.customer.customerId,
        name: `${user.customer.firstName} ${user.customer.lastName}`,
        email: user.email
      },
      totalOverdue,
      overdueInvoicesCount: overdueInvoices.length,
      latestInvoice: latestInvoice ? {
        invoiceId: latestInvoice.invoiceId,
        amount: latestInvoice.totalAmount,
        dueDate: latestInvoice.dueDate,
        status: latestInvoice.status,
        isPaid: latestInvoice.status === InvoiceStatus.PAGADO
      } : null,
      unreadNotifications
    };
  }

  /**
   * HU-AUT-002: Ver Historial de Facturas y Descargar PDF
   */
  async getInvoiceHistory(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const invoices = await prisma.invoice.findMany({
      where: { customerId: user.customer.id },
      orderBy: { issueDate: 'desc' },
      include: {
        payments: {
          select: {
            amount: true,
            status: true,
            processedAt: true
          }
        }
      }
    });

    return invoices;
  }

  /**
   * HU-AUT-003: Ver Historial de Pagos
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
      orderBy: { createdAt: 'desc' },
      include: {
        invoice: {
          select: {
            invoiceId: true,
            totalAmount: true,
            dueDate: true
          }
        }
      }
    });

    return payments;
  }

  /**
   * HU-AUT-004: Gestionar Métodos de Pago (Tarjetas Tokenizadas)
   */
  async getPaymentMethods(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const paymentMethods = await prisma.paymentMethod.findMany({
      where: {
        customerId: user.customer.id,
        isActive: true
      }
    });

    return paymentMethods;
  }

  async addPaymentMethod(userId: string, data: {
    type: string;
    gateway: string;
    token: string;
    last4Digits: string;
    brand: string;
  }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    // Token was already created client-side via Stripe Elements (PCI DSS compliant)
    // No raw card data ever reaches our server

    // For Stripe gateway, create Stripe Customer and attach PaymentMethod
    if (data.gateway === 'STRIPE') {
      const stripeAdapter = new StripeAdapter();

      // Create Stripe Customer if not exists
      if (!user.customer.stripeCustomerId) {
        logger.info(`Creating Stripe customer for ${user.email}`);

        const stripeCustomerId = await stripeAdapter.createCustomer(
          user.email,
          {
            customerId: user.customer.customerId,
            firstName: user.customer.firstName,
            lastName: user.customer.lastName
          }
        );

        // Update customer with Stripe Customer ID
        await prisma.customer.update({
          where: { id: user.customer.id },
          data: { stripeCustomerId }
        });

        user.customer.stripeCustomerId = stripeCustomerId;
        logger.info(`Stripe customer created: ${stripeCustomerId}`);
      }

      // Attach PaymentMethod to Stripe Customer
      logger.info(`Attaching PaymentMethod ${data.token} to Stripe Customer ${user.customer.stripeCustomerId}`);
      await stripeAdapter.attachPaymentMethodToCustomer(
        data.token,
        user.customer.stripeCustomerId
      );
    }

    // Store tokenized payment method
    const paymentMethod = await prisma.paymentMethod.create({
      data: {
        customerId: user.customer.id,
        type: data.type as any,
        gateway: data.gateway as any,
        token: data.token,
        last4Digits: data.last4Digits,
        brand: data.brand,
        // Expiry info is not available from Stripe PaymentMethod token
        // These fields will be null, which is acceptable
      }
    });

    logger.info(`Payment method added for customer ${user.customer.customerId}`);

    return paymentMethod;
  }

  async removePaymentMethod(userId: string, paymentMethodId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    // Verify ownership
    const paymentMethod = await prisma.paymentMethod.findFirst({
      where: {
        id: paymentMethodId,
        customerId: user.customer.id
      }
    });

    if (!paymentMethod) {
      throw new AppError('Payment method not found', 404);
    }

    // Soft delete
    await prisma.paymentMethod.update({
      where: { id: paymentMethodId },
      data: { isActive: false }
    });

    return { message: 'Payment method removed successfully' };
  }

  /**
   * HU-AUT-005: Registrar Reclamo sobre Facturación
   */
  async createClaim(userId: string, data: {
    subject: string;
    description: string;
    category: string;
  }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const claimId = `CLM-${Date.now()}-${Math.random().toString(36).substring(7).toUpperCase()}`;

    const claim = await prisma.claim.create({
      data: {
        claimId,
        customerId: user.customer.id,
        subject: data.subject,
        description: data.description,
        category: data.category,
        status: ClaimStatus.ABIERTO
      }
    });

    // Create notification
    await prisma.notification.create({
      data: {
        customerId: user.customer.id,
        type: NotificationType.RECLAMO_ACTUALIZADO,
        channel: NotificationChannel.IN_APP,
        subject: 'Reclamo Registrado',
        message: `Su reclamo ${claimId} ha sido registrado y será atendido pronto.`
      }
    });

    logger.info(`Claim created: ${claimId} for customer ${user.customer.customerId}`);

    return claim;
  }

  /**
   * HU-AUT-006: Ver Notificaciones y Alertas de Cobranza
   */
  async getNotifications(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    const notifications = await prisma.notification.findMany({
      where: { customerId: user.customer.id },
      orderBy: { sentAt: 'desc' },
      take: 50
    });

    return notifications;
  }

  async markNotificationAsRead(userId: string, notificationId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customer: true }
    });

    if (!user?.customer) {
      throw new AppError('Customer not found', 404);
    }

    await prisma.notification.updateMany({
      where: {
        id: notificationId,
        customerId: user.customer.id
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });

    return { message: 'Notification marked as read' };
  }
}
