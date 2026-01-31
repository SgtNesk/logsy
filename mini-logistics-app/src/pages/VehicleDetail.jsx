import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import QRCode from "qrcode.react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const API_URL = import.meta.env.VITE_API_URL || window.__ENV?.VITE_API_URL || "http://localhost:3000";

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

export default function VehicleDetail() {
  const { plate } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("info");
  const [documents, setDocuments] = useState([]);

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
        setDocuments([
          { id: 1, type: "Certificato Circolazione", filename: "circ_ab123cd.pdf", uploadDate: "2025-01-15" },
          { id: 2, type: "Assicurazione", filename: "assic_ab123cd.pdf", uploadDate: "2025-01-10" },
          { id: 3, type: "Revisione", filename: "revisione_ab123cd.pdf", uploadDate: "2024-12-01" },
        ]);
      } catch (err) {
        console.error("Errore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVehicle();
  }, [plate]);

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
                <button className="btn-primary">📤 Carica documento</button>
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div key={doc.id} className="p-4 border border-slate-200 rounded-lg flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <p className="font-medium text-slate-900">{doc.type}</p>
                        <p className="text-sm text-slate-600">{doc.filename}</p>
                        <p className="text-xs text-slate-500 mt-1">Caricato il {doc.uploadDate}</p>
                      </div>
                      <div className="flex gap-2">
                        <button className="px-3 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">📥 Scarica</button>
                        <button className="px-3 py-2 text-sm text-red-600 border border-red-300 rounded-lg hover:bg-red-50">🗑️</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "metrics" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Km percorsi</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={mockKmData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip />
                      <Line type="monotone" dataKey="km" stroke="#4f6c3f" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Consumo carburante</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={mockFuelData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="litri" fill="#ea580c" />
                    </BarChart>
                  </ResponsiveContainer>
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
