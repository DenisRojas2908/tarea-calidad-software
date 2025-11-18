import prisma from '../../shared/config/database';
import { InvoiceStatus, PaymentStatus } from '@prisma/client';

export class AdminService {
  /**
   * HU-ADM-004: Ver Dashboard de KPIs
   * Métricas principales de recaudación y morosidad
   */
  async getKPIs(startDate?: Date, endDate?: Date) {
    const dateFilter = startDate && endDate ? {
      createdAt: { gte: startDate, lte: endDate }
    } : {};

    // Total billed
    const totalBilled = await prisma.invoice.aggregate({
      where: dateFilter,
      _sum: { totalAmount: true }
    });

    // Total collected
    const totalCollected = await prisma.payment.aggregate({
      where: {
        ...dateFilter,
        status: PaymentStatus.EXITOSO
      },
      _sum: { amount: true }
    });

    // Total pending
    const totalPending = await prisma.invoice.aggregate({
      where: {
        status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] }
      },
      _sum: { totalAmount: true }
    });

    // Customers with debt
    const customersWithDebt = await prisma.customer.count({
      where: {
        invoices: {
          some: {
            status: { in: [InvoiceStatus.PENDIENTE, InvoiceStatus.VENCIDO] }
          }
        }
      }
    });

    // Total customers
    const totalCustomers = await prisma.customer.count();

    // Payment method distribution
    const paymentMethodStats = await prisma.payment.groupBy({
      by: ['paymentMethod'],
      where: { status: PaymentStatus.EXITOSO },
      _count: { id: true }
    });

    // Calculate rates
    const collectionRate = totalBilled._sum.totalAmount
      ? ((Number(totalCollected._sum.amount) / Number(totalBilled._sum.totalAmount)) * 100).toFixed(2)
      : '0.00';

    const delinquencyRate = totalCustomers
      ? ((customersWithDebt / totalCustomers) * 100).toFixed(2)
      : '0.00';

    return {
      metrics: {
        totalBilled: Number(totalBilled._sum.totalAmount || 0),
        totalCollected: Number(totalCollected._sum.amount || 0),
        totalPending: Number(totalPending._sum.totalAmount || 0),
        collectionRate: `${collectionRate}%`,
        delinquencyRate: `${delinquencyRate}%`,
        totalCustomers,
        customersWithDebt
      },
      paymentMethods: paymentMethodStats
    };
  }

  async getCollectionReport(period: 'month' | 'year' = 'month') {
    // Simplified report - in production would use ETL and reporting_data table
    return await prisma.payment.findMany({
      where: { status: PaymentStatus.EXITOSO },
      orderBy: { processedAt: 'desc' },
      take: 100,
      include: {
        customer: { select: { customerId: true, firstName: true, lastName: true } },
        invoice: { select: { invoiceId: true, totalAmount: true } }
      }
    });
  }

  async getDelinquencyReport() {
    return await prisma.dunningRecord.findMany({
      where: { daysOverdue: { gt: 0 } },
      orderBy: { daysOverdue: 'desc' },
      include: {
        customer: { select: { customerId: true, firstName: true, lastName: true, district: true } },
        invoice: { select: { invoiceId: true, totalAmount: true, dueDate: true } }
      }
    });
  }

  async getConfig() {
    return await prisma.systemConfig.findMany();
  }

  async updateConfig(key: string, value: string) {
    return await prisma.systemConfig.upsert({
      where: { key },
      update: { value },
      create: { key, value, dataType: 'string', category: 'general' }
    });
  }
}
