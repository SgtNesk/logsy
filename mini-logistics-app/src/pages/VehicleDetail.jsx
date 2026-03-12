import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import VehicleFormModal from "../components/VehicleFormModal";
import QRCode from "qrcode.react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

import { API_URL, fetchCSRFToken, getCSRFToken } from "../utils/api";

export default function VehicleDetail() {
  const { plate } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("info");
  const [documents, setDocuments] = useState([]);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [docSuccess, setDocSuccess] = useState("");
  const [docError, setDocError] = useState("");
  const [renamingDocId, setRenamingDocId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [refuels, setRefuels] = useState([]);
  const [maintenanceList, setMaintenanceList] = useState([]);
  const fileInputRef = useRef();
  const [showEdit, setShowEdit] = useState(false);

  const ensureCsrfToken = async () => {
    const token = getCSRFToken();
    if (token) return token;
    return await fetchCSRFToken();
  };

  useEffect(() => {
    const fetchVehicle = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/vehicles/by-plate/${plate}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Errore caricamento veicolo");
        const data = await response.json();
        setVehicle(data);
        
        // Fetch documenti veicolo
        try {
          const docsResponse = await fetch(`${API_URL}/api/vehicle-docs/${data.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (docsResponse.ok) {
            const docsData = await docsResponse.json();
            setDocuments(docsData);
          }
        } catch (docErr) {}

        // Fetch rifornimenti e manutenzioni
        try {
          const [refRes, maintRes] = await Promise.all([
            fetch(`${API_URL}/api/refuels?vehicleId=${data.id}`, { headers: { Authorization: `Bearer ${token}` } }),
            fetch(`${API_URL}/api/maintenance?vehicleId=${data.id}`, { headers: { Authorization: `Bearer ${token}` } }),
          ]);
          if (refRes.ok) { const r = await refRes.json(); setRefuels(r.data || []); }
          if (maintRes.ok) { const m = await maintRes.json(); setMaintenanceList(m.data || []); }
        } catch (e) {}
      } catch (err) {
        console.error("Errore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [plate]);

  // Upload documento
  const handleUploadDocument = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const token = localStorage.getItem("token");
      const csrf = await ensureCsrfToken();
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", file.name.split(".").pop().toUpperCase());
      formData.append("description", `Documento ${new Date().toLocaleDateString()}`);

      const response = await fetch(`${API_URL}/api/vehicle-docs/${vehicle.id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, 'X-CSRF-Token': csrf },
        body: formData,
      });

      if (!response.ok) throw new Error("Errore caricamento documento");

      const newDoc = await response.json();
      setDocuments([...documents, newDoc]);
      setDocSuccess("Documento caricato con successo.");
      setTimeout(() => setDocSuccess(""), 3000);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Errore upload:", err);
      setDocError(err.message);
      setTimeout(() => setDocError(""), 4000);
    } finally {
      setUploading(false);
    }
  };

  // Download documento
  const handleDownloadDoc = (doc) => {
    if (doc.fileUrl && doc.fileUrl.startsWith("/api")) {
      const token = localStorage.getItem("token");
      // Crea link di download con token nel header
      const link = document.createElement("a");
      link.href = `${API_URL}${doc.fileUrl}`;
      link.download = doc.type || "documento";
      // Per i file dal server, il download avviene tramite API
      fetch(`${API_URL}${doc.fileUrl}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.blob())
        .then(blob => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = doc.type || "documento";
          a.click();
          URL.revokeObjectURL(url);
        })
        .catch(err => alert("❌ Errore download: " + err.message));
    } else {
      alert("⚠️ Link di download non disponibile");
    }
  };

  const handleRenameDoc = async (doc, newName) => {
    if (!newName || newName.trim() === (doc.type || doc.name || '')) {
      setRenamingDocId(null);
      return;
    }
    try {
      const token = localStorage.getItem("token");
      const csrfToken = await ensureCsrfToken();
      const response = await fetch(`${API_URL}/api/vehicle-docs/${doc.id}/rename`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(csrfToken && { "X-CSRF-Token": csrfToken }),
        },
        body: JSON.stringify({ newName: newName.trim() }),
      });
      if (!response.ok) throw new Error("Errore rinomina documento");
      const updated = await response.json();
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      setDocSuccess("Documento rinominato.");
      setTimeout(() => setDocSuccess(""), 3000);
    } catch (err) {
      setDocError(err.message);
      setTimeout(() => setDocError(""), 4000);
    } finally {
      setRenamingDocId(null);
      setRenameValue("");
    }
  };

  // Elimina documento
  const handleDeleteDoc = async (docId) => {
    if (!confirm("Vuoi eliminare questo documento?")) return;
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/vehicle-docs/${docId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Errore eliminazione");
      setDocuments(documents.filter((doc) => doc.id !== docId));
      setDocSuccess("Documento eliminato.");
      setTimeout(() => setDocSuccess(""), 3000);
    } catch (err) {
      console.error("Errore:", err);
      setDocError("Errore durante l'eliminazione.");
      setTimeout(() => setDocError(""), 4000);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-lg text-slate-600">⏳ Caricamento...</div>
        </div>
      </Layout>
    );
  }

  if (!vehicle) {
    return (
      <Layout>
        <div className="text-center py-12">
          <p className="text-slate-600 text-lg">Veicolo non trovato</p>
          <button onClick={() => navigate(-1)} className="btn-primary mt-4">← Indietro</button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="card p-6 border border-slate-200 mb-8">
          <button onClick={() => navigate(-1)} className="text-slate-600 hover:text-slate-900 mb-4 font-medium">← Indietro</button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">{vehicle.plate}</h1>
              <p className="text-slate-600 mt-2">{vehicle.brand ? `${vehicle.brand} ` : ""}{vehicle.model} • {vehicle.year}</p>
              <div className="mt-4 flex gap-3 flex-wrap">
                <span className={`px-3 py-1 rounded text-sm font-medium ${vehicle.status === 'available' ? 'bg-green-100 text-green-800' : vehicle.status === 'in_use' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'}`}>
                  {vehicle.status === 'available' ? '🟢 Disponibile' : vehicle.status === 'in_use' ? '🔵 In uso' : '🟡 Manutenzione'}
                </span>
                <span className="badge badge-info">📊 {vehicle.total_km?.toLocaleString() || 0} km</span>
                {vehicle.vehicleType && <span className="px-3 py-1 rounded text-sm bg-slate-100 text-slate-700">{vehicle.vehicleType}</span>}
                {vehicle.fuelType && <span className="px-3 py-1 rounded text-sm bg-slate-100 text-slate-700">⛽ {vehicle.fuelType}</span>}
              </div>
            </div>
            <div className="p-4 bg-white border-2 border-slate-200 rounded-lg">
              <QRCode value={`VEHICLE:${vehicle.plate}`} size={120} level="H" includeMargin={true} />
            </div>
          </div>
          <button onClick={() => setShowEdit(true)} className="btn-primary mt-4 inline-flex items-center gap-2">
            ✏️ Modifica veicolo
          </button>
        </div>

        {showEdit && (
          <VehicleFormModal
            vehicle={vehicle}
            onClose={() => setShowEdit(false)}
            onSaved={() => { setShowEdit(false); window.location.reload(); }}
          />
        )}

        <div className="card border border-slate-200 mb-8">
          <div className="flex border-b border-slate-200">
            {["info", "documents", "metrics", "maintenance"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 px-6 py-4 text-center font-medium transition ${
                  activeTab === tab
                    ? "text-slate-900 border-b-2 border-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "info" && "ℹ️ Info"}
                {tab === "documents" && "📄 Documenti"}
                {tab === "metrics" && "📊 Metriche"}
                {tab === "maintenance" && "🔧 Manutenzione"}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === "info" && (
              <div className="space-y-6">
                {/* Dati Base */}
                <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2">🚚 Dati Base</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Marca</label>
                    <p className="text-slate-900 mt-1">{vehicle.brand || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Modello</label>
                    <p className="text-slate-900 mt-1">{vehicle.model}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Anno</label>
                    <p className="text-slate-900 mt-1">{vehicle.year}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Tipo Veicolo</label>
                    <p className="text-slate-900 mt-1">{vehicle.vehicleType || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Colore</label>
                    <p className="text-slate-900 mt-1">{vehicle.color || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">N. Telaio (VIN)</label>
                    <p className="text-slate-900 mt-1 font-mono text-sm">{vehicle.vin || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Km Totali</label>
                    <p className="text-slate-900 mt-1">{vehicle.total_km?.toLocaleString()} km</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Stato</label>
                    <p className="text-slate-900 mt-1">
                      <span className={`px-2 py-1 rounded text-xs ${vehicle.status === 'available' ? 'bg-green-100 text-green-800' : vehicle.status === 'in_use' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'}`}>
                        {vehicle.status === 'available' ? '🟢 Disponibile' : vehicle.status === 'in_use' ? '🔵 In uso' : '🟡 Manutenzione'}
                      </span>
                    </p>
                  </div>
                  {vehicle.assigned_user && (
                    <div>
                      <label className="text-slate-600 text-sm font-medium">Assegnato a</label>
                      <p className="text-slate-900 mt-1">{vehicle.assigned_user.name} {vehicle.assigned_user.surname}</p>
                    </div>
                  )}
                </div>

                {/* Motore */}
                <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2 pt-4">⚙️ Motore & Capacità</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Carburante</label>
                    <p className="text-slate-900 mt-1">{vehicle.fuelType || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Cilindrata</label>
                    <p className="text-slate-900 mt-1">{vehicle.engineDisplacement ? `${vehicle.engineDisplacement} cc` : "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Cavalli</label>
                    <p className="text-slate-900 mt-1">{vehicle.horsePower ? `${vehicle.horsePower} CV` : "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Portata Max</label>
                    <p className="text-slate-900 mt-1">{vehicle.maxPayload ? `${vehicle.maxPayload} kg` : "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Volume Cargo</label>
                    <p className="text-slate-900 mt-1">{vehicle.cargoVolume ? `${vehicle.cargoVolume} m³` : "-"}</p>
                  </div>
                </div>

                {/* Assicurazione */}
                <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2 pt-4">🛡️ Assicurazione</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Compagnia</label>
                    <p className="text-slate-900 mt-1">{vehicle.insuranceCompany || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">N. Polizza</label>
                    <p className="text-slate-900 mt-1 font-mono text-sm">{vehicle.insurancePolicy || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Tipo</label>
                    <p className="text-slate-900 mt-1">{vehicle.insuranceType || "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Scadenza</label>
                    <p className={`mt-1 font-medium ${vehicle.insuranceExpiry && new Date(vehicle.insuranceExpiry) < new Date() ? 'text-red-600' : vehicle.insuranceExpiry && new Date(vehicle.insuranceExpiry) < new Date(Date.now() + 30*86400000) ? 'text-orange-600' : 'text-slate-900'}`}>
                      {vehicle.insuranceExpiry ? new Date(vehicle.insuranceExpiry).toLocaleDateString('it-IT') : "-"}
                    </p>
                  </div>
                </div>

                {/* Revisione & Bollo */}
                <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2 pt-4">🔧 Revisione & Bollo</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Ultima Revisione</label>
                    <p className="text-slate-900 mt-1">{vehicle.lastRevisionDate ? new Date(vehicle.lastRevisionDate).toLocaleDateString('it-IT') : "-"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Prossima Revisione</label>
                    <p className={`mt-1 font-medium ${vehicle.nextRevisionDate && new Date(vehicle.nextRevisionDate) < new Date() ? 'text-red-600' : vehicle.nextRevisionDate && new Date(vehicle.nextRevisionDate) < new Date(Date.now() + 30*86400000) ? 'text-orange-600' : 'text-slate-900'}`}>
                      {vehicle.nextRevisionDate ? new Date(vehicle.nextRevisionDate).toLocaleDateString('it-IT') : "-"}
                    </p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Bollo Pagato Fino A</label>
                    <p className={`mt-1 font-medium ${vehicle.taxPaidUntil && new Date(vehicle.taxPaidUntil) < new Date() ? 'text-red-600' : 'text-slate-900'}`}>
                      {vehicle.taxPaidUntil ? new Date(vehicle.taxPaidUntil).toLocaleDateString('it-IT') : "-"}
                    </p>
                  </div>
                </div>

                {/* Acquisto */}
                {(vehicle.purchaseDate || vehicle.purchasePrice) && (
                  <>
                    <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2 pt-4">💰 Acquisto</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <label className="text-slate-600 text-sm font-medium">Data Acquisto</label>
                        <p className="text-slate-900 mt-1">{vehicle.purchaseDate ? new Date(vehicle.purchaseDate).toLocaleDateString('it-IT') : "-"}</p>
                      </div>
                      <div>
                        <label className="text-slate-600 text-sm font-medium">Prezzo</label>
                        <p className="text-slate-900 mt-1">{vehicle.purchasePrice ? `€ ${Number(vehicle.purchasePrice).toLocaleString('it-IT', {minimumFractionDigits: 2})}` : "-"}</p>
                      </div>
                    </div>
                  </>
                )}

                {/* Note */}
                {vehicle.notes && (
                  <>
                    <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide border-b pb-2 pt-4">📝 Note</h4>
                    <p className="text-slate-700 whitespace-pre-wrap">{vehicle.notes}</p>
                  </>
                )}
              </div>
            )}

            {activeTab === "documents" && (
              <div className="space-y-6">
                {/* Upload Section */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <h3 className="font-medium text-slate-900 mb-3">📤 Carica Documento</h3>
                  <div className="flex gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleUploadDocument}
                      accept=".pdf,.doc,.docx,.jpg,.png"
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label="Seleziona file da caricare"
                      disabled={uploading}
                    />
                  </div>
                  {uploading && <p className="text-xs text-slate-600 mt-2">⏳ Caricamento in corso...</p>}
                </div>

                {docSuccess && <div className="bg-green-50 border border-green-300 text-green-700 rounded px-4 py-2 text-sm">✅ {docSuccess}</div>}
                {docError && <div className="bg-red-50 border border-red-300 text-red-700 rounded px-4 py-2 text-sm">⚠️ {docError}</div>}

                {/* Documents List */}
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Documenti caricati ({documents.length})</h3>
                  {documents.length === 0 ? (
                    <p className="text-slate-600 text-center py-6">Nessun documento caricato</p>
                  ) : (
                    <div className="space-y-3">
                      {documents.map((doc) => (
                        <div key={doc.id} className="p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className="text-2xl">📄</span>
                              <div className="flex-1 min-w-0">
                                {renamingDocId === doc.id ? (
                                  <div className="flex gap-2 items-center">
                                    <input
                                      autoFocus
                                      type="text"
                                      value={renameValue}
                                      onChange={(e) => setRenameValue(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleRenameDoc(doc, renameValue);
                                        if (e.key === 'Escape') { setRenamingDocId(null); setRenameValue(''); }
                                      }}
                                      className="border border-blue-400 rounded px-2 py-1 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-400"
                                    />
                                    <button onClick={() => handleRenameDoc(doc, renameValue)} className="text-green-600 hover:text-green-800 font-bold text-lg px-1">✔</button>
                                    <button onClick={() => { setRenamingDocId(null); setRenameValue(''); }} className="text-gray-400 hover:text-gray-600 font-bold text-lg px-1">✕</button>
                                  </div>
                                ) : (
                                  <>
                                    <p className="font-medium text-slate-900 truncate">{doc.type || doc.name || 'Documento'}</p>
                                    <p className="text-xs text-slate-500 mt-0.5 truncate">{doc.filename}</p>
                                    <p className="text-xs text-slate-400">Caricato il {new Date(doc.createdAt).toLocaleDateString('it-IT')}</p>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                onClick={() => handleDownloadDoc(doc)}
                                className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition"
                                title="Scarica"
                              >📥</button>
                              <button
                                onClick={() => { setRenamingDocId(doc.id); setRenameValue(doc.type || doc.name || ''); }}
                                className="px-3 py-1.5 text-sm bg-slate-200 text-slate-800 rounded hover:bg-slate-300 transition"
                                title="Rinomina"
                              >✏️</button>
                              <button
                                onClick={() => handleDeleteDoc(doc.id)}
                                className="px-3 py-1.5 text-sm text-red-600 border border-red-300 rounded hover:bg-red-50 transition"
                                title="Elimina"
                              >🗑️</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "metrics" && (
              <div className="space-y-8">
                {/* Grafico rifornimenti reali */}
                <div className="w-full">
                  <h3 className="text-lg font-bold text-slate-900 mb-4">📊 Rifornimenti recenti</h3>
                  <div className="w-full h-80">
                    {refuels.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={refuels.slice(-10).map(r => ({
                          day: new Date(r.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }),
                          litri: r.liters,
                          costo: r.cost,
                        }))}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="day" />
                          <YAxis yAxisId="left" label={{ value: "Litri", angle: -90, position: "insideLeft" }} />
                          <YAxis yAxisId="right" orientation="right" label={{ value: "€", angle: 90, position: "insideRight" }} />
                          <Tooltip />
                          <Legend />
                          <Line yAxisId="left" type="monotone" dataKey="litri" stroke="#f97316" strokeWidth={2} name="Litri" />
                          <Line yAxisId="right" type="monotone" dataKey="costo" stroke="#2563eb" strokeWidth={2} name="Costo (€)" />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-slate-400">Nessun rifornimento registrato</div>
                    )}
                  </div>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <p className="text-sm text-blue-600 font-medium">Km totali</p>
                    <p className="text-2xl font-bold text-blue-900 mt-2">{vehicle?.total_km?.toLocaleString() || 0}</p>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                    <p className="text-sm text-orange-600 font-medium">Rifornimenti</p>
                    <p className="text-2xl font-bold text-orange-900 mt-2">{refuels.length}</p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <p className="text-sm text-green-600 font-medium">Litri totali</p>
                    <p className="text-2xl font-bold text-green-900 mt-2">{Math.round(refuels.reduce((s, r) => s + r.liters, 0))} L</p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                    <p className="text-sm text-purple-600 font-medium">Costo totale</p>
                    <p className="text-2xl font-bold text-purple-900 mt-2">€{Math.round(refuels.reduce((s, r) => s + r.cost, 0))}</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "maintenance" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-slate-900">🔧 Storico manutenzioni</h3>
                  <span className="text-sm text-slate-500">{maintenanceList.length} interventi</span>
                </div>
                {maintenanceList.length > 0 ? (
                  <div className="space-y-3">
                    {maintenanceList.map((item) => (
                      <div key={item.id} className="p-4 border border-slate-200 rounded-lg">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-slate-900">{item.description}</p>
                            <p className="text-sm text-slate-600">{new Date(item.date).toLocaleDateString('it-IT')}</p>
                            <p className="text-xs text-slate-500 mt-1">🏭 {item.workshop}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-slate-900">€{item.cost}</p>
                            <span className="badge badge-success text-xs mt-1">✓ Completato</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-slate-400">
                    <p className="text-3xl mb-2">🔧</p>
                    <p>Nessuna manutenzione registrata</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
