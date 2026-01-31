import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSidebar } from "../context/SidebarContext";

import { API_URL } from "../utils/api";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const { sidebarOpen, setSidebarOpen } = useSidebar();
  const userRole = localStorage.getItem("userRole");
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

  const isDriver = userRole?.toLowerCase() === "driver";
  const isAdmin = userRole?.toLowerCase() === "admin";

  // Nav items: Home, Flotta, Dipendenti, Magazzino, Report
  const navItems = [
    { label: "Home", icon: "🏠", href: "/" },
    { label: "Flotta", icon: "🚚", href: "/vehicles" },
    { label: "Dipendenti", icon: "👥", href: "/employees" },
    { label: "Magazzino", icon: "📦", href: "/warehouse" },
    { label: "Report", icon: "📊", href: "/report" },
  ];

  const visibleItems = navItems.filter((item) => {
    if (item.href === "/employees") return isAdmin;
    if (item.href === "/vehicles" || item.href === "/warehouse" || item.href === "/reports") return !isDriver;
    return true;
  });

  // ===== DESKTOP: Sidebar collapsabile sinistra =====
  return (
    <>
      {/* Sidebar Desktop */}
      <aside
        className={`hidden md:flex fixed left-0 top-0 h-screen bg-slate-900 text-white shadow-lg z-40 flex-col transition-all duration-300 ${
          sidebarOpen ? "w-64" : "w-20"
        }`}
      >
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-3 px-4 py-6 hover:bg-slate-800 transition border-b border-slate-700"
        >
          <span className="text-3xl">🚚</span>
          {sidebarOpen && <span className="text-lg font-bold">Logsy</span>}
        </Link>

        {/* Toggle button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="flex items-center justify-center mx-2 my-2 p-2 hover:bg-slate-800 rounded transition text-xl"
          title={sidebarOpen ? "Comprimi" : "Espandi"}
        >
          {sidebarOpen ? "«" : "»"}
        </button>

        {/* Nav links */}
        <nav className="flex-1 px-2 py-4 space-y-2">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="flex items-center gap-3 px-4 py-3 hover:bg-slate-800 rounded transition font-medium text-sm"
              title={item.label}
            >
              <span className="text-2xl flex-shrink-0">{item.icon}</span>
              {sidebarOpen && <span>{item.label}</span>}
            </Link>
          ))}
        </nav>

        {/* User & Logout */}
        {user && (
          <div className="border-t border-slate-700 p-4 space-y-2">
            {sidebarOpen && (
              <div className="text-xs text-slate-300 truncate">
                {user.name}
              </div>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition text-sm font-medium"
            >
              <span>🚪</span>
              {sidebarOpen && <span>Esci</span>}
            </button>
          </div>
        )}
      </aside>

      {/* ===== MOBILE: Bottom Tab Navigation ===== */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 text-white shadow-2xl z-50 border-t border-slate-700">
        <div className="flex justify-around h-24">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="flex-1 flex flex-col items-center justify-center gap-1 hover:bg-slate-800 transition"
              title={item.label}
            >
              <span className="text-2xl">{item.icon}</span>
              <span className="text-xs font-medium text-center whitespace-nowrap px-1">
                {item.label}
              </span>
            </Link>
          ))}
          {user && (
            <button
              onClick={handleLogout}
              className="flex-1 flex flex-col items-center justify-center gap-1 hover:bg-slate-800 transition text-red-400"
              title="Esci"
            >
              <span className="text-2xl">🚪</span>
              <span className="text-xs font-medium">Esci</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
