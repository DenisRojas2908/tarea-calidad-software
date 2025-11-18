import { Request, Response } from 'express';
import { MorosidadService } from './morosidad.service';

export class MorosidadController {
  private service: MorosidadService;

  constructor() {
    this.service = new MorosidadService();
  }

  runDunningProcess = async (req: Request, res: Response) => {
    const results = await this.service.executeDunningProcess();
    res.status(200).json({
      status: 'success',
      message: 'Dunning process completed',
      data: results
    });
  };

  getCustomerDunningRecords = async (req: Request, res: Response) => {
    const { customerId } = req.params;
    const records = await this.service.getCustomerDunningRecords(customerId);
    res.status(200).json({
      status: 'success',
      data: { records }
    });
  };

  getOverdueAccounts = async (req: Request, res: Response) => {
    const accounts = await this.service.getOverdueAccounts();
    res.status(200).json({
      status: 'success',
      data: { accounts }
    });
  };

  suspendDunning = async (req: Request, res: Response) => {
    // This is handled automatically by the dunning process
    res.status(200).json({
      status: 'success',
      message: 'Dunning suspension is handled automatically based on claims and agreements'
    });
  };
}
