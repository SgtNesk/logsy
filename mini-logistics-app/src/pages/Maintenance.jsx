import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Maintenance() {
  const [maintenances, setMaintenances] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingMaintenance, setEditingMaintenance] = useState(null);
  const [formData, setFormData] = useState({
    vehicleId: "",
    date: new Date().toISOString().split('T')[0],
    description: "",
    cost: "",
    workshop: ""
  });

  const token = localStorage.getItem("token");

  const fetchMaintenances = async () => {
    try {
      const params = new URLSearchParams();
      if (vehicleFilter) params.append("vehicleId", vehicleFilter);
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      const response = await fetch(`${API_URL}/api/maintenance?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch manutenzioni");
      const data = await response.json();
      setMaintenances(data.data || []);
      setSelected([]);
    } catch (err) {
      console.error("Errore:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchVehicles = async () => {
    try {
      const response = await fetch(`${API_URL}/api/vehicles`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setVehicles(data.data || []);
      }
    } catch (err) {
      console.error("Errore:", err);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  useEffect(() => {
    fetchMaintenances();
  }, [vehicleFilter, dateFrom, dateTo]);

  const handleExportCSV = () => {
    const items = selected.length > 0 ? maintenances.filter((m) => selected.includes(m.id)) : maintenances;
    if (items.length === 0) return alert("Nessun dato da esportare");
    const headers = ["Data", "Veicolo", "Descrizione", "Officina", "Costo"];
    const rows = items.map((m) => [
      new Date(m.date).toLocaleDateString("it-IT"),
      m.vehicle?.plate || "",
      `"${(m.description || "").replace(/"/g, '""')}"`,
      `"${(m.workshop || "").replace(/"/g, '""')}"`,
      (m.cost || 0).toFixed(2),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `manutenzioni_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id) => setSelected((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const toggleSelectAll = () => setSelected((p) => p.length === maintenances.length ? [] : maintenances.map((m) => m.id));

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const endpoint = editingMaintenance ? `${API_URL}/api/maintenance/${editingMaintenance.id}` : `${API_URL}/api/maintenance`;
      const method = editingMaintenance ? "PATCH" : "POST";
      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error(editingMaintenance ? "Errore modifica manutenzione" : "Errore creazione manutenzione");

      setShowModal(false);
      setEditingMaintenance(null);
      setFormData({
        vehicleId: "",
        date: new Date().toISOString().split('T')[0],
        description: "",
        cost: "",
        workshop: ""
      });
      fetchMaintenances();
    } catch (err) {
      console.error("Errore:", err);
      alert(editingMaintenance ? "Errore nella modifica della manutenzione" : "Errore nella creazione della manutenzione");
    }
  };

  const openEditModal = (maintenance) => {
    setEditingMaintenance(maintenance);
    setFormData({
      vehicleId: maintenance.vehicleId,
      date: new Date(maintenance.date).toISOString().split('T')[0],
      description: maintenance.description,
      cost: maintenance.cost,
      workshop: maintenance.workshop
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm("Sei sicuro di voler eliminare questa manutenzione?")) return;

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/maintenance/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        }
      });

      if (!response.ok) throw new Error("Errore eliminazione");
      fetchMaintenances();
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nell'eliminazione");
    }
  };

  const totalCost = maintenances.reduce((sum, m) => sum + m.cost, 0);

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">🔧 Manutenzioni</h1>
          <p className="text-slate-600 mt-2">Gestisci le manutenzioni della flotta</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="card p-4 bg-amber-50 border border-amber-200">
            <div className="text-amber-600 text-sm font-medium">Totale Manutenzioni</div>
            <div className="text-2xl font-bold text-amber-900">{maintenances.length}</div>
          </div>
          <div className="card p-4 bg-red-50 border border-red-200">
            <div className="text-red-600 text-sm font-medium">Costo Totale</div>
            <div className="text-2xl font-bold text-red-900">€{totalCost.toFixed(2)}</div>
          </div>
          <div className="card p-4 bg-blue-50 border border-blue-200">
            <div className="text-blue-600 text-sm font-medium">Costo Medio</div>
            <div className="text-2xl font-bold text-blue-900">
              €{maintenances.length > 0 ? (totalCost / maintenances.length).toFixed(2) : 0}
            </div>
          </div>
        </div>

        {/* Filters & Actions */}
        <div className="card p-6 border border-slate-200 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="">Tutti i veicoli</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} - {v.model}
                </option>
              ))}
            </select>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Da</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">A</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <button onClick={handleExportCSV} className="px-4 py-2 border border-slate-300 rounded-lg text-sm hover:bg-slate-50 transition">
              📥 Esporta CSV {selected.length > 0 && `(${selected.length})`}
            </button>

            <button
              onClick={() => setShowModal(true)}
              className="btn btn-primary"
            >
              ➕ Nuova Manutenzione
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-12">Caricamento...</div>
        ) : (
          <div className="card overflow-hidden border border-slate-200">
            <table className="table w-full">
              <thead>
                <tr>
                  <th><input type="checkbox" className="checkbox checkbox-sm" checked={selected.length === maintenances.length && maintenances.length > 0} onChange={toggleSelectAll} /></th>
                  <th>Data</th>
                  <th>Veicolo</th>
                  <th>Descrizione</th>
                  <th>Officina</th>
                  <th>Costo</th>
                  <th>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {maintenances.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-8 text-slate-500">
                      Nessuna manutenzione trovata
                    </td>
                  </tr>
                ) : (
                  maintenances.map((m) => (
                    <tr key={m.id} className={selected.includes(m.id) ? "bg-blue-50" : ""}>
                      <td><input type="checkbox" className="checkbox checkbox-sm" checked={selected.includes(m.id)} onChange={() => toggleSelect(m.id)} /></td>
                      <td>{new Date(m.date).toLocaleDateString('it-IT')}</td>
                      <td>
                        <div className="font-medium">{m.vehicle.plate}</div>
                        <div className="text-sm text-slate-600">{m.vehicle.model}</div>
                      </td>
                      <td className="max-w-xs truncate">{m.description}</td>
                      <td>{m.workshop}</td>
                      <td className="font-semibold">€{m.cost.toFixed(2)}</td>
                      <td className="flex gap-2">
                        <button
                          onClick={() => openEditModal(m)}
                          className="btn btn-sm btn-primary"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(m.id)}
                          className="btn btn-sm btn-error"
                        >
                          🗑️
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <h2 className="text-2xl font-bold mb-4">{editingMaintenance ? "Modifica Manutenzione" : "Nuova Manutenzione"}</h2>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Veicolo</label>
                    <select
                      value={formData.vehicleId}
                      onChange={(e) => setFormData({...formData, vehicleId: e.target.value})}
                      className="input w-full"
                      required
                      disabled={!!editingMaintenance}
                    >
                      <option value="">Seleziona veicolo</option>
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate} - {v.model}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Data</label>
                    <input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({...formData, date: e.target.value})}
                      className="input w-full"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Descrizione</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      className="input w-full"
                      rows="3"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Officina</label>
                    <input
                      type="text"
                      value={formData.workshop}
                      onChange={(e) => setFormData({...formData, workshop: e.target.value})}
                      className="input w-full"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Costo (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.cost}
                      onChange={(e) => setFormData({...formData, cost: e.target.value})}
                      className="input w-full"
                      required
                    />
                  </div>
                </div>

                <div className="flex gap-2 mt-6">
                  <button type="submit" className="btn btn-primary flex-1">
                    {editingMaintenance ? "Salva" : "Crea"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingMaintenance(null);
                      setFormData({
                        vehicleId: "",
                        date: new Date().toISOString().split('T')[0],
                        description: "",
                        cost: "",
                        workshop: ""
                      });
                    }}
                    className="btn btn-ghost flex-1"
                  >
                    Annulla
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
