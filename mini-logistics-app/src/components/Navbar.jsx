// src/components/Navbar.jsx
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch("http://localhost:3000/api/me", {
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
    navigate("/login");
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed top-4 right-10 z-50 bg-gray-800 text-white p-2 rounded-md shadow-md"
      >
        ☰
      </button>

      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
          />
          <div className="fixed top-0 right-0 w-64 h-full bg-gray-900 text-white z-50 p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold">🔧 Menu</h2>
              <button onClick={() => setOpen(false)} className="text-xl">×</button>
            </div>

            <nav className="flex flex-col space-y-4">
            <Link to="/" onClick={() => setOpen(false)}>🏠 Dashboard</Link>
            <Link to="/vehicles" onClick={() => setOpen(false)}>🚚 Mezzi</Link>
            <Link to="/warehouse" onClick={() => setOpen(false)}>📦 Magazzino</Link>
            <Link to="/routes" onClick={() => setOpen(false)}>🛣️ Rotte</Link>   


              {user?.roleId === 1 && (
                <Link to="/admin/users" onClick={() => setOpen(false)}>👤 Utenti</Link>
              )}
              
              <button
                onClick={() => {
                  handleLogout();
                  setOpen(false);
                }}
                className="text-left text-red-400 mt-4 hover:text-red-300"
              >
                🔓 Logout
              </button>
            </nav>
          </div>
        </>
      )}
    </>
  );
}
