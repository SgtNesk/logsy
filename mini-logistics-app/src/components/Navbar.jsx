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

  // Nav items: Home, Flotta, Dipendenti, Magazzino, Archivio, Admin, Report
  const navItems = [
    { label: "Home", icon: "🏠", href: "/" },
    { label: "Flotta", icon: "🚚", href: "/vehicles" },
    { label: "Dipendenti", icon: "👥", href: "/employees" },
    { label: "Magazzino", icon: "📦", href: "/warehouse" },
    { label: "Archivio", icon: "📚", href: "/archivio" },
    { label: "Admin", icon: "👨‍💼", href: "/users-admin" },
    { label: "Report", icon: "📊", href: "/report" },
  ];

  const visibleItems = navItems.filter((item) => {
    if (item.href === "/employees") return isAdmin;
    if (item.href === "/vehicles" || item.href === "/warehouse" || item.href === "/reports") return !isDriver;
    return true;
  });

  // ===== TOP NAVBAR: Orizzontale sempre visibile =====
  return (
    <>
      {/* Top Navbar Desktop & Mobile */}
      <nav className="fixed top-0 left-0 right-0 bg-slate-900 text-white shadow-lg z-50 border-b border-slate-700">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition">
            <span className="text-2xl">🚚</span>
            <span className="text-lg font-bold hidden sm:block">Logsy</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1">
            {visibleItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="flex items-center gap-2 px-3 py-2 hover:bg-slate-800 rounded transition text-sm font-medium"
                title={item.label}
              >
                <span className="text-xl">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>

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
