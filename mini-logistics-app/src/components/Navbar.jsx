import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSidebar } from "../context/SidebarContext";

import { API_URL } from "../utils/api";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const { sidebarOpen, setSidebarOpen } = useSidebar();
  const navigate = useNavigate();

  const token = localStorage.getItem("token");

  const fetchNotifications = async () => {
    if (!token) return;
    try {
      const [listRes, countRes] = await Promise.all([
        fetch(`${API_URL}/api/notifications`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_URL}/api/notifications/count/unread`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ]);

      if (listRes.ok) {
        const data = await listRes.json();
        setNotifications(Array.isArray(data) ? data.slice(0, 8) : []);
      }
      if (countRes.ok) {
        const data = await countRes.json();
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.error("Errore notifiche:", err);
    }
  };

  const markAllAsRead = async () => {
    if (!token) return;
    try {
      await fetch(`${API_URL}/api/notifications/read/all`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchNotifications();
    } catch (err) {
      console.error("Errore mark all read:", err);
    }
  };

  useEffect(() => {
    if (!token) return;

    fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then(setUser)
      .catch(() => {
        localStorage.removeItem("token");
        setUser(null);
      });

    fetchNotifications();
    const id = setInterval(fetchNotifications, 30000);

    // L3: listen for real-time notification socket events
    const onNewNotif = (e) => {
      setUnreadCount(c => c + 1);
      setNotifications(prev => [e.detail, ...prev].slice(0, 8));
    };
    window.addEventListener('newNotification', onNewNotif);

    return () => {
      clearInterval(id);
      window.removeEventListener('newNotification', onNewNotif);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    navigate("/login");
  };

  // Navigazione essenziale - evita overflow
  const navItems = [
    { label: "Home", icon: "🏠", href: "/" },
    { label: "Dashboard", icon: "📊", href: "/dashboard" },
    { label: "Veicoli", icon: "🚚", href: "/vehicles" },
    { label: "Dipendenti", icon: "👥", href: "/employees" },
    { label: "Rotte", icon: "🗺️", href: "/routes" },
    { label: "Magazzino", icon: "📦", href: "/warehouse" },
    { label: "Archivio", icon: "📚", href: "/archivio" },
    { label: "Report", icon: "📈", href: "/report" },
    { label: "Audit Log", icon: "📋", href: "/audit" },
    { label: "Scadenzario", icon: "📅", href: "/scadenzario" },
  ];

  const visibleItems = navItems;

  return (
    <>
      {/* Top Navbar */}
      <nav className="fixed top-0 left-0 right-0 bg-slate-900 text-white shadow-lg z-50 border-b border-slate-700">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Logo & Menu Toggle */}
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex items-center gap-2 hover:opacity-80 transition focus:outline-none"
          >
            <span className="text-2xl">🚚</span>
            <span className="text-lg font-bold hidden sm:block">Logsy</span>
          </button>

          {/* User & Logout */}
          {user && (
            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowNotifications((prev) => !prev)}
                  className="relative px-3 py-2 rounded bg-slate-700 hover:bg-slate-600 transition"
                  title="Notifiche"
                >
                  🔔
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white text-slate-900 rounded-lg shadow-xl border border-slate-200 z-50">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200">
                      <p className="font-semibold text-sm">Notifiche</p>
                      <button
                        onClick={markAllAsRead}
                        className="text-xs text-blue-600 hover:text-blue-800"
                      >
                        Segna tutte lette
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-slate-500">Nessuna notifica</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`px-3 py-2 border-b border-slate-100 ${n.read ? "bg-white" : "bg-blue-50"}`}>
                            <p className="text-sm font-medium">{n.title}</p>
                            <p className="text-xs text-slate-600">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <span className="hidden lg:block text-sm text-slate-300 truncate max-w-[150px]">
                {user.name || user.email}
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 rounded transition text-sm font-medium"
                title="Esci"
              >
                <span>🚪</span>
                <span className="hidden sm:inline">Esci</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-slate-800 text-white shadow-2xl z-50 transition-transform duration-300 flex flex-col ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">🚚</span>
              <span className="text-lg font-bold">Logsy Menu</span>
            </div>
            <button 
              onClick={() => setSidebarOpen(false)}
              className="text-2xl hover:text-slate-300 transition"
            >
              ✕
            </button>
          </div>
        </div>

        <nav className="p-4 flex-1 overflow-y-auto">
          <ul className="space-y-2">
            {visibleItems.map((item) => (
              <li key={item.href}>
                <Link
                  to={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-slate-700 transition group"
                >
                  <span className="text-xl">{item.icon}</span>
                  <span className="text-sm font-medium group-hover:text-white">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {user && (
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
            <div className="text-xs text-slate-400 mb-2">
              {user.name || user.email}
            </div>
            <button
              onClick={() => {
                setSidebarOpen(false);
                handleLogout();
              }}
              className="w-full flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition"
            >
              <span>🚪</span>
              <span>Esci</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
