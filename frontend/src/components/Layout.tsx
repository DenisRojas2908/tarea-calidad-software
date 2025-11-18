import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { Home, CreditCard, FileText, DollarSign, Bell, LogOut, Menu, X, AlertTriangle, Zap } from 'lucide-react';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-primary-700 text-white shadow-lg">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-8">
              <h1 className="text-xl font-bold">SEDAPAL</h1>
              <div className="hidden md:flex space-x-4">
                <Link to="/" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <Home size={18} />
                  <span>Dashboard</span>
                </Link>
                <Link to="/pagar" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <CreditCard size={18} />
                  <span>Pagar</span>
                </Link>
                <Link to="/historial" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <FileText size={18} />
                  <span>Facturas</span>
                </Link>
                <Link to="/historial-pagos" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <DollarSign size={18} />
                  <span>Pagos</span>
                </Link>
                <Link to="/reclamos" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <AlertTriangle size={18} />
                  <span>Reclamos</span>
                </Link>
                <Link to="/pago-automatico" className="flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                  <Zap size={18} />
                  <span>Pago Auto</span>
                </Link>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/notificaciones" className="hover:bg-primary-600 p-2 rounded">
                <Bell size={20} />
              </Link>
              <div className="hidden md:block text-sm">
                {user?.customer?.firstName} {user?.customer?.lastName}
              </div>
              <button onClick={handleLogout} className="hidden md:flex items-center space-x-1 hover:bg-primary-600 px-3 py-2 rounded">
                <LogOut size={18} />
                <span>Salir</span>
              </button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden hover:bg-primary-600 p-2 rounded"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-primary-700 text-white shadow-lg">
          <div className="container mx-auto px-4 py-4 space-y-2">
            <div className="border-b border-primary-600 pb-3 mb-3">
              <p className="text-sm font-medium">
                {user?.customer?.firstName} {user?.customer?.lastName}
              </p>
              <p className="text-xs text-primary-200">{user?.email}</p>
            </div>
            <Link
              to="/"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <Home size={18} />
              <span>Dashboard</span>
            </Link>
            <Link
              to="/pagar"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <CreditCard size={18} />
              <span>Pagar</span>
            </Link>
            <Link
              to="/historial"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <FileText size={18} />
              <span>Facturas</span>
            </Link>
            <Link
              to="/historial-pagos"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <DollarSign size={18} />
              <span>Pagos</span>
            </Link>
            <Link
              to="/reclamos"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <AlertTriangle size={18} />
              <span>Reclamos</span>
            </Link>
            <Link
              to="/pago-automatico"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <Zap size={18} />
              <span>Pago Automático</span>
            </Link>
            <Link
              to="/notificaciones"
              onClick={closeMobileMenu}
              className="flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded"
            >
              <Bell size={18} />
              <span>Notificaciones</span>
            </Link>
            <button
              onClick={() => {
                closeMobileMenu();
                handleLogout();
              }}
              className="w-full flex items-center space-x-2 hover:bg-primary-600 px-3 py-2 rounded text-left"
            >
              <LogOut size={18} />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
