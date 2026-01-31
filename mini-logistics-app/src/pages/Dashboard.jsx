import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";

// Mock data per grafici (da collegare poi alle API reali)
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

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalParcelsToday: 0,
    activeVehicles: 0,
    activeRoutes: 0,
    delayPercentage: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    Promise.all([
      fetch(`${API_URL}/api/parcels?status=TODAY`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()).catch(() => []),
      fetch(`${API_URL}/api/vehicles`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()).catch(() => []),
      fetch(`${API_URL}/api/routes`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()).catch(() => []),
    ]).then(([parcels, vehicles, routes]) => {
      setStats({
        totalParcelsToday: Array.isArray(parcels) ? parcels.length : 0,
        activeVehicles: Array.isArray(vehicles) ? vehicles.filter(v => v.status === 'attivo').length : 0,
        activeRoutes: Array.isArray(routes) ? routes.filter(r => r.status === 'in_corso').length : 0,
        delayPercentage: 5,
      });
      setLoading(false);
    });
  }, []);

  const StatCard = ({ title, value, icon, color }) => (
    <div className={`bg-white rounded-xl shadow p-6 border-l-4 ${color}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 text-sm">{title}</p>
          <p className="text-3xl font-bold mt-1">{value}</p>
        </div>
        <span className="text-4xl opacity-50">{icon}</span>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="p-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">📊 Dashboard Metriche</h1>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard title="Pacchi Oggi" value={stats.totalParcelsToday} icon="📦" color="border-blue-500" />
          <StatCard title="Veicoli Attivi" value={stats.activeVehicles} icon="🚚" color="border-green-500" />
          <StatCard title="Rotte Attive" value={stats.activeRoutes} icon="🗺️" color="border-purple-500" />
          <StatCard title="Ritardo %" value={`${stats.delayPercentage}%`} icon="⏱️" color="border-orange-500" />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Consegne settimanali */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">📈 Consegne Settimanali</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyDeliveries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="consegne" stroke="#22c55e" strokeWidth={2} />
                <Line type="monotone" dataKey="fallite" stroke="#ef4444" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Stato Veicoli */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">🚚 Stato Flotta</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={vehicleStatus} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" />
                <Tooltip />
                <Bar dataKey="value" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-blue-800 text-sm">
            💡 <strong>Nota:</strong> I dati mostrati sono attualmente mock. 
            Verranno collegati alle API reali per mostrare metriche in tempo reale.
          </p>
        </div>
      </div>
    </Layout>
  );
}
