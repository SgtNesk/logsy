import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = window.__ENV?.VITE_API_URL || "http://localhost:3000";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const userRole = localStorage.getItem("userRole");
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => setUser(data.user))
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
    { label: "Home", icon: "🏠", href: "/", show: true },
    { label: "Flotta", icon: "🚚", href: "/vehicles", show: !isDriver },
    { label: "Dipendenti", icon: "👥", href: "/employees", show: isAdmin },
    { label: "Magazzino", icon: "📦", href: "/warehouse", show: !isDriver },
    { label: "Report", icon: "📊", href: "/reports", show: !isDriver },
  ];

  const visibleItems = navItems.filter((item) => item.show);

  // Navbar orizzontale semplice per TUTTI gli schermi
  return (
    <>
      {/* Navbar desktop - top fixed */}
      <nav className="hidden md:flex fixed top-0 left-0 right-0 h-16 bg-slate-900 text-white shadow-lg z-50 justify-between items-center px-6 md:px-12">
        {/* Logo + brand */}
        <Link
          to="/"
          className="text-xl font-bold flex items-center gap-2 hover:text-slate-300 transition"
        >
          <span className="text-2xl">🚚</span>
          <span>Logsy</span>
        </Link>

        {/* Nav links center */}
        <div className="flex gap-8">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="flex items-center gap-2 hover:bg-slate-800 px-3 py-2 rounded transition text-sm font-medium"
              title={item.label}
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </div>

        {/* User section */}
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-sm">{user.name}</span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition text-sm font-medium"
            >
              Esci
            </button>
          </div>
        )}
      </nav>

      {/* Spacer desktop */}
      <div className="hidden md:block h-16" />

      {/* Navbar mobile - bottom fixed */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-24 z-50" />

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
