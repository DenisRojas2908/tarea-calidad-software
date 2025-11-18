import { Router } from 'express';
import { asyncHandler } from '../../shared/middleware/errorHandler';
import { MorosidadController } from './morosidad.controller';
import { authenticate, authorize } from '../../shared/middleware/auth.middleware';
import { UserRole } from '@prisma/client';

const router = Router();
const controller = new MorosidadController();

// HU-MOR-001: Ejecutar Proceso de Morosidad (Dunning Batch) - Manual trigger for testing
router.post('/run-dunning', authenticate, authorize(UserRole.ADMIN_SISTEMA), asyncHandler(controller.runDunningProcess));

// Get dunning records for a customer
router.get('/customer/:customerId', authenticate, authorize(UserRole.OPERADOR_COBRANZA, UserRole.GERENTE, UserRole.ADMIN_SISTEMA), asyncHandler(controller.getCustomerDunningRecords));

// Get all overdue accounts
router.get('/overdue', authenticate, authorize(UserRole.OPERADOR_COBRANZA, UserRole.GERENTE, UserRole.ADMIN_SISTEMA), asyncHandler(controller.getOverdueAccounts));

// HU-MOR-007: Suspend dunning process
router.post('/suspend/:invoiceId', authenticate, authorize(UserRole.OPERADOR_COBRANZA, UserRole.ADMIN_SISTEMA), asyncHandler(controller.suspendDunning));

export default router;
