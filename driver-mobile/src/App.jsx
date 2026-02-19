import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Login from './pages/Login';
import DeliveryApp from './pages/DeliveryApp';
import DeliveryStatus from './pages/DeliveryStatus';
import RouteOverview from './pages/RouteOverview';
import MapView from './pages/MapView';
import Profile from './pages/Profile';
import RequireAuth from './components/RequireAuth';
import { ParcelsProvider } from './context/ParcelsContext';

function ParcelsLayout() {
  return <ParcelsProvider><Outlet /></ParcelsProvider>;
}

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-2">
        <div className="text-center">
          <div className="text-5xl mb-4 animate-bounce">🚗</div>
          <p className="text-xl font-bold text-white">Logsy Driver</p>
          <p className="text-sm text-slate-400 mt-2">Caricamento...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<RequireAuth />}>
          <Route element={<ParcelsLayout />}>
            <Route path="/"             element={<DeliveryApp />} />
            <Route path="/delivery/:id" element={<DeliveryStatus />} />
            <Route path="/route"        element={<RouteOverview />} />
            <Route path="/map"          element={<MapView />} />
            <Route path="/profile"      element={<Profile />} />
          </Route>
        </Route>
      </Routes>
    </Router>
  );
}
