import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";
import { getSocket } from "../utils/socket";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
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
  const [alerts, setAlerts] = useState([]);
  const [expiryAlerts, setExpiryAlerts] = useState([]);   // L3
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dailyDeliveries, setDailyDeliveries] = useState([]);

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

        // Fetch Weekly Deliveries
        const weeklyRes = await fetch(`${API_URL}/api/dashboard/weekly-deliveries`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (weeklyRes.ok) {
          const weeklyData = await weeklyRes.json();
          setDailyDeliveries(Array.isArray(weeklyData) ? weeklyData : []);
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

    // L3: fetch expiry alerts
    const token = localStorage.getItem('token');
    if (token) {
      fetch(`${API_URL}/api/doc-expiry?days=30`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d) setExpiryAlerts(d.alerts?.filter(a => a.daysLeft <= 7 || a.expired) || []); })
        .catch(() => {});
    }

    // Subscribe to real-time updates
    const socket = getSocket();
    setIsLive(socket?.connected ? true : false);

    // Listen for parcel status changes
    socket?.on('parcelStatusChanged', (data) => {
      console.log('📦 Real-time update:', data);
      setRecentParcels(prev => {
        const updated = [...prev];
        const idx = updated.findIndex(p => p.id === data.parcelId);
        if (idx >= 0) updated[idx].status = data.status;
        return updated;
      });

      // Add alert
      const msg = `📦 Parcel ${data.parcelId} - ${data.status}`;
      setAlerts(prev => [{ id: Date.now(), msg }, ...prev.slice(0, 4)]);

      // Update KPI
      setStats(prev => ({
        ...prev,
        totalParcelsToday: prev.totalParcelsToday + (data.status === 'DELIVERED' ? 0 : 1),
      }));
    });

    socket?.on('dashboardUpdate', (data) => {
      console.log('🔄 Dashboard update:', data);
      setStats(prev => ({ ...prev, ...data }));
    });

    socket?.on('connect', () => setIsLive(true));
    socket?.on('disconnect', () => setIsLive(false));

    return () => {
      socket?.off('parcelStatusChanged');
      socket?.off('dashboardUpdate');
      socket?.off('connect');
      socket?.off('disconnect');
    };
  }, []);

  const STATUS_BADGE = {
    PENDING: "badge-warning", ASSIGNED: "badge-info", PICKED_UP: "badge-info",
    IN_TRANSIT: "badge-primary", DELIVERED: "badge-success", FAILED: "badge-error", RETURNED: "badge-ghost",
  };

  const KpiCard = ({ title, value, icon, accent, sub }) => (
    <div className={`card bg-base-100 shadow border-l-4 ${accent}`}>
      <div className="card-body p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold">{title}</p>
            <p className="text-4xl font-extrabold mt-1 tabular-nums">{value}</p>
            {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
          </div>
          <span className="text-4xl opacity-30 select-none">{icon}</span>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col gap-4 pt-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
          </div>
          <div className="skeleton h-64 rounded-xl" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold">📊 Dashboard</h1>
          <p className="text-slate-400 text-sm mt-0.5">Panoramica operativa in tempo reale</p>
        </div>
        <span className={`badge badge-lg gap-2 ${isLive ? "badge-success" : "badge-ghost"}`}>
          <span className={`w-2 h-2 rounded-full ${isLive ? "bg-white animate-pulse" : "bg-slate-400"}`} />
          {isLive ? "LIVE" : "OFFLINE"}
        </span>
      </div>

      {/* Error */}
      {error && <div className="alert alert-error mb-4 text-sm"><span>⚠️ {error}</span></div>}

      {/* Real-time alert toasts */}
      {alerts.length > 0 && (
        <div className="mb-4 space-y-1">
          {alerts.map(a => (
            <div key={a.id} className="alert alert-info py-2 text-sm gap-2">
              <span className="animate-pulse">🔔</span><span>{a.msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Document expiry banner */}
      {expiryAlerts.length > 0 && (
        <div className="alert alert-warning mb-4 flex-col items-start gap-1">
          <div className="flex w-full justify-between">
            <span className="font-bold text-sm">⚠️ Documenti in scadenza critica ({expiryAlerts.length})</span>
            <a href="/scadenzario" className="text-xs underline">Vedi tutti →</a>
          </div>
          {expiryAlerts.slice(0, 3).map(a => (
            <div key={a.id} className="flex justify-between w-full text-xs">
              <span>{a.expired ? "🔴" : "🟡"} <strong>{a.entity}</strong> — {a.docType}</span>
              <span className="font-bold">{a.expired ? `Scaduto da ${Math.abs(a.daysLeft)}g` : `${a.daysLeft}g`}</span>
            </div>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard title="Pacchi oggi"    value={stats.totalParcelsToday} icon="📦" accent="border-blue-500"   sub="creati nelle ultime 24h" />
        <KpiCard title="Veicoli attivi" value={stats.activeVehicles}    icon="🚚" accent="border-green-500"  sub="in servizio ora" />
        <KpiCard title="Rotte attive"   value={stats.activeRoutes}      icon="🗺️" accent="border-violet-500" sub="in corso oggi" />
        <KpiCard title="% ritardi"      value={`${stats.delayPercentage ?? 0}%`} icon="⏱️" accent="border-orange-400" sub="consegne in ritardo" />
      </div>

      {/* Chart + Warehouse Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card bg-base-100 shadow lg:col-span-2">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-3">📈 Consegne settimanali</h3>
            {dailyDeliveries.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={dailyDeliveries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="consegne" stroke="#22c55e" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="fallite"  stroke="#ef4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">Nessun dato disponibile</div>
            )}
          </div>
        </div>

        <div className="card bg-base-100 shadow">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-4">📦 Stato magazzino</h3>
            <div className="space-y-3">
              {[
                { label: "In attesa",  val: warehouseStats.pending,  cls: "text-warning" },
                { label: "Assegnati",  val: warehouseStats.assigned, cls: "text-info" },
                { label: "In transito",val: warehouseStats.inTransit ?? 0, cls: "text-primary" },
                { label: "Consegnati", val: warehouseStats.delivered ?? 0, cls: "text-success" },
              ].map(r => (
                <div key={r.label} className="flex justify-between items-center border-b border-base-200 pb-2 last:border-0">
                  <span className="text-sm text-slate-500">{r.label}</span>
                  <span className={`text-2xl font-extrabold tabular-nums ${r.cls}`}>{r.val}</span>
                </div>
              ))}
              <div className="flex justify-between items-center pt-1">
                <span className="text-sm font-bold">Totale</span>
                <span className="text-2xl font-extrabold tabular-nums">{warehouseStats.total || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent rows */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Rotte recenti */}
        <div className="card bg-base-100 shadow">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-3">🗺️ Ultime rotte</h3>
            {recentRoutes.length === 0
              ? <p className="text-slate-400 text-sm">Nessuna rotta</p>
              : <ul className="space-y-2">
                  {recentRoutes.map(r => (
                    <li key={r.id} className="flex items-center justify-between gap-2 border-b border-base-200 pb-2 last:border-0">
                      <div>
                        <p className="text-sm font-semibold">Rotta #{r.id}</p>
                        <p className="text-xs text-slate-400">{r.driver?.name || "—"}</p>
                      </div>
                      <span className={`badge badge-sm ${STATUS_BADGE[r.status] || "badge-ghost"}`}>{r.status}</span>
                    </li>
                  ))}
                </ul>
            }
          </div>
        </div>

        {/* Ultimi pacchi */}
        <div className="card bg-base-100 shadow">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-3">📦 Ultimi pacchi</h3>
            {recentParcels.length === 0
              ? <p className="text-slate-400 text-sm">Nessun pacco</p>
              : <ul className="space-y-2">
                  {recentParcels.map(p => (
                    <li key={p.id} className="flex items-center justify-between gap-2 border-b border-base-200 pb-2 last:border-0">
                      <div>
                        <p className="text-xs font-mono font-bold">{p.code || `#${p.id}`}</p>
                        <p className="text-xs text-slate-400 truncate max-w-[120px]">{p.recipient || p.recipientName || "—"}</p>
                      </div>
                      <span className={`badge badge-sm ${STATUS_BADGE[p.status] || "badge-ghost"}`}>{p.status}</span>
                    </li>
                  ))}
                </ul>
            }
          </div>
        </div>

        {/* Veicoli attivi */}
        <div className="card bg-base-100 shadow">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-3">🚗 Veicoli attivi</h3>
            {activeVehicles.length === 0
              ? <p className="text-slate-400 text-sm">Nessun veicolo</p>
              : <ul className="space-y-2">
                  {activeVehicles.map(v => (
                    <li key={v.plate} className="flex items-center justify-between gap-2 border-b border-base-200 pb-2 last:border-0">
                      <div>
                        <p className="text-sm font-bold font-mono">{v.plate}</p>
                        <p className="text-xs text-slate-400">{v.model}</p>
                      </div>
                      <span className="text-xs text-success font-semibold">📍 {v.total_km?.toLocaleString() || 0} km</span>
                    </li>
                  ))}
                </ul>
            }
          </div>
        </div>
      </div>

      {/* Documenti recenti */}
      {recentDocuments.length > 0 && (
        <div className="card bg-base-100 shadow">
          <div className="card-body p-5">
            <h3 className="font-semibold text-sm uppercase tracking-wide text-slate-400 mb-3">📄 Documenti recenti</h3>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead><tr><th>Tipo</th><th>Veicolo / Dipendente</th><th>Scadenza</th></tr></thead>
                <tbody>
                  {recentDocuments.map((doc, i) => (
                    <tr key={i} className="hover">
                      <td>{doc.type || doc.name}</td>
                      <td>{doc.vehicle?.plate || doc.user?.name || "N/A"}</td>
                      <td>{doc.expiresAt ? new Date(doc.expiresAt).toLocaleDateString("it-IT") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
