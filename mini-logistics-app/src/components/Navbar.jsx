import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = window.__ENV?.VITE_API_URL || "http://localhost:3000";

export default function Navbar() {
  const [user, setUser] = useState(null);
  const userRole = localStorage.getItem("userRole");
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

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

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    navigate("/login");
  };

  const isDriver = userRole?.toLowerCase() === "driver";
  const isAdmin = userRole?.toLowerCase() === "admin";

  const navItems = [
    { label: "Home", icon: "🏠", href: "/", always: true },
    { label: "Flotta", icon: "🚚", href: "/vehicles", admin: true },
    { label: "Dipendenti", icon: "👥", href: "/employees", adminOnly: true },
    { label: "Magazzino", icon: "📦", href: "/warehouse", admin: true },
    { label: "Report", icon: "📊", href: "/reports", admin: true },
    { label: "Le mie consegne", icon: "📍", href: "/my-deliveries", driver: true },
  ];

  const visibleItems = navItems.filter((item) => {
    if (item.always) return true;
    if (item.adminOnly && isAdmin) return true;
    if (item.admin && !isDriver) return true;
    if (item.driver && isDriver) return true;
    return false;
  });

  // Sidebar desktop (collassabile per schermi piccoli)
  if (!isMobile) {
    return (
      <>
        <aside className="fixed left-0 top-0 w-64 h-screen bg-gradient-to-b from-slate-900 to-slate-800 text-white shadow-xl z-40 flex flex-col">
          {/* Logo */}
          <Link
            to="/"
            className="px-6 py-6 text-2xl font-bold flex items-center gap-3 hover:bg-slate-700 transition"
            title="Torna alla dashboard"
          >
            <span className="text-3xl">🚚</span>
            <span>Logsy</span>
          </Link>

          {/* Nav items */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {visibleItems.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-white hover:bg-slate-700 transition font-medium"
                title={item.label}
              >
                <span className="text-xl">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* User section */}
          <div className="border-t border-slate-700 p-4">
            {user && (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="w-full flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-slate-700 transition text-sm text-left"
                  aria-label="Menu utente"
                >
                  <div className="w-8 h-8 bg-slate-600 rounded-full flex items-center justify-center text-xs font-bold">
                    {user.name?.[0]?.toUpperCase() || "U"}
                  </div>
                  <div className="flex-1 truncate">
                    <div className="text-sm font-semibold">{user.name}</div>
                    <div className="text-xs text-slate-400">{userRole}</div>
                  </div>
                </button>
                {userMenuOpen && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 bg-slate-800 rounded-lg shadow-lg border border-slate-700 py-2 z-50">
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-slate-700 transition text-red-400"
                    >
                      Esci
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Offset per il contenuto */}
        <div style={{ marginLeft: "256px" }} />
      </>
    );
  }

  // Bottom tab navigation mobile
  return (
    <>
      {/* Spacer per evitare overlap col bottom nav */}
      <div style={{ paddingBottom: "80px" }} />

      {/* Bottom navigation mobile */}
      <nav className="fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-700 shadow-2xl z-50">
        <div className="flex justify-around items-stretch">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              className="flex-1 flex flex-col items-center justify-center gap-1 py-3 px-2 text-white hover:bg-slate-800 transition"
              title={item.label}
            >
              <span className="text-2xl">{item.icon}</span>
              <span className="text-xs font-medium text-center">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* Header mobile con user info */}
      <header className="sticky top-0 bg-slate-900 text-white shadow-lg z-40 px-4 py-4">
        <div className="flex justify-between items-center">
          <Link to="/" className="text-xl font-bold flex items-center gap-2">
            <span className="text-2xl">🚚</span>
            <span>Logsy</span>
          </Link>
          {user && (
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="relative"
              aria-label="Menu utente"
            >
              <div className="w-10 h-10 bg-slate-600 rounded-full flex items-center justify-center text-sm font-bold">
                {user.name?.[0]?.toUpperCase() || "U"}
              </div>
              {userMenuOpen && (
                <div className="absolute top-full right-0 mt-2 bg-slate-800 rounded-lg shadow-lg border border-slate-700 py-2 z-50 min-w-[150px]">
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-slate-700 transition text-red-400"
                  >
                    Esci
                  </button>
                </div>
              )}
            </button>
          )}
        </div>
      </header>
    </>
  );
}
