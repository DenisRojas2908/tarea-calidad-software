import { Router } from 'express';
import { asyncHandler } from '../../shared/middleware/errorHandler';
import { PortalClienteController } from './portal-cliente.controller';
import { authenticate, authorize } from '../../shared/middleware/auth.middleware';
import { UserRole } from '@prisma/client';

const router = Router();
const controller = new PortalClienteController();

// HU-AUT-001: Consultar Deuda Pendiente y Recibo Actual
router.get('/dashboard', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.getDashboard));

// HU-AUT-002: Ver Historial de Facturas y Descargar PDF
router.get('/invoices', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.getInvoiceHistory));
router.get('/invoices/:id/pdf', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.downloadInvoicePDF));

// HU-AUT-003: Ver Historial de Pagos Realizados
router.get('/payments', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.getPaymentHistory));

// HU-AUT-004: Gestionar Métodos de Pago
router.get('/payment-methods', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.getPaymentMethods));
router.post('/payment-methods', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.addPaymentMethod));
router.delete('/payment-methods/:id', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.removePaymentMethod));

// HU-AUT-005: Registrar Reclamo
router.post('/claims', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.createClaim));

// HU-AUT-006: Ver Notificaciones y Alertas
router.get('/notifications', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.getNotifications));
router.patch('/notifications/:id/read', authenticate, authorize(UserRole.CLIENTE), asyncHandler(controller.markNotificationAsRead));

export default router;
