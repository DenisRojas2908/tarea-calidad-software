import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { portalApi } from '../services/api';
import { FileDown } from 'lucide-react';
import { format } from 'date-fns';
import LoadingSpinner from '../components/LoadingSpinner';

export default function Historial() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    try {
      const response = await portalApi.getInvoices();
      setInvoices(response.data.data.invoices);
    } catch (error) {
      console.error('Error loading invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      PAGADO: 'bg-green-100 text-green-800',
      PENDIENTE: 'bg-yellow-100 text-yellow-800',
      VENCIDO: 'bg-red-100 text-red-800',
      EN_RECLAMO: 'bg-blue-100 text-blue-800',
    };
    return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };

  if (loading) return <LoadingSpinner message="Cargando facturas..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">Historial de Facturas</h1>

      <div className="card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">ID Factura</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Periodo</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Monto</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vencimiento</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {invoices.map(invoice => (
                <tr key={invoice.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap font-medium">{invoice.invoiceId}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {format(new Date(invoice.billingPeriodStart), 'MMM yyyy')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap font-bold">
                    S/ {Number(invoice.totalAmount).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    {format(new Date(invoice.dueDate), 'dd/MM/yyyy')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadge(invoice.status)}`}>
                      {invoice.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {/* Botón Pagar para facturas pendientes o vencidas */}
                      {(invoice.status === 'PENDIENTE' || invoice.status === 'VENCIDO') && (
                        <Link
                          to="/pagar"
                          className="btn-primary text-sm py-1 px-3"
                        >
                          Pagar
                        </Link>
                      )}

                      {/* Badge Pagado */}
                      {invoice.status === 'PAGADO' && (
                        <span className="badge badge-success">Pagado</span>
                      )}

                      {/* Indicador En Reclamo */}
                      {invoice.status === 'EN_RECLAMO' && (
                        <span className="badge badge-info">En Reclamo</span>
                      )}

                      {/* Descargar PDF */}
                      {invoice.pdfUrl && (
                        <a
                          href={invoice.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary-600 hover:text-primary-700 flex items-center space-x-1"
                          title="Descargar PDF"
                        >
                          <FileDown size={16} />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
