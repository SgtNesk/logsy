import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";

import { API_URL, fetchCSRFToken, getCSRFToken } from "../utils/api";

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [docSuccess, setDocSuccess] = useState("");
  const [docError, setDocError] = useState("");
  const [renamingDocId, setRenamingDocId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [assignedVehicles, setAssignedVehicles] = useState([]);
  const [routeHistory, setRouteHistory] = useState([]);
  const fileInputRef = useRef();

  const ensureCsrfToken = async () => {
    const token = getCSRFToken();
    if (token) return token;
    return await fetchCSRFToken();
  };

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/employees/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Errore caricamento dipendente");
        const data = await response.json();
        console.log("Employee data:", data);
        setEmployee(data);
        setAssignedVehicles(data.vehicles || []);
        
        // Carica documenti dal server
        try {
          const docsRes = await fetch(`${API_URL}/api/employee-docs/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (docsRes.ok) {
            const docsData = await docsRes.json();
            setDocuments(docsData);
          }
        } catch (err) {
          console.log("Documentazione non disponibile");
        }

        // Carica storico rotte del dipendente
        try {
          const routesRes = await fetch(`${API_URL}/api/routes?driverId=${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (routesRes.ok) {
            const routesJson = await routesRes.json();
            setRouteHistory(routesJson.data || []);
          }
        } catch (err) {
          console.log("Storico rotte non disponibile");
        }
      } catch (err) {
        console.error("Errore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [id]);

  const handleUploadDocument = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const token = localStorage.getItem("token");
      const csrf = await ensureCsrfToken();
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userId", id);
      formData.append("type", file.name.split(".").pop().toUpperCase());

      const response = await fetch(`${API_URL}/api/employee-docs`, {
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

  const handleDownloadDoc = (doc) => {
    const token = localStorage.getItem("token");
    const downloadUrl = doc.fileUrl?.startsWith("http")
      ? doc.fileUrl
      : `${API_URL}${doc.fileUrl || ""}`;

    fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = doc.name || doc.type || "documento";
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch(err => alert("❌ Errore download: " + err.message));
  };

  const handleRenameDoc = async (doc, newName) => {
    if (!newName || newName.trim() === (doc.name || doc.type)) {
      setRenamingDocId(null);
      return;
    }
    try {
      const token = localStorage.getItem("token");
      const csrfToken = await ensureCsrfToken();
      const response = await fetch(`${API_URL}/api/employee-docs/${doc.id}/rename`, {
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

  const handleDeleteDoc = async (docId) => {
    if (!confirm("Vuoi eliminare questo documento?")) return;
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/employee-docs/${docId}`, {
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

  if (!employee) {
    return (
      <Layout>
        <div className="text-center py-12">
          <p className="text-slate-600 text-lg">Dipendente non trovato</p>
          <button onClick={() => navigate(-1)} className="btn-primary mt-4">← Indietro</button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="card p-6 border border-slate-200 mb-8">
          <button onClick={() => navigate(-1)} className="text-slate-600 hover:text-slate-900 mb-4 font-medium">
            ← Indietro
          </button>
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-gradient-to-br from-slate-400 to-slate-600 rounded-full flex items-center justify-center text-white text-3xl font-bold">
              {employee.name?.[0]?.toUpperCase() || "E"}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {employee.name} {employee.surname || ""}
              </h1>
              <p className="text-slate-600 mt-2">{employee.role?.name || "Dipendente"}</p>
              <p className="text-slate-500 text-sm mt-1">{employee.email}</p>
            </div>
          </div>
        </div>

        <div className="card border border-slate-200 mb-8">
          <div className="flex border-b border-slate-200 overflow-x-auto">
            {["profile", "documents", "vehicles", "history"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-4 text-center font-medium transition whitespace-nowrap ${
                  activeTab === tab
                    ? "text-slate-900 border-b-2 border-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "profile" && "👤 Profilo"}
                {tab === "documents" && "📄 Documenti"}
                {tab === "vehicles" && "🚗 Veicoli"}
                {tab === "history" && "📍 Storico"}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === "profile" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Email</label>
                    <p className="text-slate-900 mt-2">{employee.email}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Telefono</label>
                    <p className="text-slate-900 mt-2">{employee.phone || "N/A"}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Ruolo</label>
                    <p className="text-slate-900 mt-2">
                      <span className="badge badge-info">{employee.role?.name || "Dipendente"}</span>
                    </p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Stato</label>
                    <p className="text-slate-900 mt-2">
                      <span className="badge badge-success">🟢 Attivo</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "documents" && (
              <div className="space-y-6">
                {/* Upload Section */}
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <h3 className="font-medium text-slate-900 mb-3">📤 Carica Documento</h3>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleUploadDocument}
                    accept=".pdf,.doc,.docx,.jpg,.png"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Seleziona file da caricare"
                    disabled={uploading}
                  />
                  {uploading && <p className="text-xs text-slate-600 mt-2">⏳ Caricamento in corso...</p>}
                </div>

                {docSuccess && <div className="bg-green-50 border border-green-300 text-green-700 rounded px-4 py-2 text-sm">✅ {docSuccess}</div>}
                {docError && <div className="bg-red-50 border border-red-300 text-red-700 rounded px-4 py-2 text-sm">⚠️ {docError}</div>}

                {/* Documenti list */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Documenti caricati ({documents.length})</h3>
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
                                    <p className="font-medium text-slate-900 truncate">{doc.name || doc.type}</p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      Caricato il {new Date(doc.uploadDate || doc.createdAt).toLocaleDateString('it-IT')}
                                    </p>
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
                                onClick={() => { setRenamingDocId(doc.id); setRenameValue(doc.name || doc.type || ''); }}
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

            {activeTab === "vehicles" && (
              <div className="space-y-4">
                {assignedVehicles.length === 0 ? (
                  <p className="text-slate-600">Nessun veicolo assegnato</p>
                ) : (
                  assignedVehicles.map((vehicle) => (
                    <div key={vehicle.id} className="p-4 border border-slate-200 rounded-lg hover:shadow-md transition">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-bold text-slate-900 text-lg">{vehicle.plate}</h4>
                          <p className="text-slate-600 text-sm">{vehicle.model}</p>
                        </div>
                        <span className="badge badge-success">🟢 {vehicle.status}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-slate-600">Chilometri</span>
                          <p className="font-semibold text-slate-900">{vehicle.total_km?.toLocaleString() || 0} km</p>
                        </div>
                        <div>
                          <span className="text-slate-600">Stato</span>
                          <p className="font-semibold text-slate-900">{vehicle.status || '—'}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "history" && (
              <div className="space-y-8">
                {/* KPI reali */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <p className="text-sm text-green-600 font-medium">Rotte completate</p>
                    <p className="text-2xl font-bold text-green-900 mt-2">
                      {routeHistory.filter(r => r.status === 'completed').length}
                    </p>
                  </div>
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <p className="text-sm text-blue-600 font-medium">Rotte totali</p>
                    <p className="text-2xl font-bold text-blue-900 mt-2">{routeHistory.length}</p>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                    <p className="text-sm text-orange-600 font-medium">Pacchi trasportati</p>
                    <p className="text-2xl font-bold text-orange-900 mt-2">
                      {routeHistory.reduce((sum, r) => sum + (r.waybills?.reduce((s, w) => s + (w.parcels?.length || 0), 0) || 0), 0)}
                    </p>
                  </div>
                </div>

                {/* Grafico rotte per stato */}
                {routeHistory.length > 0 && (
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-4">📊 Rotte recenti</h3>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={routeHistory.slice(-10).map(r => ({
                        name: `${r.origin}→${r.destination}`,
                        pacchi: r.waybills?.reduce((s, w) => s + (w.parcels?.length || 0), 0) || 0,
                      }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" fontSize={11} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="pacchi" fill="#4f6c3f" name="Pacchi" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Timeline rotte reali */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">🗺️ Storico rotte ({routeHistory.length})</h3>
                  {routeHistory.length > 0 ? (
                    <div className="space-y-3">
                      {routeHistory.map((rotta, idx) => {
                        const parcelsCount = rotta.waybills?.reduce((s, w) => s + (w.parcels?.length || 0), 0) || 0;
                        const isCompleted = rotta.status === 'completed';
                        return (
                          <div key={rotta.id} className="p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                            onClick={() => navigate(`/routes/${rotta.id}`)}
                          >
                            <div className="flex items-start gap-4">
                              <div className={`w-10 h-10 ${isCompleted ? 'bg-green-500' : 'bg-blue-500'} rounded-full flex items-center justify-center text-white font-bold flex-shrink-0`}>
                                {idx + 1}
                              </div>
                              <div className="flex-1">
                                <div className="flex justify-between items-start mb-2">
                                  <div>
                                    <p className="font-bold text-slate-900">
                                      RT-{String(rotta.id).padStart(3, '0')} — {new Date(rotta.departure_time).toLocaleDateString('it-IT')}
                                    </p>
                                    <p className="text-slate-600 text-sm">{rotta.origin} → {rotta.destination}</p>
                                  </div>
                                  <span className={`badge ${isCompleted ? 'badge-success' : 'badge-info'}`}>
                                    {isCompleted ? '✓ Completata' : rotta.status}
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                  <div className="text-slate-600">
                                    📦 Pacchi: <span className="font-semibold">{parcelsCount}</span>
                                  </div>
                                  <div className="text-slate-600">
                                    🚗 {rotta.vehicle?.plate || 'N/A'}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400">
                      <p className="text-3xl mb-2">🗺️</p>
                      <p>Nessuna rotta assegnata</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
