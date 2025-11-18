import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { portalApi } from '../services/api';
import { AlertTriangle, FileText, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import LoadingSpinner from '../components/LoadingSpinner';

export default function Dashboard() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const response = await portalApi.getDashboard();
      setDashboard(response.data.data);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Cargando dashboard..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Bienvenido, {dashboard?.customer?.name}</p>
      </div>

      {/* HU-AUT-001: Consultar Deuda Pendiente y Recibo Actual */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card bg-gradient-to-br from-red-50 to-red-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-red-600 font-medium">Deuda Vencida</p>
              <p className="text-3xl font-bold text-red-700 mt-1">
                S/ {dashboard?.totalOverdue?.toFixed(2) || '0.00'}
              </p>
              <p className="text-xs text-red-600 mt-1">
                {dashboard?.overdueInvoicesCount || 0} factura(s)
              </p>
            </div>
            <AlertTriangle className="text-red-400" size={48} />
          </div>
          {dashboard?.totalOverdue > 0 && (
            <Link to="/pagar" className="btn-primary mt-4 block text-center">
              Pagar Ahora
            </Link>
          )}
        </div>

        <div className="card bg-gradient-to-br from-blue-50 to-blue-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-600 font-medium">Último Recibo</p>
              {dashboard?.latestInvoice ? (
                <>
                  <p className="text-3xl font-bold text-blue-700 mt-1">
                    S/ {Number(dashboard.latestInvoice.amount).toFixed(2)}
                  </p>
                  <p className="text-xs text-blue-600 mt-1">
                    Vence: {format(new Date(dashboard.latestInvoice.dueDate), 'dd/MM/yyyy', { locale: es })}
                  </p>
                  <p className="text-xs text-blue-600">
                    {dashboard.latestInvoice.isPaid ? '✓ Pagado' : '⏳ Pendiente'}
                  </p>
                </>
              ) : (
                <p className="text-sm text-gray-500 mt-1">No hay recibos</p>
              )}
            </div>
            <FileText className="text-blue-400" size={48} />
          </div>
        </div>

        <div className="card bg-gradient-to-br from-green-50 to-green-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-600 font-medium">Notificaciones</p>
              <p className="text-3xl font-bold text-green-700 mt-1">
                {dashboard?.unreadNotifications || 0}
              </p>
              <p className="text-xs text-green-600 mt-1">Sin leer</p>
            </div>
            <CreditCard className="text-green-400" size={48} />
          </div>
          <Link to="/notificaciones" className="btn-secondary mt-4 block text-center">
            Ver Notificaciones
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Acciones Rápidas</h2>
          <div className="space-y-3">
            <Link to="/pagar" className="btn-primary block text-center">
              Realizar Pago
            </Link>
            <Link to="/historial" className="btn-secondary block text-center">
              Ver Historial de Facturas
            </Link>
            <Link to="/metodos-pago" className="btn-secondary block text-center">
              Gestionar Métodos de Pago
            </Link>
          </div>
        </div>

        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Información</h2>
          <div className="space-y-2 text-sm">
            <p><span className="font-medium">ID Cliente:</span> {dashboard?.customer?.id}</p>
            <p><span className="font-medium">Email:</span> {dashboard?.customer?.email}</p>
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-xs text-blue-800">
                💡 Configura el pago automático para evitar cargos por mora
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
