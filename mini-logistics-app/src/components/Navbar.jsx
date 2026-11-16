import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSidebar } from "../context/SidebarContext";
import { API_URL, fetchWithAuth } from "../utils/api";
import { useI18n } from "../i18n/I18nProvider";
import LanguageSwitcher from "./LanguageSwitcher";

// ─── Struttura sidebar con sottomenu ──────────────────────────────────────────
const SIDEBAR_GROUPS = [
  {
    label: "Generale",
    items: [
      { label: "Home", icon: "🏠", href: "/" },
      { label: "Dashboard", icon: "📊", href: "/dashboard" },
    ],
  },
  {
    label: "Flotta",
    icon: "🚚",
    items: [
      { label: "Veicoli", icon: "🚌", href: "/vehicles" },
      { label: "Rifornimenti", icon: "⛽", href: "/refuels" },
      { label: "Manutenzioni", icon: "🔧", href: "/maintenance" },
      { label: "Multe", icon: "💸", href: "/fines" },
    ],
  },
  {
    label: "Personale",
    icon: "👥",
    items: [
      { label: "Dipendenti", icon: "👤", href: "/employees" },
      { label: "Utenti Admin", icon: "🛡️", href: "/admin-utenti" },
    ],
  },
  {
    label: "Operazioni",
    icon: "📦",
    items: [
      { label: "Magazzino", icon: "🏭", href: "/warehouse" },
      { label: "Spedizioni", icon: "📦", href: "/shipments" },
      { label: "Rotte", icon: "🗺️", href: "/routes" },
      { label: "Archivio", icon: "📚", href: "/archivio" },
    ],
  },
  {
    label: "Analytics",
    icon: "📈",
    items: [
      { label: "Report", icon: "📊", href: "/report" },
      { label: "Audit Log", icon: "📋", href: "/audit" },
      { label: "Scadenzario", icon: "📅", href: "/scadenzario" },
      { label: "Notifiche", icon: "🔔", href: "/notifications" },
      { label: "Regole Notifica", icon: "⚙️", href: "/notification-rules" },
    ],
  },
];

// Macro link visibili nella top-navbar
const MACRO_NAV = [
  { label: "Home", href: "/" },
  { label: "Veicoli", href: "/vehicles" },
  { label: "Magazzino", href: "/warehouse" },
  { label: "Dipendenti", href: "/employees" },
  { label: "Archivio", href: "/archivio" },
];

// ─── Componente gruppo sidebar ────────────────────────────────────────────────
function SidebarGroup({ group, currentPath, onClose, defaultOpen }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(defaultOpen || false);

  // Auto-apri se un item del gruppo è attivo
  useEffect(() => {
    const anyActive = group.items.some(
      (i) => currentPath === i.href || (i.href !== "/" && currentPath.startsWith(i.href))
    );
    if (anyActive) setOpen(true);
  }, [currentPath]);

  // Gruppo senza label collassabile (es. "Generale") → mostra sempre
  if (!group.icon) {
    return (
      <div className="mb-2">
        <p className="px-3 mb-1 text-[10px] uppercase tracking-widest text-slate-500 font-semibold">
          {t(group.label)}
        </p>
        <ul className="space-y-0.5">
          {group.items.map((item) => {
            const active =
              currentPath === item.href ||
              (item.href !== "/" && currentPath.startsWith(item.href));
            return (
              <li key={item.href}>
                <Link
                  to={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                    active
                      ? "bg-blue-600 text-white font-semibold"
                      : "text-slate-300 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  <span className="w-5 text-center">{item.icon}</span>
                  {t(item.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // Gruppo collassabile con sottomenu
  const anyActive = group.items.some(
    (i) => currentPath === i.href || (i.href !== "/" && currentPath.startsWith(i.href))
  );

  return (
    <div className="mb-1">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold transition ${
          anyActive ? "text-blue-300" : "text-slate-300 hover:text-white"
        } hover:bg-slate-700`}
      >
        <span className="flex items-center gap-3">
          <span className="w-5 text-center">{group.icon}</span>
          {t(group.label)}
        </span>
        <span className={`text-xs transition-transform duration-200 ${open ? "rotate-90" : ""}`}>▶</span>
      </button>

      {open && (
        <ul className="mt-0.5 ml-4 pl-4 border-l border-slate-700 space-y-0.5">
          {group.items.map((item) => {
            const active =
              currentPath === item.href ||
              (item.href !== "/" && currentPath.startsWith(item.href));
            return (
              <li key={item.href}>
                <Link
                  to={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition ${
                    active
                      ? "bg-blue-600 text-white font-semibold"
                      : "text-slate-400 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  <span className="w-4 text-center text-base">{item.icon}</span>
                  {t(item.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─── Componente principale Navbar ─────────────────────────────────────────────
export default function Navbar() {
  const { t } = useI18n();
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationError, setNotificationError] = useState(false);
  const { sidebarOpen, setSidebarOpen } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();
  const notifRef = useRef(null);

  const token = localStorage.getItem("token");

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const [listRes, countRes] = await Promise.all([
        fetch(`${API_URL}/api/notifications`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_URL}/api/notifications/count/unread`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (listRes.ok) {
        const data = await listRes.json();
        setNotifications(Array.isArray(data) ? data.slice(0, 8) : []);
      }
      if (countRes.ok) {
        const data = await countRes.json();
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (_) {}
  };

  const markAllAsRead = async () => {
    if (!token) return;
    setNotificationError(false);
    try {
      // Server requires CSRF; use the shared client for refresh and retry.
      const response = await fetchWithAuth('/api/notifications/read/all', { method: 'PUT' });
      if (!response.ok) throw new Error('mark read failed');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      setNotificationError(true);
    }
  };

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then(setUser)
      .catch(() => { localStorage.removeItem("token"); setUser(null); });

    fetchNotifications();
    const id = setInterval(fetchNotifications, 30000);

    const onNewNotif = (e) => {
      setUnreadCount((c) => c + 1);
      setNotifications((prev) => [e.detail, ...prev].slice(0, 8));
    };
    window.addEventListener("newNotification", onNewNotif);

    // Chiudi dropdown notifiche clicking fuori
    const onOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    const onEscape = (e) => { if (e.key === "Escape") setShowNotifications(false); };
    document.addEventListener("keydown", onEscape);

    return () => {
      clearInterval(id);
      window.removeEventListener("newNotification", onNewNotif);
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    navigate("/login");
  };

  const currentPath = location.pathname;

  return (
    <>
      {/* ── Top Navbar ─────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 bg-slate-900 text-white shadow-lg z-50 border-b border-slate-700">
        <div className="flex items-center justify-between px-4 h-14">

          {/* Sinistra: hamburger + logo + macro links */}
          <div className="flex items-center gap-6">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex items-center gap-2 hover:opacity-80 transition focus:outline-none"
              aria-label="Menu"
            >
              <span className="text-xl">☰</span>
              <span className="text-lg font-bold hidden sm:block">🚚 Logsy</span>
            </button>

            {/* Macro links – solo desktop */}
            <div className="hidden md:flex items-center gap-1">
              {MACRO_NAV.map((item) => {
                const active =
                  currentPath === item.href ||
                  (item.href !== "/" && currentPath.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                      active
                        ? "bg-blue-600 text-white"
                        : "text-slate-300 hover:bg-slate-700 hover:text-white"
                    }`}
                  >
                    {t(item.label)}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Destra: notifiche + utente + logout */}
          {user && (
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              {/* Campanella notifiche */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setShowNotifications((p) => !p)}
                  className="relative p-2 rounded-lg bg-slate-700 hover:bg-slate-600 transition"
                  title={t("Notifiche")}
                  aria-label={t("Notifiche")}
                  aria-expanded={showNotifications}
                  aria-controls="logsy-notification-panel"
                >
                  🔔
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded-full leading-none">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div id="logsy-notification-panel" className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1rem))] bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
                      <p className="font-semibold text-sm">{t("Notifiche")}</p>
                      <button onClick={markAllAsRead} className="text-xs text-blue-600 hover:text-blue-800">
                        Segna tutte lette
                      </button>
                    </div>
                    {notificationError && <p role="alert" className="p-2 text-xs text-red-700">{t("Impossibile aggiornare le notifiche")}</p>}
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-slate-500 text-center">{t("Nessuna notifica")}</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`px-4 py-2.5 ${n.read ? "" : "bg-blue-50"}`}>
                            <p className="text-sm font-medium">{n.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Nome utente */}
              <span className="hidden lg:block text-sm text-slate-300 truncate max-w-[140px]">
                {user.name || user.email}
              </span>

              {/* Logout */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded-lg transition text-sm font-medium"
                title={t("Esci")}
              >
                <span>🚪</span>
                <span className="hidden sm:inline">{t("Esci")}</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* ── Overlay sidebar ────────────────────────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ────────────────────────────────────────────────────────── */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-slate-800 text-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🚚</span>
            <span className="text-base font-bold">Logsy</span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-1 rounded hover:bg-slate-700 transition text-slate-400 hover:text-white"
            aria-label={t("Chiudi")}
          >
            ✕
          </button>
        </div>

        {/* Navigazione con sottomenu */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {SIDEBAR_GROUPS.map((group) => (
            <SidebarGroup
              key={t(group.label)}
              group={group}
              currentPath={currentPath}
              onClose={() => setSidebarOpen(false)}
            />
          ))}
        </nav>

        {/* Footer sidebar: utente + logout */}
        {user && (
          <div className="px-4 py-4 border-t border-slate-700">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold">
                {(user.name || user.email || "?")[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name || t("Utente")}</p>
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
            <button
              onClick={() => { setSidebarOpen(false); navigate('/security'); }}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-700 rounded-lg transition text-sm text-slate-300"
            >
              <span>🔒</span> {t("Sicurezza")}
            </button>
            {user?.role?.name === 'Admin' && (
              <button
                onClick={() => { setSidebarOpen(false); navigate('/settings'); }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-700 rounded-lg transition text-sm text-slate-300"
              >
                <span>⚙️</span> {t("Impostazioni")}
              </button>
            )}
            <button
              onClick={() => { setSidebarOpen(false); handleLogout(); }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition text-sm font-medium"
            >
              <span>🚪</span>
              {t("Esci")}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
