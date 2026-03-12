import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import RequireAuth from './components/RequireAuth';
import ErrorBoundary from './components/ErrorBoundary';
import { SidebarProvider } from './context/SidebarContext';
import { fetchCSRFToken } from './utils/api';
import { initSocket } from './utils/socket';

// Pages
import Login from './pages/Login';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Vehicles from './pages/Vehicles';
import VehicleDetail from './pages/VehicleDetail';
import Employees from './pages/Employees';
import EmployeeDetail from './pages/EmployeeDetail';
import Warehouse from './pages/Warehouse';
import Report from './pages/Report';
import RouteDetail from './pages/RouteDetail';
import MyDeliveries from './pages/MyDeliveries';
import Archivio from './pages/Archivio';
import RoutesPage from './pages/Routes';
import UsersAdmin from './pages/UsersAdmin';
import Refuels from './pages/Refuels';
import Maintenance from './pages/Maintenance';
import Fines from './pages/Fines';
import AuditLog from './pages/AuditLog';
import Scadenzario from './pages/Scadenzario';
import NotificationRules from './pages/NotificationRules';
import NotificationCenter from './pages/NotificationCenter';
import Tracking from './pages/Tracking';
import Shipments from './pages/Shipments';
import TrackingPage from './pages/TrackingPage';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Security from './pages/Security';

function App() {
  // Fetch CSRF token and initialize Socket.io on app load
  useEffect(() => {
    fetchCSRFToken();
    initSocket();

    const onParcelStatusChanged = () => {
      // event relay hook reserved for future cross-page sync
    };
    document.addEventListener('parcelStatusChanged', onParcelStatusChanged);

    return () => {
      document.removeEventListener('parcelStatusChanged', onParcelStatusChanged);
    };
  }, []);

  return (
    <ErrorBoundary>
    <Router>
      <SidebarProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Protected routes */}
          <Route element={<RequireAuth />}>
            {/* Dashboard */}
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Fleet Management */}
            <Route path="/vehicles" element={<Vehicles />} />
            <Route path="/vehicles/:plate" element={<VehicleDetail />} />
            <Route path="/refuels" element={<Refuels />} />
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/fines" element={<Fines />} />

            {/* Personnel Management */}
            <Route path="/employees" element={<Employees />} />
            <Route path="/employees/:id" element={<EmployeeDetail />} />

            {/* Warehouse/Parcels */}
            <Route path="/warehouse" element={<Warehouse />} />

            {/* Routes/Deliveries */}
            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/routes/:id" element={<RouteDetail />} />
            <Route path="/my-deliveries" element={<MyDeliveries />} />

            {/* Archive */}
            <Route path="/archivio" element={<Archivio />} />

            {/* Admin */}
            <Route path="/admin-utenti" element={<UsersAdmin />} />
            <Route path="/users-admin" element={<UsersAdmin />} />

            {/* Reports */}
            <Route path="/report" element={<Report />} />

            {/* Administration */}
            <Route path="/users" element={<UsersAdmin />} />

            {/* L3 — Audit & Scadenzario */}
            <Route path="/audit" element={<AuditLog />} />
            <Route path="/scadenzario" element={<Scadenzario />} />

            {/* Notifications */}
            <Route path="/notification-rules" element={<NotificationRules />} />
            <Route path="/notifications" element={<NotificationCenter />} />

            {/* L9 — Shipping module */}
            <Route path="/shipments" element={<Shipments />} />

            {/* Security — 2FA setup */}
            <Route path="/security" element={<Security />} />
          </Route>

          {/* Fallback */}
          {/* L7: Public tracking — no auth required */}
          <Route path="/tracking" element={<Tracking />} />
          <Route path="/tracking/:code" element={<Tracking />} />

          {/* L9: Public shipment tracking page */}
          <Route path="/track/:tracking" element={<TrackingPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SidebarProvider>
    </Router>
    </ErrorBoundary>
  );
}

export default App;
