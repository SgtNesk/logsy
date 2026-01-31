import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL || window.__ENV?.VITE_API_URL || "http://localhost:3000";

// Mock data per grafici
const dailyDeliveries = [
  { day: "Lun", consegne: 12, fallite: 1 },
  { day: "Mar", consegne: 19, fallite: 1 },
  { day: "Mer", consegne: 15, fallite: 0 },
  { day: "Gio", consegne: 25, fallite: 2 },
  { day: "Ven", consegne: 22, fallite: 1 },
  { day: "Sab", consegne: 8, fallite: 0 },
];

const vehicleStatus = [
  { name: "Attivi", value: 8, color: "#22c55e" },
  { name: "Manutenzione", value: 2, color: "#f59e0b" },
  { name: "Inattivi", value: 1, color: "#ef4444" },
];

export default function Home() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    totalParcelsToday: 0,
    activeVehicles: 0,
    activeRoutes: 0,
    delayPercentage: 0,
  });
  const [loading, setLoading] = useState(true);
  const userRole = localStorage.getItem("userRole");
  const isDriver = userRole?.toLowerCase() === "driver";

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    Promise.all([
      fetch(`${API_URL}/api/me`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()),
      fetch(`${API_URL}/api/parcels?status=TODAY`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .catch(() => []),
      fetch(`${API_URL}/api/vehicles?status=attivo`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .catch(() => []),
    ])
      .then(([userData, parcels, vehicles]) => {
        setUser(userData.user);
        setStats({
          totalParcelsToday: parcels.length || 0,
          activeVehicles: vehicles.length || 0,
          activeRoutes: Math.floor(Math.random() * 10) + 5,
          delayPercentage: Math.floor(Math.random() * 15) + 5,
        });
      })
      .catch((err) => console.error("Errore caricamento stats:", err))
      .finally(() => setLoading(false));
  }, []);

  if (isDriver) {
    return (
      <Layout>
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-slate-900">
              Benvenuto, {user?.name || "Driver"}! 🚚
            </h1>
            <p className="text-slate-600 mt-2">
              Ecco il riepilogo delle tue attività di oggi
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {/* Card consegne odierne */}
            <Link
              to="/my-deliveries"
              className="card p-6 hover:shadow-lg hover:scale-102 transition cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-slate-600 text-sm font-medium">Consegne oggi</p>
                  <p className="text-4xl font-bold text-slate-900 mt-2">
                    {stats.totalParcelsToday}
                  </p>
                </div>
                <div className="text-4xl">📦</div>
              </div>
            </Link>

            {/* Card il mio veicolo */}
            <Link
              to="/my-vehicle"
              className="card p-6 hover:shadow-lg hover:scale-102 transition cursor-pointer"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-slate-600 text-sm font-medium">Stato veicolo</p>
                  <p className="text-2xl font-bold text-green-600 mt-2">Pronto</p>
                  <p className="text-xs text-slate-500 mt-2">Km oggi: 124 km</p>
                </div>
                <div className="text-4xl">🚗</div>
              </div>
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-600 mt-2">
            Riepilogo operativo del {new Date().toLocaleDateString("it-IT")}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-lg text-slate-600">⏳ Caricamento...</div>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {/* Pacchi oggi */}
              <div className="card p-6 border border-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-slate-600 text-sm font-medium">Pacchi oggi</p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">
                      {stats.totalParcelsToday}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                      ↑ 12% rispetto ieri
                    </p>
                  </div>
                  <div className="text-3xl opacity-70">📦</div>
                </div>
              </div>

              {/* Veicoli attivi */}
              <div className="card p-6 border border-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-slate-600 text-sm font-medium">
                      Veicoli attivi
                    </p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">
                      {stats.activeVehicles}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">Di 11 in flotta</p>
                  </div>
                  <div className="text-3xl opacity-70">🚚</div>
                </div>
              </div>

              {/* Rotte in corso */}
              <div className="card p-6 border border-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-slate-600 text-sm font-medium">
                      Rotte in corso
                    </p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">
                      {stats.activeRoutes}
                    </p>
                    <p className="text-xs text-slate-500 mt-2">Distribuzione attiva</p>
                  </div>
                  <div className="text-3xl opacity-70">🗺️</div>
                </div>
              </div>

              {/* Ritardi */}
              <div className="card p-6 border border-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-slate-600 text-sm font-medium">
                      Ritardi %
                    </p>
                    <p className="text-3xl font-bold text-orange-600 mt-2">
                      {stats.delayPercentage}%
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                      ↓ 3% vs settimana scorsa
                    </p>
                  </div>
                  <div className="text-3xl opacity-70">⚠️</div>
                </div>
              </div>
            </div>

            {/* Grafici */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {/* Consegne giornaliere */}
              <div className="card p-6 border border-slate-200">
                <h3 className="text-lg font-bold text-slate-900 mb-4">
                  Consegne per giorno
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={dailyDeliveries}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="consegne" stroke="#4f6c3f" strokeWidth={2} />
                    <Line type="monotone" dataKey="fallite" stroke="#ef4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Stato veicoli */}
              <div className="card p-6 border border-slate-200">
                <h3 className="text-lg font-bold text-slate-900 mb-4">
                  Stato flotta
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={vehicleStatus}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6">
                      {vehicleStatus.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                to="/warehouse"
                className="card p-6 border border-slate-200 hover:shadow-lg transition cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-slate-600 font-medium">Magazzino</p>
                    <p className="text-slate-900 text-sm mt-1">
                      Gestisci pacchi
                    </p>
                  </div>
                  <div className="text-3xl group-hover:scale-110 transition">📦</div>
                </div>
              </Link>

              <Link
                to="/vehicles"
                className="card p-6 border border-slate-200 hover:shadow-lg transition cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-slate-600 font-medium">Flotta</p>
                    <p className="text-slate-900 text-sm mt-1">
                      Visualizza veicoli
                    </p>
                  </div>
                  <div className="text-3xl group-hover:scale-110 transition">🚚</div>
                </div>
              </Link>

              <Link
                to="/employees"
                className="card p-6 border border-slate-200 hover:shadow-lg transition cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-slate-600 font-medium">Personale</p>
                    <p className="text-slate-900 text-sm mt-1">
                      Gestisci dipendenti
                    </p>
                  </div>
                  <div className="text-3xl group-hover:scale-110 transition">👥</div>
                </div>
              </Link>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
