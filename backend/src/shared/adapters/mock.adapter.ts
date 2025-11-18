import { IPaymentGateway, PaymentRequest, PaymentResult, PaymentResultStatus, TokenizeCardRequest, TokenizeCardResult } from './payment-gateway.interface';
import { logger } from '../utils/logger';

/**
 * Mock Payment Gateway Adapter
 * Para testing y desarrollo local
 * Simula respuestas de pasarela basadas en datos de prueba del PDF (Casos de Prueba HU-PAG-001)
 */
export class MockGatewayAdapter implements IPaymentGateway {
  async processPayment(request: PaymentRequest): Promise<PaymentResult> {
    logger.info(`MockGateway: Processing payment ${request.amount} ${request.currency}`);

    // Simulate processing delay
    await this.delay(1000);

    const transactionId = `mock_txn_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Test scenarios based on PDF test data (PA-PAG-01.01 to PA-PAG-01.04)
    const cardNumber = request.paymentMethod.cardNumber || '';

    // PA-PAG-01.01: Success scenario (4242...4242)
    if (cardNumber.includes('4242')) {
      return {
        success: true,
        status: PaymentResultStatus.SUCCESS,
        transactionId,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        gatewayResponse: { mockData: true, scenario: 'success' }
      };
    }

    // PA-PAG-01.02: Insufficient funds (4000...9995)
    if (cardNumber.includes('9995')) {
      return {
        success: false,
        status: PaymentResultStatus.FAILED,
        transactionId,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        errorCode: 'insufficient_funds',
        errorMessage: 'Transacción Rechazada: Fondos insuficientes. Por favor, intente con otro método de pago.',
        gatewayResponse: { mockData: true, scenario: 'insufficient_funds' }
      };
    }

    // PA-PAG-01.03: Expired card (4000...0069)
    if (cardNumber.includes('0069')) {
      return {
        success: false,
        status: PaymentResultStatus.FAILED,
        transactionId,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        errorCode: 'card_expired',
        errorMessage: 'Transacción Rechazada: La tarjeta ha expirado.',
        gatewayResponse: { mockData: true, scenario: 'card_expired' }
      };
    }

    // PA-PAG-01.04: Invalid CVV (4000...0127)
    if (cardNumber.includes('0127')) {
      return {
        success: false,
        status: PaymentResultStatus.FAILED,
        transactionId,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        errorCode: 'invalid_cvc',
        errorMessage: 'Transacción Rechazada: El código de seguridad (CVV) es incorrecto.',
        gatewayResponse: { mockData: true, scenario: 'invalid_cvv' }
      };
    }

    // Default: success for any other card
    return {
      success: true,
      status: PaymentResultStatus.SUCCESS,
      transactionId,
      amount: request.amount,
      currency: request.currency,
      timestamp: new Date(),
      gatewayResponse: { mockData: true, scenario: 'default_success' }
    };
  }

  async getTransactionStatus(transactionId: string): Promise<PaymentResult> {
    return {
      success: true,
      status: PaymentResultStatus.SUCCESS,
      transactionId,
      amount: 100,
      currency: 'PEN',
      timestamp: new Date(),
      gatewayResponse: { mockData: true }
    };
  }

  async tokenizeCard(request: TokenizeCardRequest): Promise<TokenizeCardResult> {
    const last4 = request.cardNumber.slice(-4);
    const brand = request.cardNumber.startsWith('4') ? 'Visa' : 'Mastercard';

    return {
      success: true,
      token: `mock_pm_${Date.now()}`,
      last4Digits: last4,
      brand,
      expiryMonth: request.expiryMonth,
      expiryYear: request.expiryYear
    };
  }

  async refundTransaction(transactionId: string, amount?: number): Promise<PaymentResult> {
    return {
      success: true,
      status: PaymentResultStatus.SUCCESS,
      transactionId: `mock_refund_${Date.now()}`,
      amount: amount || 0,
      currency: 'PEN',
      timestamp: new Date(),
      gatewayResponse: { mockData: true }
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
