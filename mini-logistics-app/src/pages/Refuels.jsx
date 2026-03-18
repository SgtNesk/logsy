import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Refuels() {
  const [refuels, setRefuels] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingRefuel, setEditingRefuel] = useState(null);
  const [formData, setFormData] = useState({
    vehicleId: "",
    date: new Date().toISOString().split('T')[0],
    liters: "",
    cost: ""
  });

  const token = localStorage.getItem("token");

  const fetchRefuels = async () => {
    try {
      const params = new URLSearchParams();
      if (vehicleFilter) params.append("vehicleId", vehicleFilter);
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      const response = await fetch(`${API_URL}/api/refuels?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch rifornimenti");
      const data = await response.json();
      setRefuels(data.data || []);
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
    fetchRefuels();
  }, [vehicleFilter, dateFrom, dateTo]);

  const handleExportCSV = () => {
    const items = selected.length > 0 ? refuels.filter((r) => selected.includes(r.id)) : refuels;
    if (items.length === 0) return alert("Nessun dato da esportare");
    const headers = ["Data", "Veicolo", "Litri", "Costo", "€/L"];
    const rows = items.map((r) => [
      new Date(r.date).toLocaleDateString("it-IT"),
      r.vehicle?.plate || "",
      r.liters,
      r.cost.toFixed(2),
      (r.cost / r.liters).toFixed(3),
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rifornimenti_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id) => setSelected((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const toggleSelectAll = () => setSelected((p) => p.length === refuels.length ? [] : refuels.map((r) => r.id));

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const endpoint = editingRefuel ? `${API_URL}/api/refuels/${editingRefuel.id}` : `${API_URL}/api/refuels`;
      const method = editingRefuel ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error(editingRefuel ? "Errore modifica rifornimento" : "Errore creazione rifornimento");

      setShowModal(false);
      setEditingRefuel(null);
      setFormData({
        vehicleId: "",
        date: new Date().toISOString().split('T')[0],
        liters: "",
        cost: ""
      });
      fetchRefuels();
    } catch (err) {
      console.error("Errore:", err);
      alert(editingRefuel ? "Errore nella modifica del rifornimento" : "Errore nella creazione del rifornimento");
    }
  };

  const openEditModal = (refuel) => {
    setEditingRefuel(refuel);
    setFormData({
      vehicleId: refuel.vehicleId,
      date: new Date(refuel.date).toISOString().split('T')[0],
      liters: refuel.liters,
      cost: refuel.cost
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (!confirm("Sei sicuro di voler eliminare questo rifornimento?")) return;

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/refuels/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        }
      });

      if (!response.ok) throw new Error("Errore eliminazione");
      fetchRefuels();
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nell'eliminazione");
    }
  };

  const totalCost = refuels.reduce((sum, r) => sum + r.cost, 0);
  const totalLiters = refuels.reduce((sum, r) => sum + r.liters, 0);
  const avgPricePerLiter = totalLiters > 0 ? totalCost / totalLiters : 0;

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">⛽ Rifornimenti</h1>
          <p className="text-slate-600 mt-2">Gestisci i rifornimenti della flotta</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="card p-4 bg-blue-50 border border-blue-200">
            <div className="text-blue-600 text-sm font-medium">Totale Speso</div>
            <div className="text-2xl font-bold text-blue-900">€{totalCost.toFixed(2)}</div>
          </div>
          <div className="card p-4 bg-green-50 border border-green-200">
            <div className="text-green-600 text-sm font-medium">Litri Totali</div>
            <div className="text-2xl font-bold text-green-900">{totalLiters.toFixed(1)} L</div>
          </div>
          <div className="card p-4 bg-purple-50 border border-purple-200">
            <div className="text-purple-600 text-sm font-medium">Prezzo Medio/L</div>
            <div className="text-2xl font-bold text-purple-900">€{avgPricePerLiter.toFixed(2)}</div>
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
              ➕ Nuovo Rifornimento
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
                  <th><input type="checkbox" className="checkbox checkbox-sm" checked={selected.length === refuels.length && refuels.length > 0} onChange={toggleSelectAll} /></th>
                  <th>Data</th>
                  <th>Veicolo</th>
                  <th>Litri</th>
                  <th>Costo</th>
                  <th>€/L</th>
                  <th>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {refuels.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-8 text-slate-500">
                      Nessun rifornimento trovato
                    </td>
                  </tr>
                ) : (
                  refuels.map((refuel) => (
                    <tr key={refuel.id} className={selected.includes(refuel.id) ? "bg-blue-50" : ""}>
                      <td><input type="checkbox" className="checkbox checkbox-sm" checked={selected.includes(refuel.id)} onChange={() => toggleSelect(refuel.id)} /></td>
                      <td>{new Date(refuel.date).toLocaleDateString('it-IT')}</td>
                      <td>
                        <div className="font-medium">{refuel.vehicle.plate}</div>
                        <div className="text-sm text-slate-600">{refuel.vehicle.model}</div>
                      </td>
                      <td>{refuel.liters.toFixed(1)} L</td>
                      <td className="font-semibold">€{refuel.cost.toFixed(2)}</td>
                      <td>€{(refuel.cost / refuel.liters).toFixed(2)}</td>
                      <td className="flex gap-2">
                        <button
                          onClick={() => openEditModal(refuel)}
                          className="btn btn-sm btn-primary"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(refuel.id)}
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
              <h2 className="text-2xl font-bold mb-4">{editingRefuel ? "Modifica Rifornimento" : "Nuovo Rifornimento"}</h2>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Veicolo</label>
                    <select
                      value={formData.vehicleId}
                      onChange={(e) => setFormData({...formData, vehicleId: e.target.value})}
                      className="input w-full"
                      required
                      disabled={!!editingRefuel}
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
                    <label className="block text-sm font-medium mb-1">Litri</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.liters}
                      onChange={(e) => setFormData({...formData, liters: e.target.value})}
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
                    {editingRefuel ? "Salva" : "Crea"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingRefuel(null);
                      setFormData({
                        vehicleId: "",
                        date: new Date().toISOString().split('T')[0],
                        liters: "",
                        cost: ""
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
