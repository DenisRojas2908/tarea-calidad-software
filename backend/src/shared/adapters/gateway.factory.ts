import { IPaymentGateway } from './payment-gateway.interface';
import { StripeAdapter } from './stripe.adapter';
import { MockGatewayAdapter } from './mock.adapter';
import { PaymentGateway } from '@prisma/client';

/**
 * Payment Gateway Factory
 * Returns the appropriate gateway adapter based on configuration
 * Allows easy switching between real and mock implementations
 */
export class PaymentGatewayFactory {
  static getGateway(gatewayType: PaymentGateway): IPaymentGateway {
    switch (gatewayType) {
      case PaymentGateway.STRIPE:
        return new StripeAdapter();

      case PaymentGateway.NIUBIZ:
        // TODO: Implement NiubizAdapter when credentials are available
        return new MockGatewayAdapter();

      case PaymentGateway.YAPE:
        // TODO: Implement YapeAdapter when credentials are available
        return new MockGatewayAdapter();

      case PaymentGateway.PLIN:
        // TODO: Implement PlinAdapter when credentials are available
        return new MockGatewayAdapter();

      case PaymentGateway.MANUAL:
        // Manual payments don't need gateway processing
        return new MockGatewayAdapter();

      default:
        throw new Error(`Unsupported gateway: ${gatewayType}`);
    }
  }

  /**
   * Get gateway by payment method type
   */
  static getGatewayByMethod(methodType: string): IPaymentGateway {
    switch (methodType) {
      case 'TARJETA_CREDITO':
      case 'TARJETA_DEBITO':
        // Use Stripe for card payments (can be configured)
        return new StripeAdapter();

      case 'YAPE':
        return new MockGatewayAdapter(); // YapeAdapter when ready

      case 'PLIN':
        return new MockGatewayAdapter(); // PlinAdapter when ready

      default:
        return new MockGatewayAdapter();
    }
  }
}
