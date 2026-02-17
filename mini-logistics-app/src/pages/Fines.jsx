import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

export default function Fines() {
  const [fines, setFines] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [paidFilter, setPaidFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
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
      
      const response = await fetch(`${API_URL}/api/fines?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch multe");
      const data = await response.json();
      setFines(data);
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
        setVehicles(data);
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
  }, [vehicleFilter, paidFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const csrfToken = window.csrfToken || localStorage.getItem('csrfToken');
      const response = await fetch(`${API_URL}/api/fines`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      if (!response.ok) throw new Error("Errore creazione multa");

      setShowModal(false);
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
      alert("Errore nella creazione della multa");
    }
  };

  const handleTogglePaid = async (id, currentPaid) => {
    try {
      const csrfToken = window.csrfToken || localStorage.getItem('csrfToken');
      const response = await fetch(`${API_URL}/api/fines/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        credentials: "include",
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
      const csrfToken = window.csrfToken || localStorage.getItem('csrfToken');
      const response = await fetch(`${API_URL}/api/fines/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken
        },
        credentials: "include"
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
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
            <div className="flex gap-4">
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
            </div>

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
                    <td colSpan="6" className="text-center py-8 text-slate-500">
                      Nessuna multa trovata
                    </td>
                  </tr>
                ) : (
                  fines.map((fine) => (
                    <tr key={fine.id}>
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
                      <td>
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
              <h2 className="text-2xl font-bold mb-4">Nuova Multa</h2>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Veicolo</label>
                    <select
                      value={formData.vehicleId}
                      onChange={(e) => setFormData({...formData, vehicleId: e.target.value})}
                      className="input w-full"
                      required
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
                    Crea
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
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
