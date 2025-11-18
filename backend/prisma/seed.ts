import { PrismaClient, UserRole, InvoiceStatus, TariffType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Clean up existing test users and their data
  console.log('🧹 Cleaning up existing test users and their data...');

  // First, find the customers
  const existingCustomers = await prisma.customer.findMany({
    where: {
      documentNumber: {
        in: ['12345678', '87654321']
      }
    },
    select: { id: true }
  });

  const customerIds = existingCustomers.map(c => c.id);

  if (customerIds.length > 0) {
    // Delete in dependency order: payments → invoices → customers → users

    // 1. Delete payments
    await prisma.payment.deleteMany({
      where: {
        customerId: {
          in: customerIds
        }
      }
    });

    // 2. Delete invoices
    await prisma.invoice.deleteMany({
      where: {
        customerId: {
          in: customerIds
        }
      }
    });
  }

  // 3. Delete users (this will cascade delete customers)
  await prisma.user.deleteMany({
    where: {
      email: {
        in: ['sedapal@test.com', 'sedapal2@test.com']
      }
    }
  });

  // 4. Final cleanup - delete any remaining customers with these document numbers
  await prisma.customer.deleteMany({
    where: {
      documentNumber: {
        in: ['12345678', '87654321']
      }
    }
  });

  console.log('✅ Cleanup complete');

  // Hash password for test users
  const passwordHash = await bcrypt.hash('prueba', 10);

  // Create User 1: sedapal@test.com
  const user1 = await prisma.user.upsert({
    where: { email: 'sedapal@test.com' },
    update: {},
    create: {
      email: 'sedapal@test.com',
      password: passwordHash,
      role: UserRole.CLIENTE,
      customer: {
        create: {
          customerId: 'CUST-SEED-001',
          firstName: 'Juan',
          lastName: 'Pérez',
          documentType: 'DNI',
          documentNumber: '12345678',
          phone: '987654321',
          address: 'Av. Los Olivos 123, San Isidro',
          district: 'San Isidro',
        }
      }
    },
    include: { customer: true }
  });

  console.log(`✅ Created user: ${user1.email}`);

  // Create invoices for User 1
  if (user1.customer) {
    const today = new Date();
    const lastMonth = new Date(today);
    lastMonth.setMonth(lastMonth.getMonth() - 1);

    const twoMonthsAgo = new Date(today);
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

    const nextMonth = new Date(today);
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const invoices1 = await prisma.invoice.createMany({
      data: [
        {
          invoiceId: 'INV-SEED-001-01',
          customerId: user1.customer.id,
          billingPeriodStart: twoMonthsAgo,
          billingPeriodEnd: lastMonth,
          issueDate: lastMonth,
          dueDate: new Date(lastMonth.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 85.50,
          consumptionM3: 25.5,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.VENCIDO,
        },
        {
          invoiceId: 'INV-SEED-001-02',
          customerId: user1.customer.id,
          billingPeriodStart: lastMonth,
          billingPeriodEnd: today,
          issueDate: today,
          dueDate: new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 120.75,
          consumptionM3: 35.2,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.PENDIENTE,
        },
        {
          invoiceId: 'INV-SEED-001-03',
          customerId: user1.customer.id,
          billingPeriodStart: today,
          billingPeriodEnd: nextMonth,
          issueDate: nextMonth,
          dueDate: new Date(nextMonth.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 95.00,
          consumptionM3: 28.0,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.PENDIENTE,
        }
      ]
    });

    console.log(`✅ Created ${invoices1.count} invoices for ${user1.email}`);
  }

  // Create User 2: sedapal2@test.com
  const user2 = await prisma.user.upsert({
    where: { email: 'sedapal2@test.com' },
    update: {},
    create: {
      email: 'sedapal2@test.com',
      password: passwordHash,
      role: UserRole.CLIENTE,
      customer: {
        create: {
          customerId: 'CUST-SEED-002',
          firstName: 'María',
          lastName: 'González',
          documentType: 'DNI',
          documentNumber: '87654321',
          phone: '987654322',
          address: 'Jr. Las Flores 456, Miraflores',
          district: 'Miraflores',
        }
      }
    },
    include: { customer: true }
  });

  console.log(`✅ Created user: ${user2.email}`);

  // Create invoices for User 2
  if (user2.customer) {
    const today = new Date();
    const lastMonth = new Date(today);
    lastMonth.setMonth(lastMonth.getMonth() - 1);

    const twoMonthsAgo = new Date(today);
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

    const threeMonthsAgo = new Date(today);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const invoices2 = await prisma.invoice.createMany({
      data: [
        {
          invoiceId: 'INV-SEED-002-01',
          customerId: user2.customer.id,
          billingPeriodStart: threeMonthsAgo,
          billingPeriodEnd: twoMonthsAgo,
          issueDate: twoMonthsAgo,
          dueDate: new Date(twoMonthsAgo.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 145.30,
          consumptionM3: 42.0,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.VENCIDO,
        },
        {
          invoiceId: 'INV-SEED-002-02',
          customerId: user2.customer.id,
          billingPeriodStart: twoMonthsAgo,
          billingPeriodEnd: lastMonth,
          issueDate: lastMonth,
          dueDate: new Date(lastMonth.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 110.50,
          consumptionM3: 32.5,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.VENCIDO,
        },
        {
          invoiceId: 'INV-SEED-002-03',
          customerId: user2.customer.id,
          billingPeriodStart: lastMonth,
          billingPeriodEnd: today,
          issueDate: today,
          dueDate: new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000),
          totalAmount: 98.25,
          consumptionM3: 29.0,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.PENDIENTE,
        },
        {
          invoiceId: 'INV-SEED-002-04',
          customerId: user2.customer.id,
          billingPeriodStart: today,
          billingPeriodEnd: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000),
          issueDate: new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000),
          dueDate: new Date(today.getTime() + 20 * 24 * 60 * 60 * 1000),
          totalAmount: 105.00,
          consumptionM3: 31.0,
          tariffType: TariffType.SLAB_WISE,
          status: InvoiceStatus.PENDIENTE,
        }
      ]
    });

    console.log(`✅ Created ${invoices2.count} invoices for ${user2.email}`);
  }

  console.log('');
  console.log('🎉 Seed completed successfully!');
  console.log('');
  console.log('Test Users Created:');
  console.log('-------------------');
  console.log('1. Email: sedapal@test.com');
  console.log('   Password: prueba');
  console.log('   Invoices: 3 (1 VENCIDO, 2 PENDIENTE)');
  console.log('');
  console.log('2. Email: sedapal2@test.com');
  console.log('   Password: prueba');
  console.log('   Invoices: 4 (2 VENCIDO, 2 PENDIENTE)');
  console.log('');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
