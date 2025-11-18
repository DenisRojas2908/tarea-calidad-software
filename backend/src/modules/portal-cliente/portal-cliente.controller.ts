import { Response } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { PortalClienteService } from './portal-cliente.service';
import { AppError } from '../../shared/middleware/errorHandler';

export class PortalClienteController {
  private service: PortalClienteService;

  constructor() {
    this.service = new PortalClienteService();
  }

  getDashboard = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const dashboard = await this.service.getDashboard(req.user.id);
    res.status(200).json({ status: 'success', data: dashboard });
  };

  getInvoiceHistory = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const invoices = await this.service.getInvoiceHistory(req.user.id);
    res.status(200).json({ status: 'success', data: { invoices } });
  };

  downloadInvoicePDF = async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    // Redirect to PDF URL from invoice
    const invoice = await this.service.getInvoiceHistory(req.user!.id);
    const found = invoice.find(i => i.id === id);
    if (!found || !found.pdfUrl) {
      throw new AppError('PDF not found', 404);
    }
    res.redirect(found.pdfUrl);
  };

  getPaymentHistory = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const payments = await this.service.getPaymentHistory(req.user.id);
    res.status(200).json({ status: 'success', data: { payments } });
  };

  getPaymentMethods = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const methods = await this.service.getPaymentMethods(req.user.id);
    res.status(200).json({ status: 'success', data: { paymentMethods: methods } });
  };

  addPaymentMethod = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const method = await this.service.addPaymentMethod(req.user.id, req.body);
    res.status(201).json({ status: 'success', data: { paymentMethod: method } });
  };

  removePaymentMethod = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const result = await this.service.removePaymentMethod(req.user.id, req.params.id);
    res.status(200).json({ status: 'success', data: result });
  };

  createClaim = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const claim = await this.service.createClaim(req.user.id, req.body);
    res.status(201).json({ status: 'success', data: { claim } });
  };

  getNotifications = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const notifications = await this.service.getNotifications(req.user.id);
    res.status(200).json({ status: 'success', data: { notifications } });
  };

  markNotificationAsRead = async (req: AuthRequest, res: Response) => {
    if (!req.user) throw new AppError('User not authenticated', 401);
    const result = await this.service.markNotificationAsRead(req.user.id, req.params.id);
    res.status(200).json({ status: 'success', data: result });
  };
}
