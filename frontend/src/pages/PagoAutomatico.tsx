import { useEffect, useState } from 'react';
import { paymentApi, portalApi } from '../services/api';
import { Calendar, CreditCard, AlertCircle, CheckCircle, Power } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

interface AutoPaymentConfig {
  id: string;
  dayOfMonth: number;
  isActive: boolean;
  paymentMethod: {
    id: string;
    type: string;
    last4Digits: string;
    brand?: string;
    expiryMonth?: number;
    expiryYear?: number;
  };
}

interface PaymentMethod {
  id: string;
  type: string;
  last4Digits: string;
  brand?: string;
  expiryMonth?: number;
  expiryYear?: number;
  isDefault: boolean;
}

export default function PagoAutomatico() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoPayment, setAutoPayment] = useState<AutoPaymentConfig | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedMethodId, setSelectedMethodId] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState(15);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [autoPayRes, methodsRes] = await Promise.all([
        paymentApi.getAutoPayment().catch(() => ({ data: { data: { autoPayment: null } } })),
        portalApi.getPaymentMethods()
      ]);

      const autoPayData = autoPayRes.data.data.autoPayment;
      setAutoPayment(autoPayData);

      if (autoPayData) {
        setSelectedMethodId(autoPayData.paymentMethod.id);
        setDayOfMonth(autoPayData.dayOfMonth);
      }

      setPaymentMethods(methodsRes.data.data.paymentMethods);
    } catch (err) {
      console.error('Error loading auto-payment data:', err);
      setError('Error al cargar la configuración');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await paymentApi.setupAutoPayment({
        paymentMethodId: selectedMethodId,
        dayOfMonth
      });

      setSuccess('Pago automático configurado exitosamente');
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al configurar pago automático');
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async () => {
    if (!confirm('¿Estás seguro de desactivar el pago automático?')) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await paymentApi.disableAutoPayment();
      setSuccess('Pago automático desactivado');
      setAutoPayment(null);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al desactivar pago automático');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Cargando configuración..." />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Pago Automático</h1>
        <p className="text-gray-600 mt-2">
          Configure el pago automático de sus facturas para evitar retrasos y cargos por mora.
        </p>
      </div>

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={24} />
          <p>{success}</p>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={24} />
          <p>{error}</p>
        </div>
      )}

      {/* Current Configuration */}
      {autoPayment && (
        <div className="card bg-green-50 border-2 border-green-200">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-green-100 rounded-lg">
                <Power className="text-green-600" size={32} />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 text-lg">Pago Automático Activo</h3>
                <p className="text-gray-700 mt-2">
                  <span className="font-medium">Método de pago:</span>{' '}
                  {autoPayment.paymentMethod.brand} •••• {autoPayment.paymentMethod.last4Digits}
                </p>
                <p className="text-gray-700">
                  <span className="font-medium">Día de cargo:</span> Día {autoPayment.dayOfMonth} de cada mes
                </p>
              </div>
            </div>
            <button
              onClick={handleDisable}
              disabled={saving}
              className="btn-danger"
            >
              Desactivar
            </button>
          </div>
        </div>
      )}

      {/* Configuration Form */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <Calendar className="text-primary-600" size={32} />
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {autoPayment ? 'Modificar Configuración' : 'Activar Pago Automático'}
            </h2>
            <p className="text-sm text-gray-600">
              Sus facturas se cargarán automáticamente el día seleccionado de cada mes
            </p>
          </div>
        </div>

        {paymentMethods.length === 0 ? (
          <div className="text-center py-8">
            <CreditCard className="mx-auto text-gray-300 mb-4" size={48} />
            <p className="text-gray-600 mb-4">
              Debe agregar un método de pago antes de configurar el pago automático
            </p>
            <a href="/metodos-pago" className="btn-primary">
              Agregar Método de Pago
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Payment Method Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Método de Pago
              </label>
              <select
                value={selectedMethodId}
                onChange={(e) => setSelectedMethodId(e.target.value)}
                required
                className="input-field"
                disabled={saving}
              >
                <option value="">Seleccione un método de pago</option>
                {paymentMethods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.brand} •••• {method.last4Digits}
                    {method.expiryMonth && method.expiryYear &&
                      ` (Vence: ${method.expiryMonth}/${method.expiryYear})`
                    }
                  </option>
                ))}
              </select>
            </div>

            {/* Day of Month Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Día del Mes para Cargo Automático
              </label>
              <select
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(parseInt(e.target.value))}
                required
                className="input-field"
                disabled={saving}
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Día {day}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                El cargo se realizará automáticamente este día de cada mes. Si tiene facturas pendientes, se pagarán en esta fecha.
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                type="submit"
                disabled={saving || !selectedMethodId}
                className="btn-primary"
              >
                {saving ? 'Guardando...' : autoPayment ? 'Actualizar Configuración' : 'Activar Pago Automático'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Information Card */}
      <div className="card bg-blue-50">
        <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <AlertCircle size={20} className="text-blue-600" />
          Información Importante
        </h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>El pago automático procesará TODAS sus facturas pendientes en la fecha configurada.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Asegúrese de tener fondos suficientes en su método de pago para evitar rechazos.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Recibirá una notificación después de cada cargo automático.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Puede desactivar el pago automático en cualquier momento.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
