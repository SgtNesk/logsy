import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

// Usa percorso pubblico /assets per evitare rotture dei link statici
const allSections = [
  { name: "📊 Dashboard", image: "/assets/dashboard.svg", link: "/dashboard" },
  { name: "📈 Report", image: "/assets/report.svg", link: "/report" },
  { name: "🚚 Mezzi", image: "/assets/vehicles.svg", link: "/vehicles" },
  { name: "👥 Personale", image: "/assets/employees.svg", link: "/employees" },
  { name: "🏢 Routes", image: "/assets/routes.svg", link: "/routes" },
  { name: "📦 Magazzino", image: "/assets/warehouse.svg", link: "/warehouse" },
  { name: "📚 Archivio", image: "/assets/archive.svg", link: "/archivio" },
  { name: "👨‍💼 Admin Utenti", image: "/assets/users-admin.svg", link: "/users-admin" },
];

export default function Home() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => setUser(data))
      .catch(() => localStorage.removeItem("token"));
  }, []);

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">🏠 Home</h1>
        {user && (
          <p className="text-sm text-slate-600 mt-2">
            Benvenuto <strong>{user.name || user.email}</strong> • Ruolo: <span className="badge badge-info">{user.role?.name || "User"}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {allSections.map((s, i) => (
          <Link 
            to={s.link || "#"} 
            key={i} 
            className="card border border-slate-200 hover:shadow-lg transition group overflow-hidden"
          >
            <div className="relative w-full h-48 bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
              <img 
                src={s.image} 
                alt={s.name} 
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.parentElement.innerHTML = `<span class="text-5xl">${s.name.split(' ')[0]}</span>`;
                }}
              />
            </div>
            <div className="p-4 text-center">
              <div className="font-bold text-slate-900 group-hover:text-slate-700 transition">{s.name}</div>
            </div>
          </Link>
        ))}
      </div>
    </Layout>
  );
}
