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
import Tracking from './pages/Tracking';
import Shipments from './pages/Shipments';
import TrackingPage from './pages/TrackingPage';

function App() {
  // Fetch CSRF token and initialize Socket.io on app load
  useEffect(() => {
    fetchCSRFToken();
    initSocket();
    
    // Listen for real-time parcel status changes
    document.addEventListener('parcelStatusChanged', (event) => {
      console.log('📦 Parcel status updated:', event.detail);
      // Dispatch custom event that can be listened to by detail pages/dashboard
    });
    
    return () => {
      document.removeEventListener('parcelStatusChanged', () => {});
    };
  }, []);

  return (
    <ErrorBoundary>
    <Router>
      <SidebarProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />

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

            {/* L9 — Shipping module */}
            <Route path="/shipments" element={<Shipments />} />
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
