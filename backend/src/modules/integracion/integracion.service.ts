import prisma from '../../shared/config/database';
import { AppError } from '../../shared/middleware/errorHandler';
import { TariffType, InvoiceStatus, DunningStatus } from '@prisma/client';
import { logger } from '../../shared/utils/logger';

interface InvoiceData {
  customerId: string;
  invoiceId: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  currency: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  consumption_m3?: number;
  tariffType: string;
  pdfUrl?: string;
}

export class IntegracionService {
  /**
   * HU-INT-001: Recibir Datos de Facturación
   * Escenario 1: Recibir Factura Válida (Tarifa Slab-wise)
   * Escenario 2: Recibir Factura Válida (Tarifa Time-of-use)
   * Escenario 3: Rechazar Factura (Datos Faltantes) - manejado por validación
   * Escenario 4: Rechazar Factura (ID Duplicado)
   */
  async receiveInvoice(data: InvoiceData) {
    // Check if invoice already exists (Escenario 4)
    const existingInvoice = await prisma.invoice.findUnique({
      where: { invoiceId: data.invoiceId }
    });

    if (existingInvoice) {
      throw new AppError(`Invoice ID '${data.invoiceId}' already exists`, 409);
    }

    // Check if customer exists
    const customer = await prisma.customer.findUnique({
      where: { customerId: data.customerId }
    });

    if (!customer) {
      throw new AppError(`Customer '${data.customerId}' not found`, 404);
    }

    // Map tariff type
    const tariffType = data.tariffType === 'Slab-wise' ? TariffType.SLAB_WISE : TariffType.TIME_OF_USE;

    // Create invoice in "Cuentas por Cobrar" database
    const invoice = await prisma.invoice.create({
      data: {
        invoiceId: data.invoiceId,
        customerId: customer.id,
        issueDate: new Date(data.issueDate),
        dueDate: new Date(data.dueDate),
        billingPeriodStart: new Date(data.billingPeriodStart),
        billingPeriodEnd: new Date(data.billingPeriodEnd),
        totalAmount: data.totalAmount,
        currency: data.currency,
        consumptionM3: data.consumption_m3,
        tariffType: tariffType,
        pdfUrl: data.pdfUrl,
        status: InvoiceStatus.PENDIENTE
      }
    });

    // Create dunning record for this invoice
    await prisma.dunningRecord.create({
      data: {
        customerId: customer.id,
        invoiceId: invoice.id,
        status: DunningStatus.NORMAL,
        daysOverdue: 0
      }
    });

    logger.info(`New invoice received: ${invoice.invoiceId} for customer ${data.customerId}`);

    // This invoice is now visible in the customer portal (HU-AUT-001)

    return {
      id: invoice.id,
      invoiceId: invoice.invoiceId,
      status: invoice.status,
      totalAmount: invoice.totalAmount,
      dueDate: invoice.dueDate
    };
  }

  async getInvoiceStatus(invoiceId: string) {
    const invoice = await prisma.invoice.findUnique({
      where: { invoiceId },
      include: {
        customer: {
          select: {
            customerId: true,
            firstName: true,
            lastName: true
          }
        },
        payments: {
          select: {
            id: true,
            amount: true,
            status: true,
            processedAt: true
          }
        }
      }
    });

    if (!invoice) {
      throw new AppError(`Invoice '${invoiceId}' not found`, 404);
    }

    return invoice;
  }

  async getCustomerInvoices(customerId: string) {
    const customer = await prisma.customer.findUnique({
      where: { customerId }
    });

    if (!customer) {
      throw new AppError(`Customer '${customerId}' not found`, 404);
    }

    const invoices = await prisma.invoice.findMany({
      where: { customerId: customer.id },
      orderBy: { issueDate: 'desc' },
      include: {
        payments: {
          select: {
            amount: true,
            status: true
          }
        }
      }
    });

    return invoices;
  }
}
