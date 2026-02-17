import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

import { API_URL, fetchCSRFToken, getCSRFToken } from "../utils/api";

const mockWeeklyDeliveries = [
  { week: "Lun", consegne: 28, completate: 26 },
  { week: "Mar", consegne: 35, completate: 34 },
  { week: "Mer", consegne: 31, completate: 29 },
  { week: "Gio", consegne: 42, completate: 40 },
  { week: "Ven", consegne: 38, completate: 37 },
  { week: "Sab", consegne: 15, completate: 15 },
];

const mockStatusDeliveries = [
  { name: "Completate", value: 156, color: "#10b981" },
  { name: "In transito", value: 8, color: "#f59e0b" },
  { name: "Ritardate", value: 3, color: "#ef4444" },
];

const mockRouteHistory = [
  { id: 1, date: "28 Gen 2025", route: "RT-001", stops: 5, destination: "Milano - Varese", status: "completata", distance: "42 km" },
  { id: 2, date: "27 Gen 2025", route: "RT-045", stops: 8, destination: "Milano - Como", status: "completata", distance: "55 km" },
  { id: 3, date: "26 Gen 2025", route: "RT-032", stops: 6, destination: "Milano - Brescia", status: "completata", distance: "68 km" },
  { id: 4, date: "25 Gen 2025", route: "RT-089", stops: 7, destination: "Milano - Pavia", status: "completata", distance: "38 km" },
];

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [assignedVehicles, setAssignedVehicles] = useState([]);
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
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userId", id);
      formData.append("type", file.name.split(".").pop().toUpperCase());

      const response = await fetch(`${API_URL}/api/employee-docs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) throw new Error("Errore caricamento documento");

      const newDoc = await response.json();
      setDocuments([...documents, newDoc]);
      alert("✅ Documento caricato con successo");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Errore upload:", err);
      alert("❌ " + err.message);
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

  const handleRenameDoc = async (doc) => {
    const newName = prompt("Nuovo nome documento", doc.name || doc.type || "Documento");
    if (!newName) return;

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
        body: JSON.stringify({ newName }),
      });

      if (!response.ok) throw new Error("Errore rinomina documento");
      const updated = await response.json();
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      alert("✅ Documento rinominato");
    } catch (err) {
      console.error("Errore rinomina", err);
      alert("❌ " + err.message);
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
      alert("✅ Documento eliminato");
    } catch (err) {
      console.error("Errore:", err);
      alert("❌ Errore durante l'eliminazione");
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

                {/* Documenti list */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Documenti caricati ({documents.length})</h3>
                  {documents.length === 0 ? (
                    <p className="text-slate-600 text-center py-6">Nessun documento caricato</p>
                  ) : (
                    <div className="space-y-3">
                      {documents.map((doc) => (
                        <div key={doc.id} className="p-4 border border-slate-200 rounded-lg flex items-center justify-between hover:bg-slate-50 transition">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <span className="text-2xl">📄</span>
                              <div>
                                <p className="font-medium text-slate-900">{doc.type || doc.name}</p>
                                <p className="text-sm text-slate-600">{doc.description || doc.name}</p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-500 mt-2">
                              Caricato il {new Date(doc.uploadDate || doc.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2 ml-4">
                            <button
                              onClick={() => handleDownloadDoc(doc)}
                              className="px-3 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium"
                              title="Scarica documento"
                            >
                              📥
                            </button>
                            <button
                              onClick={() => handleRenameDoc(doc)}
                              className="px-3 py-2 text-sm bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300 transition font-medium"
                              title="Rinomina documento"
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="px-3 py-2 text-sm text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition font-medium"
                              title="Elimina documento"
                            >
                              🗑️
                            </button>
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
                          <p className="font-semibold text-slate-900">{vehicle.mileage}</p>
                        </div>
                        <div>
                          <span className="text-slate-600">Assegnato</span>
                          <p className="font-semibold text-slate-900">Dal 2023</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "history" && (
              <div className="space-y-8">
                {/* Grafici consegne */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">📊 Consegne settimanali</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={mockWeeklyDeliveries}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="week" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="consegne" fill="#4f6c3f" name="Totale" />
                      <Bar dataKey="completate" fill="#10b981" name="Completate" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Pie chart stati */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-4">📈 Stato consegne</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={mockStatusDeliveries} cx="50%" cy="50%" labelLine={false} label={({ name, value }) => `${name}: ${value}`} outerRadius={80} fill="#8884d8" dataKey="value">
                          {mockStatusDeliveries.map((entry) => (
                            <Cell key={`cell-${entry.name}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 mb-4">📉 Trend consegne</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <LineChart data={mockWeeklyDeliveries}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="week" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="consegne" stroke="#4f6c3f" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Timeline rotte */}
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">🗺️ Storico rotte recenti</h3>
                  <div className="space-y-3">
                    {mockRouteHistory.map((rotta, idx) => (
                      <div key={rotta.id} className="p-4 border border-slate-200 rounded-lg">
                        <div className="flex items-start gap-4">
                          <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                            {idx + 1}
                          </div>
                          <div className="flex-1">
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <p className="font-bold text-slate-900">{rotta.route} - {rotta.date}</p>
                                <p className="text-slate-600 text-sm">{rotta.destination}</p>
                              </div>
                              <span className="badge badge-success">✓ {rotta.status}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div className="text-slate-600">
                                <span>🛑 Fermate:</span> <span className="font-semibold">{rotta.stops}</span>
                              </div>
                              <div className="text-slate-600">
                                <span>📍 Distanza:</span> <span className="font-semibold">{rotta.distance}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
