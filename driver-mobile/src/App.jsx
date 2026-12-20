import Summary from './pages/Summary';
import { BrowserRouter as Router, Routes, Route, Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Login from './pages/Login';
import DeliveryApp from './pages/DeliveryApp';
import DeliveryStatus from './pages/DeliveryStatus';
import RouteOverview from './pages/RouteOverview';
import MapView from './pages/MapView';
import Profile from './pages/Profile';
import RefuelForm from './pages/RefuelForm';
import RequireAuth from './components/RequireAuth';
import ErrorBoundary from './components/ErrorBoundary';
import BottomNav from './components/BottomNav';
import { ParcelsProvider } from './context/ParcelsContext';
import { useLocale, LanguageSwitcher } from './i18n';

function ParcelsLayout() {
  return <ParcelsProvider><Outlet /></ParcelsProvider>;
}

function AuthShell() {
  const { t } = useLocale();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();


  const fullName =
    [localStorage.getItem('userName'), localStorage.getItem('userSurname')]
      .filter(Boolean)
      .join(' ') || 'Driver';
  const role = (localStorage.getItem('userRole') || 'driver').toUpperCase();
  const initial = (localStorage.getItem('userName') || role || 'D')[0]?.toUpperCase() || 'D';

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  if (location.pathname.startsWith('/delivery/')) return <Outlet/>;
  const logout = () => {
    ['token', 'userId', 'userRole', 'userName', 'userSurname', 'workStartTime'].forEach(k => localStorage.removeItem(k));
    setSidebarOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <button
        type="button"
        aria-label={t("Apri menu")}
        onClick={() => setSidebarOpen(true)}
        className="fixed top-3 left-3 z-40 inline-flex items-center justify-center rounded-xl p-2 text-slate-700 bg-white border border-slate-200 shadow"
      >
        ☰
      </button>

      <div className="fixed top-3 right-3 z-40"><LanguageSwitcher /></div>

      {sidebarOpen && (
        <button
          type="button"
          aria-label={t("Chiudi menu")}
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40"
        />
      )}

      <aside
        className={[
          'fixed top-0 left-0 z-50 h-full w-72 bg-white border-r border-slate-200',
          'transition-transform duration-300 flex flex-col',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="p-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">{initial}</div>
            <div>
              <p className="font-bold text-slate-900">{fullName}</p>
              <p className="text-xs text-slate-500">{role}</p>
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-1">
          {[
            { to: '/', icon: '📦', label: 'Consegne' },
            { to: '/map', icon: '🗺️', label: 'Mappa' },
            { to: '/route', icon: '📋', label: 'Rotta' },
            { to: '/refuel', icon: '⛽', label: 'Rifornimento' },
            { to: '/profile', icon: '👤', label: 'Profilo' },
          ].map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-lg font-medium ${isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'}`
              }
            >
              {item.icon} {t(item.label)}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 mt-auto border-t border-slate-200">
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-lg bg-red-600 text-white py-2.5 font-semibold"
          >
            {t("Logout")}
          </button>
        </div>
      </aside>

      <main className="pb-16">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  );
}

export default function App() {
  const { t } = useLocale();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="text-5xl mb-4 animate-bounce">🚗</div>
          <p className="text-xl font-bold text-slate-900">Logsy Driver</p>
          <p className="text-sm text-slate-500 mt-2">{t("Caricamento...")}</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<RequireAuth />}>
          <Route element={<ParcelsLayout />}>
            <Route element={<AuthShell />}>
              <Route path="/"             element={<DeliveryApp />} />
              <Route path="/delivery/:id" element={<DeliveryStatus />} />
              <Route path="/route"        element={<RouteOverview />} />
              <Route path="/summary" element={<Summary/>}/>
              <Route path="/scanner" element={<DeliveryApp key="scanner" scanner/>}/>
              <Route path="/map"          element={<MapView />} />
              <Route path="/refuel"      element={<RefuelForm />} />
              <Route path="/profile"      element={<Profile />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Router>
    </ErrorBoundary>
  );
}
