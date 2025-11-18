import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  register: (data: any) => api.post('/auth/register', data),
};

export const portalApi = {
  getDashboard: () => api.get('/portal/dashboard'),
  getInvoices: () => api.get('/portal/invoices'),
  getPayments: () => api.get('/portal/payments'),
  getPaymentMethods: () => api.get('/portal/payment-methods'),
  addPaymentMethod: (data: any) => api.post('/portal/payment-methods', data),
  removePaymentMethod: (id: string) => api.delete(`/portal/payment-methods/${id}`),
  getNotifications: () => api.get('/portal/notifications'),
  markNotificationAsRead: (id: string) => api.patch(`/portal/notifications/${id}/read`),
  createClaim: (data: { subject: string; description: string; category: string }) =>
    api.post('/portal/claims', data),
};

export const paymentApi = {
  processPayment: (data: any) => api.post('/payments/process', data),
  getHistory: () => api.get('/payments/history'),
  setupAutoPayment: (data: { paymentMethodId: string; dayOfMonth: number }) =>
    api.post('/payments/auto-payment', data),
  getAutoPayment: () => api.get('/payments/auto-payment'),
  disableAutoPayment: () => api.delete('/payments/auto-payment'),
};

export default api;
