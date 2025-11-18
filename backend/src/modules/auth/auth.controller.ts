import { Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import { AuthService } from './auth.service';
import { AppError } from '../../shared/middleware/errorHandler';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  register = async (req: AuthRequest, res: Response) => {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(JSON.stringify(errors.array()), 400);
    }

    const { email, password, firstName, lastName, documentType, documentNumber, phone, address, district } = req.body;

    const result = await this.authService.register({
      email,
      password,
      firstName,
      lastName,
      documentType,
      documentNumber,
      phone,
      address,
      district
    });

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      data: result
    });
  };

  login = async (req: AuthRequest, res: Response) => {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      throw new AppError(JSON.stringify(errors.array()), 400);
    }

    const { email, password } = req.body;

    const result = await this.authService.login(email, password);

    res.status(200).json({
      status: 'success',
      message: 'Login successful',
      data: result
    });
  };

  refreshToken = async (req: AuthRequest, res: Response) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new AppError('Refresh token is required', 400);
    }

    const result = await this.authService.refreshToken(refreshToken);

    res.status(200).json({
      status: 'success',
      data: result
    });
  };

  getCurrentUser = async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('User not authenticated', 401);
    }

    const user = await this.authService.getUserById(req.user.id);

    res.status(200).json({
      status: 'success',
      data: { user }
    });
  };
}
