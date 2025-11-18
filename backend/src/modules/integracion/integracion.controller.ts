import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { IntegracionService } from './integracion.service';
import { AppError } from '../../shared/middleware/errorHandler';

export class IntegracionController {
  private integracionService: IntegracionService;

  constructor() {
    this.integracionService = new IntegracionService();
  }

  /**
   * HU-INT-001: Recibir Datos de Facturación
   * Endpoint que el Sistema de Facturación llama cuando genera una nueva factura
   */
  receiveInvoice = async (req: Request, res: Response) => {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(`Validation error: ${JSON.stringify(errors.array())}`, 400);
    }

    const invoiceData = req.body;

    const result = await this.integracionService.receiveInvoice(invoiceData);

    res.status(201).json({
      status: 'success',
      message: 'Invoice received and registered successfully',
      data: result
    });
  };

  getInvoiceStatus = async (req: Request, res: Response) => {
    const { invoiceId } = req.params;

    const invoice = await this.integracionService.getInvoiceStatus(invoiceId);

    res.status(200).json({
      status: 'success',
      data: { invoice }
    });
  };

  getCustomerInvoices = async (req: Request, res: Response) => {
    const { customerId } = req.params;

    const invoices = await this.integracionService.getCustomerInvoices(customerId);

    res.status(200).json({
      status: 'success',
      data: { invoices }
    });
  };
}
