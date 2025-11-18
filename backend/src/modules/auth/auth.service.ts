import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../../shared/config/database';
import { AppError } from '../../shared/middleware/errorHandler';
import { UserRole } from '@prisma/client';
import { logger } from '../../shared/utils/logger';

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  documentType: string;
  documentNumber: string;
  phone?: string;
  address?: string;
  district?: string;
}

export class AuthService {
  private readonly JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
  private readonly JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

  async register(data: RegisterData) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email }
    });

    if (existingUser) {
      throw new AppError('User with this email already exists', 400);
    }

    // Check if customer ID already exists
    const existingCustomer = await prisma.customer.findUnique({
      where: { documentNumber: data.documentNumber }
    });

    if (existingCustomer) {
      throw new AppError('Customer with this document number already exists', 400);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Generate unique customer ID (simulating external system ID)
    const customerId = `CUST-${Date.now()}-${Math.random().toString(36).substring(7).toUpperCase()}`;

    // Create user and customer in transaction
    const user = await prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        role: UserRole.CLIENTE,
        customer: {
          create: {
            customerId,
            firstName: data.firstName,
            lastName: data.lastName,
            documentType: data.documentType,
            documentNumber: data.documentNumber,
            phone: data.phone,
            address: data.address,
            district: data.district
          }
        }
      },
      include: {
        customer: true
      }
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE',
        entity: 'User',
        entityId: user.id,
        description: `New user registered: ${user.email}`,
        newData: { email: user.email, role: user.role }
      }
    });

    logger.info(`New user registered: ${user.email} (${user.id})`);

    // Generate JWT token
    const token = this.generateToken(user.id, user.email, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        customer: user.customer
      },
      token
    };
  }

  async login(email: string, password: string) {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: { customer: true }
    });

    if (!user) {
      throw new AppError('Invalid credentials', 401);
    }

    if (!user.isActive) {
      throw new AppError('User account is inactive', 403);
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new AppError('Invalid credentials', 401);
    }

    // Create audit log
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id,
        description: `User logged in: ${user.email}`
      }
    });

    logger.info(`User logged in: ${user.email} (${user.id})`);

    // Generate JWT token
    const token = this.generateToken(user.id, user.email, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        customer: user.customer
      },
      token
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const decoded = jwt.verify(refreshToken, this.JWT_SECRET) as {
        id: string;
        email: string;
        role: UserRole;
      };

      const user = await prisma.user.findUnique({
        where: { id: decoded.id }
      });

      if (!user || !user.isActive) {
        throw new AppError('Invalid token', 401);
      }

      const newToken = this.generateToken(user.id, user.email, user.role);

      return { token: newToken };
    } catch (error) {
      throw new AppError('Invalid or expired refresh token', 401);
    }
  }

  async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        customer: true
      }
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return user;
  }

  private generateToken(id: string, email: string, role: UserRole): string {
    // @ts-ignore - jsonwebtoken types issue with expiresIn
    return jwt.sign(
      { id, email, role },
      this.JWT_SECRET,
      { expiresIn: this.JWT_EXPIRES_IN }
    );
  }
  // --- CÓDIGO FASE REFACTOR ---
  public validarPasswordSeguro(password: string): boolean {
      return password.length >= 8;
  }
}
