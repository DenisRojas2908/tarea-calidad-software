import { Router } from 'express';
import { body } from 'express-validator';
import { asyncHandler } from '../../shared/middleware/errorHandler';
import { PagosController } from './pagos.controller';
import { authenticate, authorize } from '../../shared/middleware/auth.middleware';
import { UserRole } from '@prisma/client';

const router = Router();
const pagosController = new PagosController();

/**
 * HU-PAG-001: Procesar Pago Multicanal (Web/App)
 * @route   POST /api/v1/payments/process
 * @access  Private (Cliente)
 */
router.post(
  '/process',
  authenticate,
  authorize(UserRole.CLIENTE),
  [
    body('invoiceIds').isArray({ min: 1 }).withMessage('At least one invoice ID is required'),
    body('paymentMethod').notEmpty().withMessage('Payment method is required'),
    body('gateway').isIn(['STRIPE', 'NIUBIZ', 'YAPE', 'PLIN', 'MANUAL']).withMessage('Invalid gateway'),
  ],
  asyncHandler(pagosController.processPayment)
);

/**
 * HU-PAG-004: Registrar Pago Manual (Agente/Ventanilla)
 * @route   POST /api/v1/payments/manual
 * @access  Private (Operador)
 */
router.post(
  '/manual',
  authenticate,
  authorize(UserRole.OPERADOR_COBRANZA, UserRole.ADMIN_SISTEMA),
  [
    body('customerId').notEmpty().withMessage('Customer ID is required'),
    body('invoiceId').notEmpty().withMessage('Invoice ID is required'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be positive'),
    body('paymentMethod').isIn(['EFECTIVO_VENTANILLA', 'TRANSFERENCIA_BANCARIA']).withMessage('Invalid payment method'),
  ],
  asyncHandler(pagosController.registerManualPayment)
);

/**
 * HU-PAG-006: Configurar Pago Automático
 * @route   POST /api/v1/payments/auto-payment
 * @access  Private (Cliente)
 */
router.post(
  '/auto-payment',
  authenticate,
  authorize(UserRole.CLIENTE),
  [
    body('paymentMethodId').notEmpty().withMessage('Payment method ID is required'),
    body('dayOfMonth').isInt({ min: 1, max: 28 }).withMessage('Day of month must be between 1 and 28'),
  ],
  asyncHandler(pagosController.setupAutoPayment)
);

/**
 * Get Auto-Payment Configuration
 * @route   GET /api/v1/payments/auto-payment
 * @access  Private (Cliente)
 */
router.get(
  '/auto-payment',
  authenticate,
  authorize(UserRole.CLIENTE),
  asyncHandler(pagosController.getAutoPayment)
);

/**
 * Disable Auto-Payment
 * @route   DELETE /api/v1/payments/auto-payment
 * @access  Private (Cliente)
 */
router.delete(
  '/auto-payment',
  authenticate,
  authorize(UserRole.CLIENTE),
  asyncHandler(pagosController.disableAutoPayment)
);

/**
 * Get payment history
 * @route   GET /api/v1/payments/history
 * @access  Private (Cliente)
 */
router.get(
  '/history',
  authenticate,
  authorize(UserRole.CLIENTE),
  asyncHandler(pagosController.getPaymentHistory)
);

/**
 * Get payment by ID
 * @route   GET /api/v1/payments/:id
 * @access  Private
 */
router.get(
  '/:id',
  authenticate,
  asyncHandler(pagosController.getPaymentById)
);

export default router;
