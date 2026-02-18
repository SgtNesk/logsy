import { useEffect, useState, useRef } from "react";
import QRCode from "qrcode.react";
import Layout from "../components/Layout";
import ParcelModal from "../components/ParcelModal";
import ParcelDetailsModal from "../components/ParcelDetailsModal";
import CSVImportModal from "../components/CSVImportModal";
import { deleteParcel, createParcel, updateParcel } from "../utils/parcel";

import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Warehouse() {
  const [parcels, setParcels] = useState([]);
  const [selectedParcels, setSelectedParcels] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [creatingParcel, setCreatingParcel] = useState(false);
  const [editingParcel, setEditingParcel] = useState(null);
  const [viewingParcel, setViewingParcel] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [showCreateRouteModal, setShowCreateRouteModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [routeName, setRouteName] = useState("");
  const [routeOrigin, setRouteOrigin] = useState("");
  const [routeDestination, setRouteDestination] = useState("");
  const [driverInCreate, setDriverInCreate] = useState("");
  const [selectedDriver, setSelectedDriver] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const lastSelectedIdx = useRef(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editingStatusId, setEditingStatusId] = useState(null);
  const [newStatus, setNewStatus] = useState("");
  const [showQRParcel, setShowQRParcel] = useState(null);
  const [autoAssigning, setAutoAssigning] = useState(false);
  const [autoAssignResult, setAutoAssignResult] = useState(null);
  const [success, setSuccess] = useState("");
  const [sortField, setSortField] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const qrRef = useRef();

  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("userRole") || "admin";

  // Enum dei status
  const PARCEL_STATUSES = [
    "PENDING",
    "ASSIGNED",
    "PICKED_UP",
    "IN_TRANSIT",
    "DELIVERED",
    "FAILED",
    "RETURNED"
  ];

  // Mappa colori per status
  const statusColors = {
    PENDING: "bg-gray-500",
    ASSIGNED: "bg-blue-600",
    PICKED_UP: "bg-indigo-600",
    IN_TRANSIT: "bg-orange-500",
    DELIVERED: "bg-green-600",
    FAILED: "bg-red-600",
    RETURNED: "bg-purple-600"
  };

  const fetchParcels = async () => {
    try {
      const res = await fetch(`${API_URL}/api/parcels`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Errore caricamento pacchi");
      setParcels(data);
    } catch (err) {
      console.error("Errore fetch pacchi:", err);
      setError("Errore nel recupero pacchi.");
    }
  };

  const fetchDrivers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Errore caricamento driver");
      // Filtra solo i driver
      const driverList = data.filter((u) => u.role?.name?.toLowerCase() === "driver");
      setDrivers(driverList);
    } catch (err) {
      console.error("Errore fetch driver:", err);
    }
  };

  // Selezione con shift-click (range) o click singolo
  const handleRowClick = (id, idx, e) => {
    if (e.shiftKey && lastSelectedIdx.current !== null) {
      const lo = Math.min(lastSelectedIdx.current, idx);
      const hi = Math.max(lastSelectedIdx.current, idx);
      const rangeIds = parcels.slice(lo, hi + 1).map(p => p.id);
      setSelectedParcels(prev => {
        const set = new Set(prev);
        rangeIds.forEach(rid => set.add(rid));
        return Array.from(set);
      });
    } else {
      setSelectedParcels(prev =>
        prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
      );
      lastSelectedIdx.current = idx;
    }
  };

  const toggleSelect = (id) => {
    setSelectedParcels((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (selectedParcels.length === parcels.length) {
      setSelectedParcels([]);
      lastSelectedIdx.current = null;
    } else {
      setSelectedParcels(parcels.map(p => p.id));
      lastSelectedIdx.current = null;
    }
  };

  const handleChangeStatus = async (parcelId, status) => {
    setLoading(true);
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/parcels/${parcelId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Errore cambio status");

      setSuccess("Stato aggiornato con successo.");
      setTimeout(() => setSuccess(""), 3000);
      await fetchParcels();
      setEditingStatusId(null);
      setNewStatus("");
    } catch (err) {
      console.error("❌ Errore cambio status:", err.message);
      setError("Errore: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteParcel = async (id) => {
    if (!window.confirm("Sei sicuro di voler eliminare questo pacco?")) return;
    try {
      await deleteParcel(id);
      setSuccess("Pacco eliminato con successo.");
      setTimeout(() => setSuccess(""), 3000);
      await fetchParcels();
    } catch (err) {
      console.error("Errore durante l'eliminazione:", err.message);
      setError("Errore durante l'eliminazione del pacco.");
    }
  };

  // Sorting helper
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const sortedParcels = [...parcels].sort((a, b) => {
    let av = a[sortField], bv = b[sortField];
    if (av == null) av = "";
    if (bv == null) bv = "";
    // Date fields
    if (sortField === "createdAt" || sortField === "updatedAt") {
      av = new Date(av).getTime() || 0;
      bv = new Date(bv).getTime() || 0;
      return sortDir === "asc" ? av - bv : bv - av;
    }
    // Numeric
    if (typeof av === "number" && typeof bv === "number") {
      return sortDir === "asc" ? av - bv : bv - av;
    }
    // String
    const cmp = String(av).localeCompare(String(bv), "it", { sensitivity: "base" });
    return sortDir === "asc" ? cmp : -cmp;
  });

  const SortTh = ({ field, children, className = "" }) => {
    const active = sortField === field;
    const arrow = active ? (sortDir === "asc" ? " ▲" : " ▼") : " ⇅";
    return (
      <th
        className={`cursor-pointer select-none hover:bg-gray-200 ${active ? "text-blue-700" : ""} ${className}`}
        onClick={() => handleSort(field)}
        title={`Ordina per ${children}`}
      >
        {children}<span className="text-xs opacity-60">{arrow}</span>
      </th>
    );
  };

  const handleCreateRoute = async () => {
    if (!routeName.trim()) {
      setError("Inserisci un nome per la rotta");
      return;
    }
    if (selectedParcels.length === 0) {
      setError("Seleziona almeno un pacco");
      return;
    }

    setLoading(true);
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/routes/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          parcelIds: selectedParcels,
          name: routeName.trim(),
          origin: routeOrigin.trim() || undefined,
          destination: routeDestination.trim() || undefined,
          driverId: driverInCreate || undefined,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Errore creazione rotta");

      setSelectedRouteId(result.id);
      setShowCreateRouteModal(false);
      // Se driver già assegnato in fase di creazione, non aprire modal assign
      if (!driverInCreate) setShowAssignModal(true);
      setError("");
      setSuccess(driverInCreate ? "Rotta creata e driver assegnato con successo!" : "Rotta creata con successo!");
      setTimeout(() => setSuccess(""), 4000);
      setRouteName("");
      setRouteOrigin("");
      setRouteDestination("");
      setDriverInCreate("");
      setSelectedParcels([]);
      lastSelectedIdx.current = null;
      await fetchParcels();
    } catch (err) {
      console.error("❌ Errore creazione rotta:", err.message);
      setError("Errore: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAssignDriver = async () => {
    if (!selectedDriver) {
      setError("Seleziona un driver");
      return;
    }
    if (!selectedRouteId) {
      setError("Rotta non trovata");
      return;
    }

    setLoading(true);
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const response = await fetch(`${API_URL}/api/routes/${selectedRouteId}/assign`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          driverId: parseInt(selectedDriver),
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Errore assegnazione driver");

      setSuccess("Driver assegnato con successo!");
      setTimeout(() => setSuccess(""), 3000);
      setShowAssignModal(false);
      setSelectedParcels([]);
      setSelectedDriver("");
      setRouteOrigin("");
      setRouteDestination("");
      setSelectedRouteId(null);
      setError("");
      await fetchParcels();
    } catch (err) {
      console.error("❌ Errore assegnazione:", err.message);
      setError("Errore: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCSVImport = async () => {
    await fetchParcels();
    setImportModalOpen(false);
  };

  useEffect(() => {
    fetchParcels();
    fetchDrivers();
  }, []);

  const handleAutoAssign = async () => {
    setAutoAssigning(true); setAutoAssignResult(null);
    try {
      let csrf = getCSRFToken();
      if (!csrf) csrf = await fetchCSRFToken();
      const r = await fetch(`${API_URL}/api/parcels/auto-assign`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      });
      const d = await r.json();
      setAutoAssignResult(d);
      if (d.assigned > 0) await fetchParcels();
    } catch (e) { setError('Errore auto-assegnazione'); }
    setAutoAssigning(false);
  };

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">📦 Magazzino – Gestione Pacchi</h2>

      {error && (
        <div className="mb-3 bg-red-50 border border-red-300 text-red-700 rounded px-4 py-2 flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError("")} className="ml-4 text-red-400 hover:text-red-600 font-bold">✕</button>
        </div>
      )}
      {success && (
        <div className="mb-3 bg-green-50 border border-green-300 text-green-700 rounded px-4 py-2 flex items-center justify-between">
          <span>✅ {success}</span>
          <button onClick={() => setSuccess("")} className="ml-4 text-green-400 hover:text-green-600 font-bold">✕</button>
        </div>
      )}
      <div className="max-h-[800px] overflow-y-auto border rounded">
      <table className="w-full text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">
              <input
                type="checkbox"
                title="Seleziona tutti"
                checked={parcels.length > 0 && selectedParcels.length === parcels.length}
                onChange={selectAll}
              />
            </th>
            <SortTh field="code">ID Pacco</SortTh>
            <SortTh field="recipientName">Destinatario</SortTh>
            <SortTh field="recipientAddress">Indirizzo</SortTh>
            <th>Telefono</th>
            <SortTh field="status">Stato</SortTh>
            <SortTh field="createdAt">Data</SortTh>
            <th>📍</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sortedParcels.map((p, idx) => (
            <tr
              key={p.id}
              className={`border-b hover:bg-blue-50 cursor-pointer select-none ${selectedParcels.includes(p.id) ? 'bg-blue-50' : ''}`}
              onClick={(e) => { if (e.target.type !== 'checkbox' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'INPUT') handleRowClick(p.id, idx, e); }}
            >
              <td className="text-center p-2">
                <input
                  type="checkbox"
                  checked={selectedParcels.includes(p.id)}
                  onChange={(e) => handleRowClick(p.id, idx, e.nativeEvent)}
                  onClick={(e) => e.stopPropagation()}
                />
              </td>
              <td className="p-2 font-mono text-xs">{p.code}</td>
              <td className="p-2">{p.recipientName}</td>
              <td className="p-2 text-xs text-gray-600">{p.recipientAddress}</td>
              <td className="p-2 text-xs">{p.recipientPhone}</td>
              <td className="p-2">
                {editingStatusId === p.id ? (
                  <div className="flex gap-1">
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="text-sm border rounded px-2 py-1"
                    >
                      <option value="">-- Seleziona --</option>
                      {PARCEL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        if (newStatus) handleChangeStatus(p.id, newStatus);
                      }}
                      disabled={loading || !newStatus}
                      className="bg-green-500 text-white px-2 py-1 rounded text-xs disabled:opacity-50"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => {
                        setEditingStatusId(null);
                        setNewStatus("");
                      }}
                      className="bg-gray-400 text-white px-2 py-1 rounded text-xs"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-3 py-1 rounded text-white text-xs font-bold ${
                        statusColors[p.status] || "bg-gray-400"
                      }`}
                    >
                      {p.status}
                    </span>
                    {userRole?.toLowerCase() === "admin" && (
                      <button
                        onClick={() => {
                          setEditingStatusId(p.id);
                          setNewStatus(p.status);
                        }}
                        className="text-blue-600 hover:text-blue-800 text-sm underline"
                        title="Cambia status"
                      >
                        📝
                      </button>
                    )}
                  </div>
                )}
              </td>
              <td className="p-2 text-xs text-gray-400 whitespace-nowrap">
                {p.createdAt ? new Date(p.createdAt).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—'}
              </td>
              <td className="text-center p-2">
                {p.assignedToRoute ? (
                  <span title="Assegnato a rotta" className="text-green-500 text-xl">🟢</span>
                ) : (
                  <span title="Non assegnato" className="text-gray-300 text-xl">⚪</span>
                )}
              </td>
              <td className="p-2 text-right">
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setShowQRParcel(p)}
                    className="text-green-600 hover:text-green-800 text-sm underline"
                    title="Genera Etichetta QR"
                  >
                    📲
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        const r = await fetch(`${API_URL}/api/parcels/${p.id}`, { headers: { Authorization: `Bearer ${token}` } });
                        if (r.ok) setViewingParcel(await r.json());
                        else setViewingParcel(p);
                      } catch { setViewingParcel(p); }
                    }}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                    title="Visualizza i dettagli del pacco"
                  >
                    📄
                  </button>
                  <button
                    onClick={() => setEditingParcel(p)}
                    className="text-yellow-600 hover:text-yellow-800 text-sm underline"
                    title="Modifica questo pacco"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => handleDeleteParcel(p.id)}
                    className="text-red-600 hover:text-red-800 text-sm underline"
                    title="Elimina questo pacco"
                  >
                    🗑️
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="sticky bottom-0 bg-white py-4 mt-6 flex items-center gap-4 border-t z-10">
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          disabled={selectedParcels.length === 0}
          onClick={() => {
            setError("");
            setShowCreateRouteModal(true);
          }}
        >
          ➕ Crea rotta ({selectedParcels.length} pacco{selectedParcels.length !== 1 ? "i" : ""})
        </button>

        <button
          onClick={() => setCreatingParcel(true)}
          className="bg-purple-600 text-white px-4 py-2 rounded"
        >
          ➕ Nuovo Pacco
        </button>

        <button
          onClick={() => setImportModalOpen(true)}
          className="bg-gray-600 text-white px-4 py-2 rounded"
        >
          📥 Importa da CSV
        </button>

        <button
          onClick={handleAutoAssign}
          disabled={autoAssigning}
          className="bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-4 py-2 rounded font-semibold"
        >
          {autoAssigning ? '⏳ Assegnando...' : '🤖 Auto-assegna'}
        </button>

        {autoAssignResult && (
          <span className={`text-sm font-medium ${autoAssignResult.assigned > 0 ? 'text-green-600' : 'text-gray-500'}`}>
            {autoAssignResult.assigned > 0
              ? `✅ ${autoAssignResult.assigned} pacco/chi assegnati automaticamente`
              : '📭 Nessun pacco assegnabile'}
          </span>
        )}
      </div>

      {(creatingParcel || editingParcel) && (
        <ParcelModal
          mode={creatingParcel ? "create" : "edit"}
          parcel={editingParcel}
          onClose={() => {
            setCreatingParcel(false);
            setEditingParcel(null);
          }}
          onSubmit={async (data) => {
            try {
              if (creatingParcel) {
                await createParcel(data);
                setSuccess("Pacco creato con successo!");
              } else {
                await updateParcel(data.id, data);
                setSuccess("Pacco aggiornato con successo!");
              }
              setTimeout(() => setSuccess(""), 3000);
              await fetchParcels();
            } catch (err) {
              console.error("Errore salvataggio pacco:", err);
              setError("Errore durante il salvataggio.");
            }
          }}
        />
      )}

      {viewingParcel && (
        <ParcelDetailsModal
          parcel={viewingParcel}
          onClose={() => setViewingParcel(null)}
        />
      )}

      {importModalOpen && (
        <CSVImportModal
          onClose={() => setImportModalOpen(false)}
          onImport={handleCSVImport} 
        />
      )}

      {/* Modal: Crea Rotta */}
      {showCreateRouteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-lg w-full">
            <h3 className="text-xl font-bold mb-1">🚚 Crea nuova rotta</h3>
            <p className="text-sm text-gray-500 mb-4">{selectedParcels.length} pacco{selectedParcels.length !== 1 ? 'i' : ''} selezionato{selectedParcels.length !== 1 ? 'i' : ''}</p>
            {error && <p className="text-red-600 mb-3 text-sm bg-red-50 p-2 rounded">{error}</p>}

            <div className="mb-4">
              <label className="block font-semibold mb-1">Nome rotta <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="es: RT-Milano-Centro-2026"
                className="w-full border p-2 rounded focus:ring-2 focus:ring-blue-300 outline-none"
                autoFocus
              />
              <p className="text-xs text-gray-400 mt-1">Identificativo univoco della rotta (stringa libera)</p>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block font-semibold mb-1 text-sm">Origine <span className="text-gray-400">(opz.)</span></label>
                <input
                  type="text"
                  value={routeOrigin}
                  onChange={(e) => setRouteOrigin(e.target.value)}
                  placeholder="es: Magazzino Milano"
                  className="w-full border p-2 rounded text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-sm">Destinazione <span className="text-gray-400">(opz.)</span></label>
                <input
                  type="text"
                  value={routeDestination}
                  onChange={(e) => setRouteDestination(e.target.value)}
                  placeholder="es: Milano Nord"
                  className="w-full border p-2 rounded text-sm"
                />
              </div>
            </div>

            <div className="mb-5">
              <label className="block font-semibold mb-1">Assegna driver <span className="text-gray-400">(opz. — puoi farlo dopo)</span></label>
              <select
                value={driverInCreate}
                onChange={(e) => setDriverInCreate(e.target.value)}
                className="w-full border p-2 rounded"
              >
                <option value="">— Nessun driver per ora —</option>
                {drivers.map(d => (
                  <option key={d.id} value={d.id}>{d.name} {d.surname}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setShowCreateRouteModal(false); setError(""); }}
                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded font-medium"
              >
                Annulla
              </button>
              <button
                onClick={handleCreateRoute}
                disabled={loading || !routeName.trim()}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded font-semibold disabled:opacity-50"
              >
                {loading ? "⏳ Creazione..." : "✅ Crea rotta"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Assegna Driver */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">🚚 Assegna driver alla rotta</h3>
            {error && <p className="text-red-600 mb-2">{error}</p>}
            
            <div className="mb-4">
              <label className="block font-semibold mb-2">Seleziona driver</label>
              <select
                value={selectedDriver}
                onChange={(e) => setSelectedDriver(e.target.value)}
                className="w-full border p-2 rounded"
              >
                <option value="">-- Seleziona --</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.surname} ({d.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setSelectedDriver("");
                  setError("");
                }}
                className="flex-1 bg-gray-400 text-white px-4 py-2 rounded"
              >
                Annulla
              </button>
              <button
                onClick={handleAssignDriver}
                disabled={loading}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
              >
                {loading ? "⏳ Assegnazione..." : "📤 Assegna"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {showQRParcel && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-sm w-full">
            <h3 className="text-lg font-bold mb-4">📲 Etichetta QR</h3>
            
            <div className="flex flex-col items-center gap-4">
              {/* QR Code */}
              <div ref={qrRef} className="flex justify-center bg-gray-50 p-4 rounded">
                <QRCode
                  value={JSON.stringify({
                    parcelId: showQRParcel.id,
                    indirizzo: showQRParcel.recipientAddress,
                    sequenza: "1"
                  })}
                  size={128}
                  level="H"
                  includeMargin={true}
                />
              </div>

              {/* Parcel Info */}
              <div className="w-full bg-gray-50 p-3 rounded text-sm">
                <p><strong>Codice:</strong> {showQRParcel.code}</p>
                <p><strong>Destinatario:</strong> {showQRParcel.recipientName}</p>
                <p><strong>Indirizzo:</strong> {showQRParcel.recipientAddress}</p>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 w-full flex-wrap">
                <button
                  onClick={() => {
                    if (qrRef.current) {
                      const canvas = qrRef.current.querySelector("canvas");
                      const image = canvas.toDataURL("image/png");
                      const link = document.createElement("a");
                      link.href = image;
                      link.download = `etichetta_qr_${showQRParcel.code}.png`;
                      link.click();
                    }
                  }}
                  className="flex-1 bg-blue-600 text-white px-3 py-2 rounded hover:bg-blue-700 transition text-sm font-medium"
                >
                  💾 Scarica QR
                </button>
                <button
                  onClick={() => {
                    const w = window.open(`${API_URL}/api/parcels/${showQRParcel.id}/label?token=${token}`, '_blank');
                    w?.focus();
                  }}
                  className="flex-1 bg-indigo-600 text-white px-3 py-2 rounded hover:bg-indigo-700 transition text-sm font-medium"
                >
                  🖨️ Etichetta
                </button>
                <button
                  onClick={() => setShowQRParcel(null)}
                  className="flex-1 bg-gray-500 text-white px-3 py-2 rounded hover:bg-gray-600 transition text-sm font-medium"
                >
                  Chiudi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </Layout>
  );
}
