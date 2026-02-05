import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalParcelsToday: 0,
    activeVehicles: 0,
    activeRoutes: 0,
    delayPercentage: 0,
  });
  const [recentRoutes, setRecentRoutes] = useState([]);
  const [recentParcels, setRecentParcels] = useState([]);
  const [activeVehicles, setActiveVehicles] = useState([]);
  const [warehouseStats, setWarehouseStats] = useState({ pending: 0, assigned: 0 });
  const [recentDocuments, setRecentDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Mock data per grafici di fallback
  const dailyDeliveries = [
    { day: "Lun", consegne: 12, fallite: 1 },
    { day: "Mar", consegne: 19, fallite: 1 },
    { day: "Mer", consegne: 15, fallite: 0 },
    { day: "Gio", consegne: 25, fallite: 2 },
    { day: "Ven", consegne: 22, fallite: 1 },
    { day: "Sab", consegne: 8, fallite: 0 },
  ];

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        setLoading(true);

        // Fetch KPI
        const kpiRes = await fetch(`${API_URL}/api/dashboard/kpi`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (kpiRes.ok) {
          const kpiData = await kpiRes.json();
          setStats(kpiData);
        }

        // Fetch Recent Routes
        const routesRes = await fetch(`${API_URL}/api/dashboard/recent-routes`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (routesRes.ok) {
          const routesData = await routesRes.json();
          setRecentRoutes(Array.isArray(routesData) ? routesData : []);
        }

        // Fetch Recent Parcels
        const parcelsRes = await fetch(`${API_URL}/api/dashboard/recent-parcels`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (parcelsRes.ok) {
          const parcelsData = await parcelsRes.json();
          setRecentParcels(Array.isArray(parcelsData) ? parcelsData : []);
        }

        // Fetch Active Vehicles
        const vehiclesRes = await fetch(`${API_URL}/api/dashboard/active-vehicles`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (vehiclesRes.ok) {
          const vehiclesData = await vehiclesRes.json();
          setActiveVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
        }

        // Fetch Warehouse Stats
        const warehouseRes = await fetch(`${API_URL}/api/dashboard/warehouse-stats`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (warehouseRes.ok) {
          const warehouseData = await warehouseRes.json();
          setWarehouseStats(warehouseData);
        }

        // Fetch Recent Documents
        const docsRes = await fetch(`${API_URL}/api/dashboard/recent-documents`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (docsRes.ok) {
          const docsData = await docsRes.json();
          setRecentDocuments(Array.isArray(docsData) ? docsData : []);
        }

        setError(null);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError("Errore nel caricamento dati dashboard");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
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

  const statusColors = {
    PENDING: "bg-gray-200 text-gray-800",
    ASSIGNED: "bg-blue-200 text-blue-800",
    PICKED_UP: "bg-yellow-200 text-yellow-800",
    IN_TRANSIT: "bg-purple-200 text-purple-800",
    DELIVERED: "bg-green-200 text-green-800",
    FAILED: "bg-red-200 text-red-800",
    RETURNED: "bg-orange-200 text-orange-800",
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <p className="text-xl text-gray-600">Caricamento dashboard...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 bg-gray-50 min-h-screen">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">📊 Dashboard</h1>
        <p className="text-gray-600 mb-6">Panoramica operativa in tempo reale</p>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard 
            title="📦 Pacchi Oggi" 
            value={stats.totalParcelsToday} 
            icon="📦" 
            color="border-blue-500" 
          />
          <StatCard 
            title="🚚 Veicoli Attivi" 
            value={stats.activeVehicles} 
            icon="🚚" 
            color="border-green-500" 
          />
          <StatCard 
            title="🗺️ Rotte Attive" 
            value={stats.activeRoutes} 
            icon="🗺️" 
            color="border-purple-500" 
          />
          <StatCard 
            title="⏱️ Ritardi" 
            value={`${stats.delayPercentage}%`} 
            icon="⏱️" 
            color="border-orange-500" 
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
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

          {/* Magazzino */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">📦 Stato Magazzino</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Pendenti</span>
                <span className="text-2xl font-bold text-yellow-600">{warehouseStats.pending}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Assegnati</span>
                <span className="text-2xl font-bold text-blue-600">{warehouseStats.assigned}</span>
              </div>
              <div className="border-t pt-4 flex justify-between items-center">
                <span className="text-gray-600 font-semibold">Totale</span>
                <span className="text-2xl font-bold text-green-600">{warehouseStats.total || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Data Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Routes */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">🗺️ Ultime Rotte Attive</h3>
            <div className="space-y-3">
              {recentRoutes.length === 0 ? (
                <p className="text-gray-500 text-sm">Nessuna rotta attiva</p>
              ) : (
                recentRoutes.map((route) => (
                  <div key={route.id} className="border-l-4 border-purple-500 pl-4 py-2">
                    <p className="font-semibold text-sm">Rotta #{route.id}</p>
                    <p className="text-xs text-gray-600">
                      Driver: {route.assignedDriver?.name || "Non assegnato"}
                    </p>
                    <span className={`inline-block mt-1 px-2 py-1 rounded text-xs font-semibold ${statusColors[route.status] || "bg-gray-200"}`}>
                      {route.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Parcels */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">📦 Ultimi Pacchi</h3>
            <div className="space-y-3">
              {recentParcels.length === 0 ? (
                <p className="text-gray-500 text-sm">Nessun pacco creato</p>
              ) : (
                recentParcels.map((parcel) => (
                  <div key={parcel.id} className="border-l-4 border-blue-500 pl-4 py-2">
                    <p className="font-semibold text-sm">#{parcel.id}</p>
                    <p className="text-xs text-gray-600">{parcel.recipient}</p>
                    <span className={`inline-block mt-1 px-2 py-1 rounded text-xs font-semibold ${statusColors[parcel.status] || "bg-gray-200"}`}>
                      {parcel.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Active Vehicles */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">🚗 Veicoli Attivi</h3>
            <div className="space-y-3">
              {activeVehicles.length === 0 ? (
                <p className="text-gray-500 text-sm">Nessun veicolo attivo</p>
              ) : (
                activeVehicles.map((vehicle) => (
                  <div key={vehicle.plate} className="border-l-4 border-green-500 pl-4 py-2">
                    <p className="font-semibold text-sm">{vehicle.plate}</p>
                    <p className="text-xs text-gray-600">{vehicle.model}</p>
                    <p className="text-xs text-green-600 font-semibold">📍 {vehicle.currentKm || 0} km</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Documents */}
        {recentDocuments.length > 0 && (
          <div className="mt-6 bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">📄 Documenti Recenti</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 text-left">Tipo</th>
                    <th className="px-4 py-2 text-left">Veicolo/Dipendente</th>
                    <th className="px-4 py-2 text-left">Scadenza</th>
                  </tr>
                </thead>
                <tbody>
                  {recentDocuments.map((doc, idx) => (
                    <tr key={idx} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-2">{doc.documentType}</td>
                      <td className="px-4 py-2">
                        {doc.vehicle?.plate || doc.employee?.name || "N/A"}
                      </td>
                      <td className="px-4 py-2">
                        {doc.expiryDate ? new Date(doc.expiryDate).toLocaleDateString("it-IT") : "N/A"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
