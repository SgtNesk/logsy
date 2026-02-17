import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { fetchRoutes, deleteRoute, assignRouteToDriver, updateRoute } from "../utils/route";
import RouteDetailsModal from "../components/RouteDetailsModal";
import { API_URL } from "../utils/api";

export default function Routes() {
  const [routes, setRoutes] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [driverId, setDriverId] = useState("");
  const [viewingRoute, setViewingRoute] = useState(null);
  const [editingRoute, setEditingRoute] = useState(null);
  const [editForm, setEditForm] = useState({ origin: "", destination: "", status: "planned" });

  const loadRoutes = async () => {
    try {
      setLoading(true);
      const data = await fetchRoutes();
      console.log("Routes data:", data);
      setRoutes(data);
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
      alert("Errore eliminazione rotta");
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
      alert("Errore assegnazione driver");
    }
  };

  const openEdit = (route) => {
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
      alert("Errore modifica rotta");
    }
  };

  useEffect(() => {
    loadRoutes();
    loadDrivers();
  }, []);

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">🚚 Gestione Rotte</h2>

      {error && <p className="text-red-600">{error}</p>}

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
                    {route.status || "pending"}
                  </span>
                </td>
                <td>
                  {route.vehicle?.user ? (
                    <span className="text-sm">
                      {route.vehicle.user.name} {route.vehicle.user.surname}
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
                  <button
                    className="bg-blue-600 text-white px-3 py-1 rounded text-xs"
                    title="Assegna driver"
                    onClick={() => setSelectedRouteId(route.id)}
                  >
                    Assegna
                  </button>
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
                    Preview
                  </button>
                  <button
                    className="bg-indigo-600 text-white px-3 py-1 rounded text-xs"
                    title="Modifica rotta"
                    onClick={() => openEdit(route)}
                  >
                    Modifica
                  </button>
                  <button
                    className="bg-red-600 text-white px-3 py-1 rounded text-xs"
                    title="Elimina rotta"
                    onClick={() => handleDelete(route.id)}
                  >
                    Elimina
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {selectedRouteId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-md w-[400px]">
            <h3 className="text-lg font-bold mb-4">📤 Assegna Driver alla Rotta #{selectedRouteId}</h3>
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="border p-2 rounded w-full mb-3"
            >
              <option value="">-- Seleziona driver --</option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.name} {driver.surname} {driver.vehicles?.length > 0 ? '✓' : '⚠️ no veicolo'}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                className="bg-green-600 text-white px-4 py-2 rounded"
                onClick={handleAssign}
                disabled={!driverId}
              >
                ✅ Assegna
              </button>
              <button
                onClick={() => {
                  setDriverId("");
                  setSelectedRouteId(null);
                }}
                className="px-4 py-2 rounded bg-gray-300"
              >
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}

      {editingRoute && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-md w-[420px]">
            <h3 className="text-lg font-bold mb-4">✏️ Modifica Rotta #{editingRoute.id}</h3>
            <div className="space-y-3">
              <input
                value={editForm.origin}
                onChange={(e) => setEditForm((prev) => ({ ...prev, origin: e.target.value }))}
                className="border p-2 rounded w-full"
                placeholder="Origine"
              />
              <input
                value={editForm.destination}
                onChange={(e) => setEditForm((prev) => ({ ...prev, destination: e.target.value }))}
                className="border p-2 rounded w-full"
                placeholder="Destinazione"
              />
              <select
                value={editForm.status}
                onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                className="border p-2 rounded w-full"
              >
                <option value="planned">planned</option>
                <option value="assigned">assigned</option>
                <option value="in_transit">in_transit</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={handleUpdateRoute}>Salva</button>
              <button className="bg-gray-300 px-4 py-2 rounded" onClick={() => setEditingRoute(null)}>Annulla</button>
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
