import { useState } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { StripeCardElementOptions } from '@stripe/stripe-js';

interface CardFormProps {
  onSuccess: (paymentMethodId: string, last4: string, brand: string) => void;
  onError: (error: string) => void;
  submitLabel?: string;
  loading?: boolean;
}

const CARD_ELEMENT_OPTIONS: StripeCardElementOptions = {
  style: {
    base: {
      fontSize: '16px',
      color: '#424770',
      fontFamily: '"Inter", sans-serif',
      '::placeholder': {
        color: '#aab7c4',
      },
    },
    invalid: {
      color: '#9e2146',
    },
  },
};

export default function CardForm({ onSuccess, onError, submitLabel = 'Guardar Tarjeta', loading = false }: CardFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      onError('Stripe no está cargado correctamente');
      return;
    }

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      onError('No se pudo cargar el formulario de tarjeta');
      return;
    }

    setProcessing(true);

    try {
      // Create payment method (tokenization) on Stripe's servers
      const { error, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
      });

      if (error) {
        throw new Error(error.message);
      }

      if (!paymentMethod) {
        throw new Error('No se pudo crear el método de pago');
      }

      // Extract card details
      const last4 = paymentMethod.card?.last4 || '0000';
      const brand = paymentMethod.card?.brand || 'unknown';

      // Call parent with payment method token
      onSuccess(paymentMethod.id, last4, brand);

      // Clear the card element
      cardElement.clear();
    } catch (error: any) {
      onError(error.message || 'Error al procesar la tarjeta');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Información de Tarjeta
        </label>
        <div className="p-3 border border-gray-300 rounded-lg bg-white">
          <CardElement options={CARD_ELEMENT_OPTIONS} />
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Para pruebas: 4242 4242 4242 4242 (éxito), 4000 0000 0000 9995 (fondos insuf.)
        </p>
      </div>

      <button
        type="submit"
        disabled={!stripe || processing || loading}
        className="btn-primary w-full"
      >
        {processing || loading ? 'Procesando...' : submitLabel}
      </button>
    </form>
  );
}
