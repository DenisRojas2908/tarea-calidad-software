import { Request, Response } from 'express';
import { AdminService } from './admin.service';

export class AdminController {
  private service: AdminService;

  constructor() {
    this.service = new AdminService();
  }

  getKPIs = async (req: Request, res: Response) => {
    const { startDate, endDate } = req.query;
    const kpis = await this.service.getKPIs(
      startDate ? new Date(startDate as string) : undefined,
      endDate ? new Date(endDate as string) : undefined
    );
    res.status(200).json({ status: 'success', data: kpis });
  };

  getCollectionReport = async (req: Request, res: Response) => {
    const { period } = req.query;
    const report = await this.service.getCollectionReport(period as 'month' | 'year');
    res.status(200).json({ status: 'success', data: { report } });
  };

  getDelinquencyReport = async (req: Request, res: Response) => {
    const report = await this.service.getDelinquencyReport();
    res.status(200).json({ status: 'success', data: { report } });
  };

  getConfig = async (req: Request, res: Response) => {
    const config = await this.service.getConfig();
    res.status(200).json({ status: 'success', data: { config } });
  };

  updateConfig = async (req: Request, res: Response) => {
    const { key } = req.params;
    const { value } = req.body;
    const config = await this.service.updateConfig(key, value);
    res.status(200).json({ status: 'success', data: { config } });
  };
}
