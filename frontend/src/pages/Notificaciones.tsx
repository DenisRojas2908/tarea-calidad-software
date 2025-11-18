import { useEffect, useState } from 'react';
import { portalApi } from '../services/api';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Bell, CheckCircle, AlertTriangle, Info, XCircle } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

interface Notification {
  id: string;
  type: string;
  subject: string;
  message: string;
  sentAt: string;
  isRead: boolean;
  readAt?: string;
}

export default function Notificaciones() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      const response = await portalApi.getNotifications();
      setNotifications(response.data.data.notifications);
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await portalApi.markNotificationAsRead(id);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n)
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'PAGO_EXITOSO':
        return <CheckCircle className="text-green-500" size={24} />;
      case 'PAGO_FALLIDO':
        return <XCircle className="text-red-500" size={24} />;
      case 'MORA':
      case 'AVISO_CORTE':
        return <AlertTriangle className="text-orange-500" size={24} />;
      default:
        return <Info className="text-blue-500" size={24} />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'PAGO_EXITOSO':
        return 'bg-green-100 text-green-800';
      case 'PAGO_FALLIDO':
        return 'bg-red-100 text-red-800';
      case 'MORA':
      case 'AVISO_CORTE':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const filteredNotifications = filter === 'unread'
    ? notifications.filter(n => !n.isRead)
    : notifications;

  const unreadCount = notifications.filter(n => !n.isRead).length;

  if (loading) {
    return <LoadingSpinner message="Cargando notificaciones..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Notificaciones</h1>
          <p className="text-gray-600 mt-1">
            {unreadCount > 0 ? `Tienes ${unreadCount} notificación(es) sin leer` : 'No tienes notificaciones sin leer'}
          </p>
        </div>
        <Bell className="text-gray-400" size={32} />
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          Todas ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'unread'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          No leídas ({unreadCount})
        </button>
      </div>

      {filteredNotifications.length === 0 ? (
        <div className="card text-center py-12">
          <Bell className="mx-auto text-gray-300 mb-4" size={48} />
          <p className="text-gray-500">
            {filter === 'unread' ? 'No tienes notificaciones sin leer' : 'No tienes notificaciones'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={`card hover:shadow-md transition-shadow ${
                !notification.isRead ? 'border-l-4 border-blue-500 bg-blue-50' : ''
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-1">
                  {getIcon(notification.type)}
                </div>

                <div className="flex-grow">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-grow">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">
                          {notification.subject}
                        </h3>
                        <span className={`text-xs px-2 py-1 rounded ${getTypeColor(notification.type)}`}>
                          {notification.type.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p className="text-gray-700 mb-2">{notification.message}</p>

                      <p className="text-sm text-gray-500">
                        {format(new Date(notification.sentAt), "dd 'de' MMMM 'de' yyyy, HH:mm", { locale: es })}
                      </p>
                    </div>

                    {!notification.isRead && (
                      <button
                        onClick={() => markAsRead(notification.id)}
                        className="btn-secondary text-sm whitespace-nowrap"
                      >
                        Marcar como leída
                      </button>
                    )}
                  </div>

                  {notification.isRead && notification.readAt && (
                    <p className="text-xs text-gray-400 mt-2">
                      Leída el {format(new Date(notification.readAt), "dd/MM/yyyy HH:mm", { locale: es })}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
