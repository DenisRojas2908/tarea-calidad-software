import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Elements } from '@stripe/react-stripe-js';
import { useAuthStore } from './store/authStore';
import { getStripe } from './config/stripe';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Pagar from './pages/Pagar';
import Historial from './pages/Historial';
import HistorialPagos from './pages/HistorialPagos';
import MetodosPago from './pages/MetodosPago';
import Notificaciones from './pages/Notificaciones';
import Reclamos from './pages/Reclamos';
import PagoAutomatico from './pages/PagoAutomatico';

// Load Stripe instance
const stripePromise = getStripe();

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <Layout>{children}</Layout> : <Navigate to="/login" />;
}

function App() {
  return (
    <Elements stripe={stripePromise}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/pagar" element={<PrivateRoute><Pagar /></PrivateRoute>} />
          <Route path="/historial" element={<PrivateRoute><Historial /></PrivateRoute>} />
          <Route path="/historial-pagos" element={<PrivateRoute><HistorialPagos /></PrivateRoute>} />
          <Route path="/metodos-pago" element={<PrivateRoute><MetodosPago /></PrivateRoute>} />
          <Route path="/notificaciones" element={<PrivateRoute><Notificaciones /></PrivateRoute>} />
          <Route path="/reclamos" element={<PrivateRoute><Reclamos /></PrivateRoute>} />
          <Route path="/pago-automatico" element={<PrivateRoute><PagoAutomatico /></PrivateRoute>} />
        </Routes>
      </BrowserRouter>
    </Elements>
  );
}

export default App;
