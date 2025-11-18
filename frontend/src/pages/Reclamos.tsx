import { useState } from 'react';
import { portalApi } from '../services/api';
import { AlertCircle, CheckCircle, FileText } from 'lucide-react';

export default function Reclamos() {
  const [formData, setFormData] = useState({
    subject: '',
    category: '',
    description: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [claimId, setClaimId] = useState('');

  const categories = [
    { value: 'FACTURACION', label: 'Facturación' },
    { value: 'SERVICIO', label: 'Calidad del Servicio' },
    { value: 'CONSUMO', label: 'Consumo/Medidor' },
    { value: 'COBRANZA', label: 'Cobranza' },
    { value: 'ATENCION', label: 'Atención al Cliente' },
    { value: 'OTROS', label: 'Otros' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const response = await portalApi.createClaim(formData);
      const createdClaim = response.data.data.claim;
      setClaimId(createdClaim.claimId);
      setSuccess(true);

      // Reset form
      setFormData({
        subject: '',
        category: '',
        description: '',
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error al crear el reclamo. Por favor intente nuevamente.');
      console.error('Error creating claim:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Registro de Reclamos</h1>
        <p className="text-gray-600 mt-2">
          Complete el formulario para registrar su reclamo. Nos pondremos en contacto con usted a la brevedad.
        </p>
      </div>

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={24} />
          <div>
            <p className="font-semibold">Reclamo registrado exitosamente</p>
            <p className="text-sm mt-1">
              Su número de reclamo es: <span className="font-mono font-bold">{claimId}</span>
            </p>
            <p className="text-sm mt-1">
              Recibirá una notificación cuando haya actualizaciones sobre su reclamo.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={24} />
          <div>
            <p className="font-semibold">Error al registrar reclamo</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
        </div>
      )}

      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <FileText className="text-primary-600" size={32} />
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Formulario de Reclamo</h2>
            <p className="text-sm text-gray-600">Todos los campos son obligatorios</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject */}
          <div>
            <label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-2">
              Asunto del Reclamo
            </label>
            <input
              type="text"
              id="subject"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              required
              maxLength={200}
              className="input-field"
              placeholder="Ej: Factura con cargo incorrecto"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Resuma brevemente su reclamo (máximo 200 caracteres)
            </p>
          </div>

          {/* Category */}
          <div>
            <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
              Categoría
            </label>
            <select
              id="category"
              name="category"
              value={formData.category}
              onChange={handleChange}
              required
              className="input-field"
              disabled={loading}
            >
              <option value="">Seleccione una categoría</option>
              {categories.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Seleccione la categoría que mejor describa su reclamo
            </p>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              Descripción Detallada
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              rows={6}
              className="input-field resize-none"
              placeholder="Describa detalladamente su reclamo, incluyendo fechas, montos y cualquier información relevante..."
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Proporcione la mayor cantidad de detalles posible para ayudarnos a resolver su reclamo
            </p>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={() => {
                setFormData({ subject: '', category: '', description: '' });
                setError('');
                setSuccess(false);
              }}
              className="btn-secondary"
              disabled={loading}
            >
              Limpiar Formulario
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !formData.subject || !formData.category || !formData.description}
            >
              {loading ? 'Registrando...' : 'Registrar Reclamo'}
            </button>
          </div>
        </form>
      </div>

      {/* Information Card */}
      <div className="card bg-blue-50">
        <h3 className="font-semibold text-gray-900 mb-2">Información Importante</h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Los reclamos son atendidos en un plazo máximo de 15 días hábiles.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Recibirá notificaciones sobre el estado de su reclamo en la sección de Notificaciones.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Guarde su número de reclamo para futuras consultas.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary-600 font-bold">•</span>
            <span>Para consultas adicionales puede comunicarse con nuestra central telefónica al 01-317-8000.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
