import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import VehicleFormModal from "../components/VehicleFormModal";

import { API_URL } from "../utils/api";

const statusConfig = {
  attivo: { badge: "badge-success", label: "Attivo", icon: "🟢" },
  manutenzione: { badge: "badge-warning", label: "Manutenzione", icon: "🟡" },
  inattivo: { badge: "badge-error", label: "Inattivo", icon: "🔴" },
};

export default function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("plate");
  const [sortOrder, setSortOrder] = useState("asc");
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('vehicles_view') || 'grid');
  const [showCreate, setShowCreate] = useState(false);

  const fetchVehicles = async () => {
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      params.append("sortBy", sortBy);
      params.append("sortOrder", sortOrder);

      const response = await fetch(`${API_URL}/api/vehicles?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch veicoli");
      const data = await response.json();
      setVehicles(data.data || []);
    } catch (err) {
      console.error("❌ Errore:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(fetchVehicles, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter, sortBy, sortOrder]);

  const handleExportCSV = () => {
    if (vehicles.length === 0) {
      alert("Nessun veicolo da esportare");
      return;
    }

    const headers = ["Targa", "Modello", "Anno", "Km Totali", "Stato", "Proprietario"];
    const rows = vehicles.map((v) => [
      v.plate,
      v.model,
      v.year,
      v.total_km,
      v.status,
      v.assigned_user ? `${v.assigned_user.name} ${v.assigned_user.surname}` : "N/A",
    ]);

    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `veicoli_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">🚚 Gestione Flotta</h1>
          <p className="text-slate-600 mt-2">
            Visualizza e gestisci tutti i veicoli della flotta
          </p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-3 inline-flex items-center gap-2">
            ➕ Nuovo Veicolo
          </button>
        </div>

        {showCreate && (
          <VehicleFormModal
            onClose={() => setShowCreate(false)}
            onSaved={() => { setShowCreate(false); fetchVehicles(); }}
          />
        )}

        {/* Filtri */}
        <div className="card p-6 border border-slate-200 mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
            {/* Search */}
            <input
              type="text"
              placeholder="Cerca per targa..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Cerca veicoli per targa"
            />

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Filtra per stato"
            >
              <option value="">Tutti gli stati</option>
              <option value="attivo">Attivo</option>
              <option value="manutenzione">Manutenzione</option>
              <option value="inattivo">Inattivo</option>
            </select>

            {/* Sort by */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Ordina per"
            >
              <option value="plate">Targa</option>
              <option value="year">Anno</option>
              <option value="km">Km</option>
            </select>

            {/* Sort order */}
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Direzione ordinamento"
            >
              <option value="asc">A-Z / Ascendente</option>
              <option value="desc">Z-A / Discendente</option>
            </select>

            {/* Export */}
            <button
              onClick={handleExportCSV}
              className="btn-primary flex items-center justify-center gap-2"
              aria-label="Esporta lista in CSV"
            >
              📊 Esporta
            </button>

            {/* View toggle */}
            <div className="flex rounded-lg overflow-hidden border border-slate-300">
              <button
                onClick={() => { setViewMode('grid'); localStorage.setItem('vehicles_view','grid'); }}
                className={`flex-1 px-3 py-2 text-sm font-medium transition ${viewMode === 'grid' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                title="Vista griglia"
              >⊞</button>
              <button
                onClick={() => { setViewMode('list'); localStorage.setItem('vehicles_view','list'); }}
                className={`flex-1 px-3 py-2 text-sm font-medium transition ${viewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                title="Vista elenco"
              >☰</button>
            </div>
          </div>
        </div>

        {/* Griglia / Lista Veicoli */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-lg text-slate-600">⏳ Caricamento...</div>
          </div>
        ) : vehicles.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-600 text-lg">Nessun veicolo trovato</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {vehicles.map((vehicle) => {
              const config = statusConfig[vehicle.status] || statusConfig.inattivo;
              return (
                <Link
                  to={`/vehicles/${vehicle.plate}`}
                  key={vehicle.id}
                  className="card p-6 border border-slate-200 hover:shadow-lg transition group cursor-pointer"
                >
                  <div className="mb-4 pb-4 border-b border-slate-200">
                    <h3 className="text-2xl font-bold text-slate-900 group-hover:text-slate-700">
                      {vehicle.plate}
                    </h3>
                    <p className="text-slate-600 text-sm mt-1">{vehicle.model}</p>
                  </div>
                  <div className="space-y-3 mb-6">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 text-sm">Anno</span>
                      <span className="font-semibold text-slate-900">{vehicle.year}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 text-sm">Km totali</span>
                      <span className="font-semibold text-slate-900">{vehicle.total_km.toLocaleString()}</span>
                    </div>
                    {vehicle.assigned_user && (
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600 text-sm">Assegnato a</span>
                        <span className="font-semibold text-slate-900 text-sm">{vehicle.assigned_user.name}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                    <span className={`badge ${config.badge}`}>{config.icon} {config.label}</span>
                    <span className="text-slate-400 group-hover:text-slate-900 transition">→ Dettagli</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          // ─── List view ────────────────────────────────────────────
          <div className="card border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-3 text-left text-slate-600 font-semibold">Targa</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Modello</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Anno</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Km totali</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Assegnato a</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Stato</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => {
                  const config = statusConfig[vehicle.status] || statusConfig.inattivo;
                  return (
                    <tr key={vehicle.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{vehicle.plate}</td>
                      <td className="p-3 text-slate-700">{vehicle.model}</td>
                      <td className="p-3 text-slate-600">{vehicle.year}</td>
                      <td className="p-3 text-slate-600">{vehicle.total_km?.toLocaleString()}</td>
                      <td className="p-3 text-slate-600 text-sm">
                        {vehicle.assigned_user
                          ? `${vehicle.assigned_user.name} ${vehicle.assigned_user.surname}`
                          : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="p-3">
                        <span className={`badge ${config.badge}`}>{config.icon} {config.label}</span>
                      </td>
                      <td className="p-3">
                        <Link to={`/vehicles/${vehicle.plate}`} className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                          Dettagli →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
