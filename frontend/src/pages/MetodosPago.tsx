import { useEffect, useState } from 'react';
import { portalApi } from '../services/api';
import { CreditCard, Plus, Trash2, Shield } from 'lucide-react';
import { format } from 'date-fns';
import LoadingSpinner from '../components/LoadingSpinner';
import CardForm from '../components/CardForm';

interface PaymentMethod {
  id: string;
  type: string;
  gateway: string;
  brand?: string;
  last4Digits?: string;
  expiryMonth?: number;
  expiryYear?: number;
  isActive: boolean;
  createdAt: string;
}

export default function MetodosPago() {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [cardType, setCardType] = useState<'TARJETA_CREDITO' | 'TARJETA_DEBITO'>('TARJETA_CREDITO');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  const loadPaymentMethods = async () => {
    try {
      const response = await portalApi.getPaymentMethods();
      setPaymentMethods(response.data.data.paymentMethods);
    } catch (error) {
      console.error('Error loading payment methods:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCardSuccess = async (paymentMethodId: string, last4: string, brand: string) => {
    setSubmitting(true);
    setMessage('');

    try {
      // Send only the token to backend (PCI DSS compliant)
      await portalApi.addPaymentMethod({
        type: cardType,
        gateway: 'STRIPE',
        token: paymentMethodId,
        last4Digits: last4,
        brand: brand
      });

      setMessage('Método de pago agregado exitosamente');
      setShowAddForm(false);
      loadPaymentMethods();
    } catch (error: any) {
      setMessage(error.response?.data?.message || 'Error al agregar método de pago');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardError = (error: string) => {
    setMessage(error);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar este método de pago?')) return;

    try {
      await portalApi.removePaymentMethod(id);
      setMessage('Método de pago eliminado exitosamente');
      loadPaymentMethods();
    } catch (error) {
      console.error('Error removing payment method:', error);
      setMessage('Error al eliminar método de pago');
    }
  };

  const getCardBrandLogo = (brand?: string) => {
    if (!brand) return null;
    const brandLower = brand.toLowerCase();
    if (brandLower.includes('visa')) return '💳 Visa';
    if (brandLower.includes('master')) return '💳 Mastercard';
    if (brandLower.includes('amex')) return '💳 Amex';
    return '💳 ' + brand;
  };

  if (loading) {
    return <LoadingSpinner message="Cargando métodos de pago..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Métodos de Pago</h1>
          <p className="text-gray-600 mt-1">Gestiona tus tarjetas guardadas de forma segura</p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={20} />
            Agregar Tarjeta
          </button>
        )}
      </div>

      <div className="card bg-blue-50 border border-blue-200">
        <div className="flex items-start gap-3">
          <Shield className="text-blue-600 flex-shrink-0" size={24} />
          <div>
            <h3 className="font-semibold text-blue-900">Seguridad PCI DSS</h3>
            <p className="text-sm text-blue-800 mt-1">
              Tus datos de tarjeta están protegidos mediante tokenización. Nunca almacenamos
              tu número de tarjeta completo ni tu CVV. Cumplimos con los estándares PCI DSS.
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div className={`card ${message.includes('exitosamente') ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <p className={message.includes('exitosamente') ? 'text-green-800' : 'text-red-800'}>
            {message}
          </p>
        </div>
      )}

      {showAddForm && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900">Agregar Nueva Tarjeta</h2>
            <button
              onClick={() => setShowAddForm(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de Tarjeta
              </label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as 'TARJETA_CREDITO' | 'TARJETA_DEBITO')}
                className="input-field"
              >
                <option value="TARJETA_CREDITO">Tarjeta de Crédito</option>
                <option value="TARJETA_DEBITO">Tarjeta de Débito</option>
              </select>
            </div>

            <CardForm
              onSuccess={handleCardSuccess}
              onError={handleCardError}
              loading={submitting}
            />

            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="btn-secondary w-full"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4">Tarjetas Guardadas</h2>

        {paymentMethods.length === 0 ? (
          <div className="card text-center py-12">
            <CreditCard className="mx-auto text-gray-300 mb-4" size={48} />
            <p className="text-gray-500">No tienes tarjetas guardadas</p>
            <button
              onClick={() => setShowAddForm(true)}
              className="btn-primary mt-4 mx-auto"
            >
              Agregar tu primera tarjeta
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentMethods.map((method) => (
              <div
                key={method.id}
                className="card bg-gradient-to-br from-gray-700 to-gray-900 text-white"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-sm opacity-75">
                      {method.type.replace(/_/g, ' ')}
                    </p>
                    <p className="text-lg font-semibold mt-1">
                      {getCardBrandLogo(method.brand)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(method.id)}
                    className="text-red-300 hover:text-red-100 transition-colors"
                    title="Eliminar tarjeta"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span className="text-2xl tracking-wider">
                    •••• •••• •••• {method.last4Digits}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <div>
                    <p className="opacity-75">Vencimiento</p>
                    <p className="font-medium">
                      {method.expiryMonth?.toString().padStart(2, '0')}/{method.expiryYear}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="opacity-75">Agregada</p>
                    <p className="font-medium">
                      {format(new Date(method.createdAt), 'dd/MM/yyyy')}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
