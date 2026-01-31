import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import QRCode from "qrcode.react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

import { API_URL } from "../utils/api";

const mockKmData = [
  { day: "Lun", km: 145 },
  { day: "Mar", km: 128 },
  { day: "Mer", km: 156 },
  { day: "Gio", km: 189 },
  { day: "Ven", km: 172 },
];

const mockFuelData = [
  { day: "Lun", litri: 48 },
  { day: "Mar", litri: 42 },
  { day: "Mer", litri: 52 },
  { day: "Gio", litri: 63 },
  { day: "Ven", litri: 57 },
];

// Combined data per grafico con due linee
const mockCombinedData = [
  { day: "Lun", km: 145, benzina: 48 },
  { day: "Mar", km: 128, benzina: 42 },
  { day: "Mer", km: 156, benzina: 52 },
  { day: "Gio", km: 189, benzina: 63 },
  { day: "Ven", km: 172, benzina: 57 },
];

export default function VehicleDetail() {
  const { plate } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("info");
  const [documents, setDocuments] = useState([]);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef();

  useEffect(() => {
    const fetchVehicle = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/vehicles/${plate}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Errore caricamento veicolo");
        const data = await response.json();
        setVehicle(data);
        
        // Usa i documenti dal server o fallback a mock data
        setDocuments(data.documents || [
          { id: 1, type: "Certificato Circolazione", filename: "circ_ab123cd.pdf", uploadDate: "2025-01-15", url: "#" },
          { id: 2, type: "Assicurazione", filename: "assic_ab123cd.pdf", uploadDate: "2025-01-10", url: "#" },
          { id: 3, type: "Revisione", filename: "revisione_ab123cd.pdf", uploadDate: "2024-12-01", url: "#" },
        ]);
      } catch (err) {
        console.error("Errore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [plate]);

  // Upload documento
  const handleUploadDocument = async () => {
    if (!uploadFile) {
      alert("Seleziona un file prima di caricare");
      return;
    }

    try {
      setUploading(true);
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("vehicleId", vehicle.id);
      formData.append("type", uploadFile.name.split(".").pop().toUpperCase());

      const response = await fetch(`${API_URL}/api/vehicle-docs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!response.ok) throw new Error("Errore caricamento documento");

      const newDoc = await response.json();
      // Genera URL blob per download diretto
      const docWithUrl = {
        ...newDoc,
        url: URL.createObjectURL(uploadFile),
        uploadDate: new Date().toISOString().split("T")[0],
      };
      setDocuments([...documents, docWithUrl]);
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      alert("✅ Documento caricato con successo");
    } catch (err) {
      console.error("Errore upload:", err);
      alert("❌ Errore durante il caricamento del documento");
    } finally {
      setUploading(false);
    }
  };

  // Download documento
  const handleDownloadDoc = (doc) => {
    if (doc.url && doc.url.startsWith("blob:")) {
      const link = document.createElement("a");
      link.href = doc.url;
      link.download = doc.filename || "documento.pdf";
      link.click();
    } else if (doc.url && doc.url !== "#") {
      // Se c'è un URL reale dal server
      const link = document.createElement("a");
      link.href = doc.url;
      link.download = doc.filename || "documento.pdf";
      link.click();
    } else {
      alert("⚠️ Link di download non disponibile");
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
      <div className="max-w-4xl mx-auto">
        <div className="card p-6 border border-slate-200 mb-8">
          <button onClick={() => navigate(-1)} className="text-slate-600 hover:text-slate-900 mb-4 font-medium">← Indietro</button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">{vehicle.plate}</h1>
              <p className="text-slate-600 mt-2">{vehicle.model} • {vehicle.year}</p>
              <div className="mt-4 flex gap-3">
                <span className="badge badge-success">🟢 {vehicle.status}</span>
                <span className="badge badge-info">📊 {vehicle.total_km.toLocaleString()} km</span>
              </div>
            </div>
            <div className="p-4 bg-white border-2 border-slate-200 rounded-lg">
              <QRCode value={`VEHICLE:${vehicle.plate}`} size={120} level="H" includeMargin={true} />
            </div>
          </div>
        </div>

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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Modello</label>
                    <p className="text-slate-900 mt-2">{vehicle.model}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Anno</label>
                    <p className="text-slate-900 mt-2">{vehicle.year}</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Km Totali</label>
                    <p className="text-slate-900 mt-2">{vehicle.total_km.toLocaleString()} km</p>
                  </div>
                  <div>
                    <label className="text-slate-600 text-sm font-medium">Stato</label>
                    <p className="text-slate-900 mt-2">
                      <span className="badge badge-success">🟢 {vehicle.status}</span>
                    </p>
                  </div>
                  {vehicle.assigned_user && (
                    <div>
                      <label className="text-slate-600 text-sm font-medium">Assegnato a</label>
                      <p className="text-slate-900 mt-2">{vehicle.assigned_user.name}</p>
                    </div>
                  )}
                </div>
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
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                      accept=".pdf,.doc,.docx,.jpg,.png"
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label="Seleziona file da caricare"
                    />
                    <button
                      onClick={handleUploadDocument}
                      disabled={!uploadFile || uploading}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50 whitespace-nowrap"
                    >
                      {uploading ? "⏳..." : "📤 Upload"}
                    </button>
                  </div>
                  {uploadFile && <p className="text-xs text-slate-600 mt-2">✓ {uploadFile.name} ({(uploadFile.size / 1024).toFixed(1)} KB)</p>}
                </div>

                {/* Documents List */}
                <div>
                  <h3 className="font-semibold text-slate-900 mb-3">Documenti caricati ({documents.length})</h3>
                  {documents.length === 0 ? (
                    <p className="text-slate-600 text-center py-6">Nessun documento caricato</p>
                  ) : (
                    <div className="space-y-3">
                      {documents.map((doc) => (
                        <div key={doc.id} className="p-4 border border-slate-200 rounded-lg flex items-center justify-between hover:bg-slate-50 transition">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="text-2xl">📄</span>
                              <div>
                                <p className="font-medium text-slate-900">{doc.type || "Documento"}</p>
                                <p className="text-sm text-slate-600">{doc.filename}</p>
                              </div>
                            </div>
                            <p className="text-xs text-slate-500">Caricato il {doc.uploadDate}</p>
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

            {activeTab === "metrics" && (
              <div className="space-y-8">
                {/* Grafico Km e Benzina */}
                <div className="w-full">
                  <h3 className="text-lg font-bold text-slate-900 mb-4">📊 Km e Consumo (Settimana)</h3>
                  <div className="w-full h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={mockCombinedData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis yAxisId="left" label={{ value: "Km", angle: -90, position: "insideLeft" }} />
                        <YAxis yAxisId="right" orientation="right" label={{ value: "Benzina (L)", angle: 90, position: "insideRight" }} />
                        <Tooltip />
                        <Legend />
                        <Line yAxisId="left" type="monotone" dataKey="km" stroke="#2563eb" strokeWidth={2} name="Km percorsi" />
                        <Line yAxisId="right" type="monotone" dataKey="benzina" stroke="#f97316" strokeWidth={2} name="Benzina (L)" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <p className="text-sm text-blue-600 font-medium">Km totali</p>
                    <p className="text-2xl font-bold text-blue-900 mt-2">{vehicle?.total_km?.toLocaleString() || 0}</p>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                    <p className="text-sm text-orange-600 font-medium">Media km/giorno</p>
                    <p className="text-2xl font-bold text-orange-900 mt-2">158</p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <p className="text-sm text-green-600 font-medium">Efficienza</p>
                    <p className="text-2xl font-bold text-green-900 mt-2">3.1 km/L</p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                    <p className="text-sm text-purple-600 font-medium">Stato</p>
                    <p className="text-2xl font-bold text-purple-900 mt-2">🟢 Attivo</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "maintenance" && (
              <div className="space-y-6">
                <button className="btn-primary">➕ Aggiungi intervento</button>
                <div className="space-y-3">
                  {[
                    { date: "2025-01-15", type: "Cambio olio", cost: "€45", status: "Completato" },
                    { date: "2024-12-01", type: "Revisione", cost: "€120", status: "Completato" },
                    { date: "2024-10-20", type: "Cambio gomme", cost: "€280", status: "Completato" },
                  ].map((item, idx) => (
                    <div key={idx} className="p-4 border border-slate-200 rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-slate-900">{item.type}</p>
                          <p className="text-sm text-slate-600">{item.date}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-slate-900">{item.cost}</p>
                          <span className="badge badge-success text-xs mt-1">✓ {item.status}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
