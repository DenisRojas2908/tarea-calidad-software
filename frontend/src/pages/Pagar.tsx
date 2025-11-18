import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { portalApi, paymentApi } from '../services/api';
import { CreditCard, Smartphone } from 'lucide-react';
import CardForm from '../components/CardForm';

interface SavedPaymentMethod {
  id: string;
  type: string;
  brand?: string;
  last4Digits?: string;
}

export default function Pagar() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState('TARJETA_CREDITO');
  const [savedMethods, setSavedMethods] = useState<SavedPaymentMethod[]>([]);
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [useNewCard, setUseNewCard] = useState(false);
  const [newCardToken, setNewCardToken] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadInvoices();
    loadPaymentMethods();
  }, []);

  const loadInvoices = async () => {
    try {
      const response = await portalApi.getInvoices();
      const pendingInvoices = response.data.data.invoices.filter(
        (inv: any) => inv.status === 'PENDIENTE' || inv.status === 'VENCIDO'
      );
      setInvoices(pendingInvoices);
    } catch (error) {
      console.error('Error loading invoices:', error);
    }
  };

  const loadPaymentMethods = async () => {
    try {
      const response = await portalApi.getPaymentMethods();
      const methods = response.data.data.paymentMethods.filter(
        (m: any) => m.type === 'TARJETA_CREDITO' || m.type === 'TARJETA_DEBITO'
      );
      setSavedMethods(methods);

      // Auto-select first saved method if available
      if (methods.length > 0 && !selectedMethodId) {
        setSelectedMethodId(methods[0].id);
      }
    } catch (error) {
      console.error('Error loading payment methods:', error);
    }
  };

  const handleCardSuccess = (paymentMethodId: string) => {
    setNewCardToken(paymentMethodId);
  };

  const handleCardError = (error: string) => {
    setMessage(error);
  };

  const handleInvoiceToggle = (id: string) => {
    setSelectedInvoices(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const totalAmount = invoices
    .filter(inv => selectedInvoices.includes(inv.id))
    .reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

  const handlePayment = async () => {
    if (selectedInvoices.length === 0) {
      setMessage('Seleccione al menos una factura para pagar');
      return;
    }

    // For card payments, require either saved method or new card token
    if (paymentMethod === 'TARJETA_CREDITO' || paymentMethod === 'TARJETA_DEBITO') {
      if (!useNewCard && !selectedMethodId) {
        setMessage('Por favor seleccione un método de pago');
        return;
      }
      if (useNewCard && !newCardToken) {
        setMessage('Por favor complete la información de la tarjeta');
        return;
      }
    }

    setLoading(true);
    setMessage('');

    try {
      // HU-PAG-001: Procesar Pago Multicanal
      const paymentData: any = {
        invoiceIds: selectedInvoices,
        paymentMethod,
        gateway: 'STRIPE',
      };

      // Include payment method info
      if (paymentMethod === 'TARJETA_CREDITO' || paymentMethod === 'TARJETA_DEBITO') {
        if (useNewCard) {
          paymentData.cardData = { token: newCardToken };
        } else {
          paymentData.paymentMethodId = selectedMethodId;
        }
      }

      const response = await paymentApi.processPayment(paymentData);

      if (response.data.result.success) {
        setMessage('¡Pago Exitoso! Su transacción ha sido procesada.');
        setTimeout(() => navigate('/'), 2000);
      } else {
        setMessage(response.data.result.errorMessage || 'El pago fue rechazado');
      }
    } catch (error: any) {
      setMessage(error.response?.data?.message || 'Error al procesar el pago');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Realizar Pago</h1>

      {message && (
        <div className={`p-4 rounded-lg ${message.includes('Exitoso') ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {message}
        </div>
      )}

      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Facturas Pendientes</h2>
        {invoices.length === 0 ? (
          <p className="text-gray-600">No tienes facturas pendientes</p>
        ) : (
          <div className="space-y-3">
            {invoices.map(invoice => (
              <label key={invoice.id} className="flex items-center p-4 border rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={selectedInvoices.includes(invoice.id)}
                  onChange={() => handleInvoiceToggle(invoice.id)}
                  className="mr-3 h-5 w-5"
                />
                <div className="flex-1">
                  <div className="flex justify-between">
                    <span className="font-medium">{invoice.invoiceId}</span>
                    <span className="text-lg font-bold">S/ {Number(invoice.totalAmount).toFixed(2)}</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    Vence: {new Date(invoice.dueDate).toLocaleDateString()} | Estado: {invoice.status}
                  </p>
                </div>
              </label>
            ))}
          </div>
        )}
      </div>

      {selectedInvoices.length > 0 && (
        <div className="card">
          <h2 className="text-xl font-semibold mb-4">Método de Pago</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <button
              onClick={() => setPaymentMethod('TARJETA_CREDITO')}
              className={`p-4 border-2 rounded-lg flex items-center space-x-3 ${paymentMethod === 'TARJETA_CREDITO' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'}`}
            >
              <CreditCard />
              <div className="text-left">
                <div className="font-medium">Tarjeta de Crédito/Débito</div>
                <div className="text-xs text-gray-600">Visa, Mastercard</div>
              </div>
            </button>
            <button
              onClick={() => setPaymentMethod('YAPE')}
              className={`p-4 border-2 rounded-lg flex items-center space-x-3 ${paymentMethod === 'YAPE' ? 'border-primary-500 bg-primary-50' : 'border-gray-200'}`}
            >
              <Smartphone />
              <div className="text-left">
                <div className="font-medium">Yape</div>
                <div className="text-xs text-gray-600">Pago móvil</div>
              </div>
            </button>
          </div>

          {(paymentMethod === 'TARJETA_CREDITO' || paymentMethod === 'TARJETA_DEBITO') && (
            <div className="mb-6 space-y-4">
              <h3 className="font-semibold text-gray-900">Seleccionar Tarjeta</h3>

              {/* Saved Payment Methods */}
              {savedMethods.length > 0 && !useNewCard && (
                <div className="space-y-2">
                  {savedMethods.map((method) => (
                    <label
                      key={method.id}
                      className={`flex items-center p-4 border-2 rounded-lg cursor-pointer ${
                        selectedMethodId === method.id ? 'border-primary-500 bg-primary-50' : 'border-gray-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.id}
                        checked={selectedMethodId === method.id}
                        onChange={() => setSelectedMethodId(method.id)}
                        className="mr-3"
                      />
                      <CreditCard className="mr-3" size={20} />
                      <div className="flex-1">
                        <div className="font-medium">{method.brand?.toUpperCase() || 'Card'}</div>
                        <div className="text-sm text-gray-600">•••• •••• •••• {method.last4Digits}</div>
                      </div>
                    </label>
                  ))}
                  <button
                    onClick={() => setUseNewCard(true)}
                    className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                  >
                    + Usar nueva tarjeta
                  </button>
                </div>
              )}

              {/* New Card Form */}
              {(savedMethods.length === 0 || useNewCard) && (
                <div>
                  {useNewCard && (
                    <button
                      onClick={() => {
                        setUseNewCard(false);
                        setNewCardToken('');
                      }}
                      className="text-primary-600 hover:text-primary-700 text-sm font-medium mb-4"
                    >
                      ← Usar tarjeta guardada
                    </button>
                  )}
                  <CardForm
                    onSuccess={handleCardSuccess}
                    onError={handleCardError}
                    submitLabel="Continuar"
                    loading={loading}
                  />
                </div>
              )}
            </div>
          )}

          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex justify-between items-center text-2xl font-bold">
              <span>Total a Pagar:</span>
              <span>S/ {totalAmount.toFixed(2)}</span>
            </div>
          </div>

          <button
            onClick={handlePayment}
            disabled={loading}
            className="btn-primary w-full mt-4"
          >
            {loading ? 'Procesando...' : `Pagar S/ ${totalAmount.toFixed(2)}`}
          </button>
        </div>
      )}
    </div>
  );
}
