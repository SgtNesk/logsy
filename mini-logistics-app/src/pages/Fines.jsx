import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Fines() {
  const [fines, setFines] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [paidFilter, setPaidFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selected, setSelected] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingFine, setEditingFine] = useState(null);
  const [formData, setFormData] = useState({
    vehicleId: "",
    date: new Date().toISOString().split('T')[0],
    reason: "",
    amount: "",
    paid: false
  });

  const token = localStorage.getItem("token");

  const fetchFines = async () => {
    try {
      const params = new URLSearchParams();
      if (vehicleFilter) params.append('vehicleId', vehicleFilter);
      if (paidFilter !== "") params.append('paid', paidFilter);
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      
      const response = await fetch(`${API_URL}/api/fines?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch multe");
      const data = await response.json();
      setFines(data.data || []);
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
    fetchFines();
  }, [vehicleFilter, paidFilter, dateFrom, dateTo]);

  const handleExportCSV = () => {
    const items = selected.length > 0 ? fines.filter((f) => selected.includes(f.id)) : fines;
    if (items.length === 0) return alert("Nessun dato da esportare");
    const headers = ["Data", "Veicolo", "Motivo", "Importo", "Pagata"];
    const rows = items.map((f) => [
      new Date(f.date).toLocaleDateString("it-IT"),
      f.vehicle?.plate || "",
      `"${(f.reason || "").replace(/"/g, '""')}"`,
      (f.amount || 0).toFixed(2),
      f.paid ? "Si" : "No",
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `multe_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id) => setSelected((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
  const toggleSelectAll = () => setSelected((p) => p.length === fines.length ? [] : fines.map((f) => f.id));

  const handleDownloadPDF = async (fineId) => {
    try {
      const token = localStorage.getItem("token");
      const resp = await fetch(`${API_URL}/fines/${fineId}/letter`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Errore generazione PDF");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `multa_${fineId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const endpoint = editingFine ? `${API_URL}/api/fines/${editingFine.id}` : `${API_URL}/api/fines`;
      const method = editingFine ? "PATCH" : "POST";
      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error(editingFine ? "Errore modifica multa" : "Errore creazione multa");

      setShowModal(false);
      setEditingFine(null);
      setFormData({
        vehicleId: "",
        date: new Date().toISOString().split('T')[0],
        reason: "",
        amount: "",
        paid: false
      });
      fetchFines();
    } catch (err) {
      console.error("Errore:", err);
      alert(editingFine ? "Errore nella modifica della multa" : "Errore nella creazione della multa");
    }
  };

  const openEditModal = (fine) => {
    setEditingFine(fine);
    setFormData({
      vehicleId: fine.vehicleId,
      date: new Date(fine.date).toISOString().split('T')[0],
      reason: fine.reason,
      amount: fine.amount,
      paid: fine.paid
    });
    setShowModal(true);
  };

  const handleTogglePaid = async (id, currentPaid) => {
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/fines/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({ paid: !currentPaid }),
      });

      if (!response.ok) throw new Error("Errore aggiornamento");
      fetchFines();
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nell'aggiornamento");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Sei sicuro di voler eliminare questa multa?")) return;

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/fines/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        }
      });

      if (!response.ok) throw new Error("Errore eliminazione");
      fetchFines();
    } catch (err) {
      console.error("Errore:", err);
      alert("Errore nell'eliminazione");
    }
  };

  const totalAmount = fines.reduce((sum, f) => sum + f.amount, 0);
  const unpaidAmount = fines.filter(f => !f.paid).reduce((sum, f) => sum + f.amount, 0);
  const paidCount = fines.filter(f => f.paid).length;

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">🚨 Multe</h1>
          <p className="text-slate-600 mt-2">Gestisci le multe della flotta</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="card p-4 bg-red-50 border border-red-200">
            <div className="text-red-600 text-sm font-medium">Multe Totali</div>
            <div className="text-2xl font-bold text-red-900">{fines.length}</div>
          </div>
          <div className="card p-4 bg-orange-50 border border-orange-200">
            <div className="text-orange-600 text-sm font-medium">Non Pagate</div>
            <div className="text-2xl font-bold text-orange-900">
              {fines.filter(f => !f.paid).length}
            </div>
          </div>
          <div className="card p-4 bg-green-50 border border-green-200">
            <div className="text-green-600 text-sm font-medium">Pagate</div>
            <div className="text-2xl font-bold text-green-900">{paidCount}</div>
          </div>
          <div className="card p-4 bg-purple-50 border border-purple-200">
            <div className="text-purple-600 text-sm font-medium">Da Pagare</div>
            <div className="text-2xl font-bold text-purple-900">€{unpaidAmount.toFixed(2)}</div>
          </div>
        </div>

        {/* Filters & Actions */}
        <div className="card p-6 border border-slate-200 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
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

            <select
              value={paidFilter}
              onChange={(e) => setPaidFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="">Tutte</option>
              <option value="false">Non pagate</option>
              <option value="true">Pagate</option>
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
              ➕ Nuova Multa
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
                  <th><input type="checkbox" className="checkbox checkbox-sm" checked={selected.length === fines.length && fines.length > 0} onChange={toggleSelectAll} /></th>
                  <th>Data</th>
                  <th>Veicolo</th>
                  <th>Motivo</th>
                  <th>Importo</th>
                  <th>Stato</th>
                  <th>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {fines.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center py-8 text-slate-500">
                      Nessuna multa trovata
                    </td>
                  </tr>
                ) : (
                  fines.map((fine) => (
                    <tr key={fine.id} className={selected.includes(fine.id) ? "bg-blue-50" : ""}>
                      <td><input type="checkbox" className="checkbox checkbox-sm" checked={selected.includes(fine.id)} onChange={() => toggleSelect(fine.id)} /></td>
                      <td>{new Date(fine.date).toLocaleDateString('it-IT')}</td>
                      <td>
                        <div className="font-medium">{fine.vehicle.plate}</div>
                        <div className="text-sm text-slate-600">{fine.vehicle.model}</div>
                      </td>
                      <td className="max-w-xs truncate">{fine.reason}</td>
                      <td className="font-semibold">€{fine.amount.toFixed(2)}</td>
                      <td>
                        <button
                          onClick={() => handleTogglePaid(fine.id, fine.paid)}
                          className={`badge ${
                            fine.paid
                              ? "badge-success"
                              : "badge-error"
                          }`}
                        >
                          {fine.paid ? "✓ Pagata" : "✗ Non pagata"}
                        </button>
                      </td>
                      <td className="flex gap-2">
                        <button
                          onClick={() => handleDownloadPDF(fine.id)}
                          className="btn btn-sm btn-ghost"
                          title="Genera comunicazione PDF"
                        >
                          📄
                        </button>
                        <button
                          onClick={() => openEditModal(fine)}
                          className="btn btn-sm btn-primary"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(fine.id)}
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
              <h2 className="text-2xl font-bold mb-4">{editingFine ? "Modifica Multa" : "Nuova Multa"}</h2>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Veicolo</label>
                    <select
                      value={formData.vehicleId}
                      onChange={(e) => setFormData({...formData, vehicleId: e.target.value})}
                      className="input w-full"
                      required
                      disabled={!!editingFine}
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
                    <label className="block text-sm font-medium mb-1">Motivo</label>
                    <textarea
                      value={formData.reason}
                      onChange={(e) => setFormData({...formData, reason: e.target.value})}
                      className="input w-full"
                      rows="3"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">Importo (€)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.amount}
                      onChange={(e) => setFormData({...formData, amount: e.target.value})}
                      className="input w-full"
                      required
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="paid"
                      checked={formData.paid}
                      onChange={(e) => setFormData({...formData, paid: e.target.checked})}
                      className="w-4 h-4"
                    />
                    <label htmlFor="paid" className="text-sm font-medium">
                      Già pagata
                    </label>
                  </div>
                </div>

                <div className="flex gap-2 mt-6">
                  <button type="submit" className="btn btn-primary flex-1">
                    {editingFine ? "Salva" : "Crea"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setEditingFine(null);
                      setFormData({
                        vehicleId: "",
                        date: new Date().toISOString().split('T')[0],
                        reason: "",
                        amount: "",
                        paid: false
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
