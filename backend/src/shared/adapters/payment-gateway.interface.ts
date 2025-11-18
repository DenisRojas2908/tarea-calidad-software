/**
 * Payment Gateway Interface (Strategy Pattern)
 * Permite intercambiar pasarelas de pago sin modificar el código cliente
 * Cumplimiento PCI DSS: Los adapters manejan datos sensibles vía APIs externas
 */

export enum PaymentResultStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  PENDING = 'PENDING'
}

export interface PaymentRequest {
  amount: number;
  currency: string;
  paymentMethod: {
    type: 'CARD' | 'YAPE' | 'PLIN';
    token?: string;              // Tokenized card (PCI DSS compliant)
    cardNumber?: string;         // Solo para iframe/hosted checkout
    expiryMonth?: number;
    expiryYear?: number;
    cvv?: string;
    phoneNumber?: string;        // For Yape/Plin
  };
  metadata?: {
    customerId?: string;
    invoiceId?: string;
    description?: string;
    stripeCustomerId?: string;  // Required for reusing PaymentMethods in Stripe
  };
}

export interface PaymentResult {
  success: boolean;
  status: PaymentResultStatus;
  transactionId: string;
  amount: number;
  currency: string;
  timestamp: Date;
  errorCode?: string;
  errorMessage?: string;
  gatewayResponse?: any;        // Full response from gateway
}

export interface TokenizeCardRequest {
  cardNumber: string;
  expiryMonth: number;
  expiryYear: number;
  cvv: string;
  cardholderName?: string;
}

export interface TokenizeCardResult {
  success: boolean;
  token: string;
  last4Digits: string;
  brand: string;                 // Visa, Mastercard, etc.
  expiryMonth: number;
  expiryYear: number;
}

export interface IPaymentGateway {
  /**
   * Process a payment transaction
   */
  processPayment(request: PaymentRequest): Promise<PaymentResult>;

  /**
   * Get transaction status by ID
   */
  getTransactionStatus(transactionId: string): Promise<PaymentResult>;

  /**
   * Tokenize a card (PCI DSS compliant)
   */
  tokenizeCard(request: TokenizeCardRequest): Promise<TokenizeCardResult>;

  /**
   * Refund a transaction
   */
  refundTransaction(transactionId: string, amount?: number): Promise<PaymentResult>;
}
