import { Router } from 'express';
import { body } from 'express-validator';
import { asyncHandler } from '../../shared/middleware/errorHandler';
import { IntegracionController } from './integracion.controller';
import { authenticateExternalSystem } from '../../shared/middleware/auth.middleware';

const router = Router();
const integracionController = new IntegracionController();

/**
 * @route   POST /api/v1/invoices
 * @desc    Receive invoice data from billing system (HU-INT-001)
 * @access  External System (OAuth 2.0)
 */
router.post(
  '/',
  authenticateExternalSystem,
  [
    body('customerId').notEmpty().withMessage('Customer ID is required'),
    body('invoiceId').notEmpty().withMessage('Invoice ID is required'),
    body('issueDate').isISO8601().withMessage('Invalid issue date'),
    body('dueDate').isISO8601().withMessage('Invalid due date'),
    body('totalAmount').isFloat({ min: 0 }).withMessage('Total amount must be positive'),
    body('currency').equals('PEN').withMessage('Currency must be PEN'),
    body('billingPeriodStart').isISO8601().withMessage('Invalid billing period start'),
    body('billingPeriodEnd').isISO8601().withMessage('Invalid billing period end'),
    body('tariffType').isIn(['Slab-wise', 'Time-of-use']).withMessage('Invalid tariff type'),
  ],
  asyncHandler(integracionController.receiveInvoice)
);

/**
 * @route   GET /api/v1/invoices/:invoiceId
 * @desc    Get invoice status
 * @access  External System (OAuth 2.0)
 */
router.get(
  '/:invoiceId',
  authenticateExternalSystem,
  asyncHandler(integracionController.getInvoiceStatus)
);

/**
 * @route   GET /api/v1/invoices/customer/:customerId
 * @desc    Get all invoices for a customer
 * @access  External System (OAuth 2.0)
 */
router.get(
  '/customer/:customerId',
  authenticateExternalSystem,
  asyncHandler(integracionController.getCustomerInvoices)
);

export default router;
