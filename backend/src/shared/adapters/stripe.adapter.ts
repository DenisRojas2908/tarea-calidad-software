import Stripe from 'stripe';
import { IPaymentGateway, PaymentRequest, PaymentResult, PaymentResultStatus, TokenizeCardRequest, TokenizeCardResult } from './payment-gateway.interface';
import { logger } from '../utils/logger';

/**
 * Stripe Adapter (Real Integration - Sandbox Mode)
 * HU-PAG-002: Integrar Pasarela de Pago (Bancos - Tarjetas C/D)
 * Cumplimiento PCI DSS: Usa tokenización de Stripe
 */
export class StripeAdapter implements IPaymentGateway {
  private stripe: Stripe;

  constructor() {
    const apiKey = process.env.STRIPE_SECRET_KEY;

    // Validate that Stripe API key is configured
    if (!apiKey) {
      const error = 'STRIPE_SECRET_KEY environment variable is not set. Please configure Stripe API keys in .env file.';
      logger.error(error);
      throw new Error(error);
    }

    // Validate that it's not a dummy/placeholder key
    if (apiKey === 'sk_test_default' || apiKey === 'sk_test_dummy' || apiKey.includes('dummy') || apiKey.includes('default')) {
      const error = `Invalid Stripe API key detected: ${apiKey.substring(0, 12)}... Please configure a real Stripe API key in .env file.`;
      logger.error(error);
      throw new Error(error);
    }

    // Validate key format (should start with sk_test_ or sk_live_)
    if (!apiKey.startsWith('sk_test_') && !apiKey.startsWith('sk_live_')) {
      const error = `Invalid Stripe API key format: ${apiKey.substring(0, 12)}... Key should start with 'sk_test_' or 'sk_live_'`;
      logger.error(error);
      throw new Error(error);
    }

    logger.info(`Stripe adapter initialized with ${apiKey.startsWith('sk_test_') ? 'TEST' : 'LIVE'} mode key`);

    this.stripe = new Stripe(apiKey, {
      apiVersion: '2023-10-16'
    });
  }

  async processPayment(request: PaymentRequest): Promise<PaymentResult> {
    try {
      logger.info(`Processing Stripe payment: ${request.amount} ${request.currency}`);

      // Convert amount to cents (Stripe requirement)
      const amountInCents = Math.round(request.amount * 100);

      // Create payment intent with customer (if provided)
      // This allows PaymentMethods to be reused
      const paymentIntentData: Stripe.PaymentIntentCreateParams = {
        amount: amountInCents,
        currency: request.currency.toLowerCase(),
        payment_method: request.paymentMethod.token,
        confirm: true,
        automatic_payment_methods: {
          enabled: true,
          allow_redirects: 'never'
        },
        metadata: {
          customerId: request.metadata?.customerId || '',
          invoiceId: request.metadata?.invoiceId || '',
          description: request.metadata?.description || ''
        }
      };

      // Add customer if provided (required for reusing payment methods)
      if (request.metadata?.stripeCustomerId) {
        paymentIntentData.customer = request.metadata.stripeCustomerId;
        logger.info(`Using Stripe customer: ${request.metadata.stripeCustomerId}`);
      }

      const paymentIntent = await this.stripe.paymentIntents.create(paymentIntentData);

      logger.info(`Stripe payment intent created: ${paymentIntent.id}`);

      // Map Stripe status to our status
      const status = this.mapStripeStatus(paymentIntent.status);

      return {
        success: paymentIntent.status === 'succeeded',
        status,
        transactionId: paymentIntent.id,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        gatewayResponse: paymentIntent
      };
    } catch (error: any) {
      logger.error('Stripe payment failed:', error);

      return {
        success: false,
        status: PaymentResultStatus.FAILED,
        transactionId: `failed_${Date.now()}`,
        amount: request.amount,
        currency: request.currency,
        timestamp: new Date(),
        errorCode: error.code || 'UNKNOWN_ERROR',
        errorMessage: this.mapStripeError(error),
        gatewayResponse: error
      };
    }
  }

  async getTransactionStatus(transactionId: string): Promise<PaymentResult> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(transactionId);

      const status = this.mapStripeStatus(paymentIntent.status);

      return {
        success: paymentIntent.status === 'succeeded',
        status,
        transactionId: paymentIntent.id,
        amount: paymentIntent.amount / 100, // Convert from cents
        currency: paymentIntent.currency.toUpperCase(),
        timestamp: new Date(paymentIntent.created * 1000),
        gatewayResponse: paymentIntent
      };
    } catch (error: any) {
      throw new Error(`Failed to get transaction status: ${error.message}`);
    }
  }

  async tokenizeCard(request: TokenizeCardRequest): Promise<TokenizeCardResult> {
    try {
      // Create payment method (tokenization)
      const paymentMethod = await this.stripe.paymentMethods.create({
        type: 'card',
        card: {
          number: request.cardNumber,
          exp_month: request.expiryMonth,
          exp_year: request.expiryYear,
          cvc: request.cvv
        }
      });

      return {
        success: true,
        token: paymentMethod.id,
        last4Digits: paymentMethod.card?.last4 || '0000',
        brand: paymentMethod.card?.brand || 'unknown',
        expiryMonth: paymentMethod.card?.exp_month || request.expiryMonth,
        expiryYear: paymentMethod.card?.exp_year || request.expiryYear
      };
    } catch (error: any) {
      throw new Error(`Card tokenization failed: ${error.message}`);
    }
  }

  /**
   * Create a Stripe Customer
   * Required for reusing PaymentMethods multiple times
   */
  async createCustomer(email: string, metadata?: Record<string, string>): Promise<string> {
    try {
      logger.info(`Creating Stripe customer for email: ${email}`);

      const customer = await this.stripe.customers.create({
        email,
        metadata: metadata || {}
      });

      logger.info(`Stripe customer created: ${customer.id}`);
      return customer.id;
    } catch (error: any) {
      logger.error('Failed to create Stripe customer:', error);
      throw new Error(`Failed to create Stripe customer: ${error.message}`);
    }
  }

  /**
   * Attach a PaymentMethod to a Stripe Customer
   * This allows the PaymentMethod to be reused for future payments
   */
  async attachPaymentMethodToCustomer(paymentMethodId: string, customerId: string): Promise<void> {
    try {
      logger.info(`Attaching payment method ${paymentMethodId} to customer ${customerId}`);

      await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId
      });

      logger.info(`Payment method successfully attached to customer`);
    } catch (error: any) {
      logger.error('Failed to attach payment method to customer:', error);
      throw new Error(`Failed to attach payment method: ${error.message}`);
    }
  }

  async refundTransaction(transactionId: string, amount?: number): Promise<PaymentResult> {
    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: transactionId,
        amount: amount ? Math.round(amount * 100) : undefined
      });

      return {
        success: refund.status === 'succeeded',
        status: refund.status === 'succeeded' ? PaymentResultStatus.SUCCESS : PaymentResultStatus.PENDING,
        transactionId: refund.id,
        amount: refund.amount / 100,
        currency: refund.currency.toUpperCase(),
        timestamp: new Date(),
        gatewayResponse: refund
      };
    } catch (error: any) {
      throw new Error(`Refund failed: ${error.message}`);
    }
  }

  /**
   * Map Stripe status to our PaymentResultStatus
   */
  private mapStripeStatus(stripeStatus: string): PaymentResultStatus {
    switch (stripeStatus) {
      case 'succeeded':
        return PaymentResultStatus.SUCCESS;
      case 'processing':
      case 'requires_action':
      case 'requires_confirmation':
        return PaymentResultStatus.PENDING;
      default:
        return PaymentResultStatus.FAILED;
    }
  }

  /**
   * Map Stripe errors to user-friendly messages
   * HU-PAG-001: Reglas de Negocio N° 10-13
   */
  private mapStripeError(error: any): string {
    switch (error.code) {
      case 'card_declined':
        if (error.decline_code === 'insufficient_funds') {
          return 'Transacción Rechazada: Fondos insuficientes. Por favor, intente con otro método de pago.';
        }
        return 'Transacción Rechazada: El banco emisor ha denegado la transacción. Por favor, contacte a su banco.';
      case 'expired_card':
        return 'Transacción Rechazada: La tarjeta ha expirado.';
      case 'incorrect_cvc':
        return 'Transacción Rechazada: El código de seguridad (CVV) es incorrecto.';
      case 'processing_error':
        return 'Error de procesamiento. Por favor, intente nuevamente.';
      default:
        return error.message || 'Error desconocido al procesar el pago.';
    }
  }
}
