import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL || window.__ENV?.VITE_API_URL || "http://localhost:3000";

const mockWeeklyDeliveries = [
  { week: "W1", consegne: 28 },
  { week: "W2", consegne: 35 },
  { week: "W3", consegne: 31 },
  { week: "W4", consegne: 42 },
];

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("profile");
  const [documents, setDocuments] = useState([]);
  const [assignedVehicles, setAssignedVehicles] = useState([]);

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/users/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Errore caricamento dipendente");
        const data = await response.json();
        setEmployee(data);
        setDocuments([
          { id: 1, type: "Patente", filename: "patente_marco.pdf", uploadDate: "2025-01-15" },
          { id: 2, type: "Certificato", filename: "cqc_marco.pdf", uploadDate: "2025-01-10" },
        ]);
        setAssignedVehicles([
          { id: 1, plate: "AB123CD", model: "Mercedes Sprinter", status: "attivo" },
        ]);
      } catch (err) {
        console.error("Errore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
  }, [id]);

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
      <div className="max-w-4xl mx-auto">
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
          <div className="flex border-b border-slate-200">
            {["profile", "documents", "vehicles", "history"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 px-6 py-4 text-center font-medium transition ${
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

            {activeTab === "vehicles" && (
              <div className="space-y-4">
                {assignedVehicles.length === 0 ? (
                  <p className="text-slate-600">Nessun veicolo assegnato</p>
                ) : (
                  assignedVehicles.map((vehicle) => (
                    <div key={vehicle.id} className="p-4 border border-slate-200 rounded-lg hover:shadow-md transition cursor-pointer">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-slate-900">{vehicle.plate}</h4>
                          <p className="text-slate-600 text-sm">{vehicle.model}</p>
                        </div>
                        <span className="badge badge-success">🟢 {vehicle.status}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "history" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Consegne settimanali</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={mockWeeklyDeliveries}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="week" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="consegne" fill="#4f6c3f" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Ultime rotte (timeline)</h3>
                  <div className="space-y-4">
                    {[
                      { date: "28 Gen 2025", stop: 1, destination: "Via Roma, 123 - Milano", status: "completata" },
                      { date: "28 Gen 2025", stop: 2, destination: "Corso Vittorio, 456 - Milano", status: "completata" },
                      { date: "27 Gen 2025", stop: 1, destination: "Via Verdi, 789 - Monza", status: "completata" },
                    ].map((rotta, idx) => (
                      <div key={idx} className="p-4 border border-slate-200 rounded-lg">
                        <div className="flex items-start gap-4">
                          <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white text-sm font-bold">✓</div>
                          <div className="flex-1">
                            <p className="font-medium text-slate-900">{rotta.date} - Fermata {rotta.stop}</p>
                            <p className="text-slate-600 text-sm mt-1">{rotta.destination}</p>
                          </div>
                          <span className="badge badge-success">✓ {rotta.status}</span>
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
