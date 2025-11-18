import { Router } from 'express';
import { asyncHandler } from '../../shared/middleware/errorHandler';
import { AdminController } from './admin.controller';
import { authenticate, authorize } from '../../shared/middleware/auth.middleware';
import { UserRole } from '@prisma/client';

const router = Router();
const controller = new AdminController();

// HU-ADM-004: Dashboard de KPIs
router.get('/dashboard/kpis', authenticate, authorize(UserRole.GERENTE, UserRole.ADMIN_SISTEMA), asyncHandler(controller.getKPIs));
router.get('/reports/collection', authenticate, authorize(UserRole.GERENTE, UserRole.ADMIN_SISTEMA, UserRole.AUDITOR_SUNASS), asyncHandler(controller.getCollectionReport));
router.get('/reports/delinquency', authenticate, authorize(UserRole.GERENTE, UserRole.ADMIN_SISTEMA, UserRole.AUDITOR_SUNASS), asyncHandler(controller.getDelinquencyReport));

// System configuration
router.get('/config', authenticate, authorize(UserRole.ADMIN_SISTEMA), asyncHandler(controller.getConfig));
router.put('/config/:key', authenticate, authorize(UserRole.ADMIN_SISTEMA), asyncHandler(controller.updateConfig));

export default router;
