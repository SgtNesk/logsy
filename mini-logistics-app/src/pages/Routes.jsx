import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { fetchRoutes, deleteRoute, assignRouteToDriver, updateRoute } from "../utils/route";
import RouteDetailsModal from "../components/RouteDetailsModal";
import { API_URL } from "../utils/api";

const names = { planned:'Pianificata', assigned:'Assegnata', in_transit:'In transito',
  completed:'Completata', cancelled:'Annullata' };

export default function Routes() {
  const admin = localStorage.getItem('userRole') === 'Admin';
  const [routes, setRoutes] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [driverId, setDriverId] = useState("");
  const [viewingRoute, setViewingRoute] = useState(null);
  const [editError, setEditError] = useState("");
  const [editingRoute, setEditingRoute] = useState(null);
  const [editForm, setEditForm] = useState({ origin: "", destination: "", status: "planned" });

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("departure_time");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const loadRoutes = async () => {
    try {
      setError("");
      setLoading(true);
      const result = await fetchRoutes({
        search, status: statusFilter, sortBy, sortOrder, page, limit: 20,
      });
      const data = Array.isArray(result) ? result : (result.data ?? []);
      setRoutes(data);
      setTotalPages(result.total ? Math.ceil(result.total / 20) : 1);
      setTotalCount(result.total || data.length);
    } catch (err) {
      console.error("Errore fetch rotte:", err);
      setError("Errore nel recupero delle rotte.");
    } finally {
      setLoading(false);
    }
  };

  const loadDrivers = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/users/drivers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Errore caricamento driver");
      const data = await response.json();
      setDrivers(data);
    } catch (err) {
      console.error("Errore fetch driver:", err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Vuoi eliminare questa rotta?")) return;
    try {
      await deleteRoute(id);
      await loadRoutes();
    } catch (err) {
      alert(err.message || "Errore eliminazione rotta");
    }
  };

  const handleAssign = async () => {
    if (!selectedRouteId || !driverId) return;
    try {
      await assignRouteToDriver(selectedRouteId, driverId);
      alert("Driver assegnato!");
      setDriverId("");
      setSelectedRouteId(null);
      await loadRoutes();
    } catch (err) {
      alert(err.message || "Errore assegnazione driver");
    }
  };

  const openEdit = (route) => {
    setEditError("");
    setEditingRoute(route);
    setEditForm({
      origin: route.origin || "",
      destination: route.destination || "",
      status: route.status || "planned"
    });
  };

  const handleUpdateRoute = async () => {
    if (!editingRoute) return;
    try {
      await updateRoute(editingRoute.id, editForm);
      setEditingRoute(null);
      await loadRoutes();
    } catch (err) {
      setEditError(err.message || "Modifica non riuscita");
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sortBy, sortOrder]);

  useEffect(() => {
    const timer = setTimeout(loadRoutes, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter, sortBy, sortOrder, page]);

  useEffect(() => {
    if (admin) loadDrivers();
  }, [admin]);

  return (
    <Layout>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-slate-900">🚚 Gestione Rotte</h2>
        <p className="text-sm text-slate-500 mt-1">{totalCount} rotte totali</p>
      </div>

      {error && <p className="text-red-600 mb-4">{error}</p>}

      {/* Filter bar */}
      <div className="card p-4 border border-slate-200 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Cerca nome, origine, destinazione..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="">Tutti gli stati</option>
            <option value="planned">🟡 Pianificata</option>
            <option value="assigned">🟣 Assegnata</option>
            <option value="in_transit">🔵 In transito</option>
            <option value="completed">🟢 Completata</option>
            <option value="cancelled">⚫ Annullata</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="departure_time">Ordina per data</option>
            <option value="name">Ordina per nome</option>
            <option value="status">Ordina per stato</option>
          </select>
          <button
            onClick={() => setSortOrder((o) => (o === "asc" ? "desc" : "asc"))}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm hover:bg-slate-50 transition"
          >
            {sortOrder === "asc" ? "↑ Crescente" : "↓ Decrescente"}
          </button>
        </div>
      </div>

      {loading ? (
        <p>Caricamento...</p>
      ) : (
        <table className="w-full text-sm border">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2">ID</th>
              <th>Origine</th>
              <th>Destinazione</th>
              <th>Stato</th>
              <th>Driver</th>
              <th>Veicolo</th>
              <th>Pacchi</th>
              <th>Azioni</th>
            </tr>
          </thead>
          <tbody>
            {routes.map((route) => (
              <tr key={route.id} className="border-b hover:bg-gray-50">
                <td className="p-2">{route.id}</td>
                <td>{route.origin}</td>
                <td>{route.destination}</td>
                <td>
                  <span className={`px-2 py-1 rounded text-xs ${
                    route.status === 'completed' ? 'bg-green-100 text-green-800' :
                    route.status === 'in_transit' ? 'bg-blue-100 text-blue-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {names[route.status] || route.status}
                  </span>
                </td>
                <td>
                  {route.driver ? (
                    <span className="text-sm">
                      {route.driver.name} {route.driver.surname}
                    </span>
                  ) : (
                    <span className="text-gray-400 text-sm">Non assegnato</span>
                  )}
                </td>
                <td>
                  {route.vehicle ? (
                    <span className="text-sm font-mono">{route.vehicle.plate}</span>
                  ) : (
                    <span className="text-gray-400 text-sm">-</span>
                  )}
                </td>
                <td>{route.waybills?.reduce((acc, w) => acc + w.parcels.length, 0) || 0}</td>
                <td className="flex gap-2 p-2">
                  {admin && ['planned','assigned'].includes(route.status) && (<button
                    className="bg-blue-600 text-white px-3 py-1 rounded text-xs"
                    title="Assegna driver"
                    onClick={() => setSelectedRouteId(route.id)}
                  >
                    Assegna
                  </button>)}
                  <Link
                    to={`/routes/${route.id}`}
                    className="bg-green-600 text-white px-3 py-1 rounded text-xs text-center hover:bg-green-700"
                    title="Visualizza dettagli rotta"
                  >
                    Dettagli
                  </Link>
                  <button
                    className="bg-gray-600 text-white px-3 py-1 rounded text-xs"
                    title="Anteprima rotta"
                    onClick={() => setViewingRoute(route)}
                  >
                    Anteprima
                  </button>
                  {admin && route.status !== 'completed' && (<button
                    className="bg-indigo-600 text-white px-3 py-1 rounded text-xs"
                    title="Modifica rotta"
                    onClick={() => openEdit(route)}
                  >
                    Modifica
                  </button>)}
                  {admin && ['planned','assigned','cancelled'].includes(route.status) && (<button
                    className="bg-red-600 text-white px-3 py-1 rounded text-xs"
                    title="Elimina rotta"
                    onClick={() => handleDelete(route.id)}
                  >
                    Elimina
                  </button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 px-2">
          <span className="text-sm text-slate-500">
            Pagina {page} di {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ← Precedente
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Successiva →
            </button>
          </div>
        </div>
      )}

      {selectedRouteId && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-auto overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">📤 Assegna Driver</h3>
              <button onClick={() => { setDriverId(''); setSelectedRouteId(null); }} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">×</button>
            </div>
            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              <p className="text-sm text-slate-500">Seleziona il driver da assegnare alla rotta <span className="font-semibold text-slate-700">#{selectedRouteId}</span></p>
              <select
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">-- Seleziona driver --</option>
                {drivers.map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name} {driver.surname} {driver.vehicles?.length > 0 ? '✓ veicolo' : '⚠️ no veicolo'}
                  </option>
                ))}
              </select>
            </div>
            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button
                onClick={() => { setDriverId(''); setSelectedRouteId(null); }}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200 transition"
              >
                Annulla
              </button>
              <button
                className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-green-600 hover:bg-green-700 disabled:opacity-40 transition"
                onClick={handleAssign}
                disabled={!driverId}
              >
                ✅ Assegna
              </button>
            </div>
          </div>
        </div>
      )}

      {editingRoute && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-auto overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-900">✏️ Modifica Rotta #{editingRoute.id}</h3>
              <button onClick={() => setEditingRoute(null)} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">×</button>
            </div>
            {/* Body */}
            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Origine</label>
                <input
                  value={editForm.origin}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, origin: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  placeholder="Es. Milano hub"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Destinazione</label>
                <input
                  value={editForm.destination}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, destination: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  placeholder="Es. Roma deposito"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Stato</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                >
                  {[editingRoute.status, ...({
                    planned:['cancelled'], assigned:['in_transit','cancelled'],
                    in_transit:['completed','cancelled'], completed:[], cancelled:['planned']
                  }[editingRoute.status] || [])].map(status => (
                    <option key={status} value={status}>
                      {{planned:'Pianificata', assigned:'Assegnata', in_transit:'In corso',
                        completed:'Completata', cancelled:'Annullata'}[status] || status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {editError && <p role="alert" className="mx-6 mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{editError}</p>}
            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200 transition" onClick={() => setEditingRoute(null)}>Annulla</button>
              <button className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition" onClick={handleUpdateRoute}>💾 Salva</button>
            </div>
          </div>
        </div>
      )}

      {viewingRoute && (
        <RouteDetailsModal
          route={viewingRoute}
          onClose={() => setViewingRoute(null)}
        />
      )}
    </Layout>
  );
}
