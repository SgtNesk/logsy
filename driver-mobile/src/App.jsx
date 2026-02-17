import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Login from './pages/Login';
import DeliveryApp from './pages/DeliveryApp';
import DeliveryStatus from './pages/DeliveryStatus';
import RouteOverview from './pages/RouteOverview';
import RequireAuth from './components/RequireAuth';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Check auth on app load
    const token = localStorage.getItem('token');
    if (token) {
      setReady(true);
    } else {
      setReady(true);
    }
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800">
        <div className="text-white text-center">
          <div className="text-4xl mb-4">🚗</div>
          <p className="text-xl font-semibold">Logsy Driver</p>
          <p className="text-sm text-slate-400 mt-2">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route element={<RequireAuth />}>
          <Route path="/" element={<DeliveryApp />} />
          <Route path="/delivery/:id" element={<DeliveryStatus />} />
          <Route path="/route" element={<RouteOverview />} />
        </Route>
      </Routes>
    </Router>
  );
}
