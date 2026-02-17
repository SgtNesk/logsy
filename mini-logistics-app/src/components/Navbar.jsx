import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSidebar } from "../context/SidebarContext";

import { API_URL } from "../utils/api";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const { sidebarOpen, setSidebarOpen } = useSidebar();
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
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
