import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { PagosService } from './pagos.service';
import { AppError } from '../../shared/middleware/errorHandler';

export class PagosController {
  private pagosService: PagosService;

  constructor() {
    this.pagosService = new PagosService();
  }

  processPayment = async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(JSON.stringify(errors.array()), 400);
    }

    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const result = await this.pagosService.processPayment(req.user.id, req.body);

    res.status(result.result.success ? 200 : 400).json({
      status: result.result.success ? 'success' : 'error',
      message: result.result.success ? '¡Pago Exitoso! Su transacción ha sido procesada.' : result.result.errorMessage,
      data: result
    });
  };

  registerManualPayment = async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(JSON.stringify(errors.array()), 400);
    }

    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const payment = await this.pagosService.registerManualPayment(req.user.id, req.body);

    res.status(201).json({
      status: 'success',
      message: 'Manual payment registered successfully',
      data: { payment }
    });
  };

  setupAutoPayment = async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(JSON.stringify(errors.array()), 400);
    }

    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const autoPayment = await this.pagosService.setupAutoPayment(req.user.id, req.body);

    res.status(201).json({
      status: 'success',
      message: 'Auto-payment configured successfully',
      data: { autoPayment }
    });
  };

  getPaymentHistory = async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const payments = await this.pagosService.getPaymentHistory(req.user.id);

    res.status(200).json({
      status: 'success',
      data: { payments }
    });
  };

  getPaymentById = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const payment = await this.pagosService.getPaymentById(id);

    res.status(200).json({
      status: 'success',
      data: { payment }
    });
  };

  getAutoPayment = async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const autoPayment = await this.pagosService.getAutoPayment(req.user.id);

    res.status(200).json({
      status: 'success',
      data: { autoPayment }
    });
  };

  disableAutoPayment = async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    await this.pagosService.disableAutoPayment(req.user.id);

    res.status(200).json({
      status: 'success',
      message: 'Auto-payment disabled successfully'
    });
  };
}
