import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";

const mockRoute = {
  id: "ROUTE-001",
  driver: "Marco Rossi",
  vehicle: "AB123CD",
  date: "2025-01-28",
  status: "in_progress",
  totalDistance: "128 km",
  estimatedTime: "4h 32m",
  startTime: "08:00",
  currentTime: "11:45",
  deliveries: [
    {
      id: 1,
      order: "PKG-001",
      address: "Via Roma, 123, 20100 Milano MI",
      recipientName: "Antonio Bianchi",
      status: "delivered",
      timestamp: "2025-01-28 09:15",
      notes: "Consegnato in perfetto stato",
    },
    {
      id: 2,
      order: "PKG-002",
      address: "Corso Vittorio Emanuele II, 456, 20100 Milano MI",
      recipientName: "Maria Rossi",
      status: "delivered",
      timestamp: "2025-01-28 10:32",
      notes: "Ricevente assente, lasciato presso portiere",
    },
    {
      id: 3,
      order: "PKG-003",
      address: "Via Verdi, 789, 20052 Monza MB",
      recipientName: "Luigi Verdi",
      status: "in_progress",
      timestamp: "2025-01-28 11:45",
      notes: "In consegna",
    },
    {
      id: 4,
      order: "PKG-004",
      address: "Via Dante, 321, 20010 Cornaredo MI",
      recipientName: "Anna Ferrari",
      status: "pending",
      timestamp: null,
      notes: "Prevista ore 14:00",
    },
    {
      id: 5,
      order: "PKG-005",
      address: "Viale Brianza, 654, 20154 Milano MI",
      recipientName: "Fabio Gialli",
      status: "pending",
      timestamp: null,
      notes: "Prevista ore 14:45",
    },
  ],
};

const statusConfig = {
  delivered: { icon: "✓", color: "bg-green-500", label: "Consegnato", textColor: "text-green-700" },
  in_progress: { icon: "→", color: "bg-blue-500", label: "In corso", textColor: "text-blue-700" },
  pending: { icon: "○", color: "bg-gray-400", label: "In attesa", textColor: "text-gray-700" },
  failed: { icon: "✕", color: "bg-red-500", label: "Fallito", textColor: "text-red-700" },
};

export default function RouteDetail() {
  const navigate = useNavigate();
  const [expandedDelivery, setExpandedDelivery] = useState(null);

  const completed = mockRoute.deliveries.filter((d) => d.status === "delivered").length;
  const total = mockRoute.deliveries.length;
  const progress = (completed / total) * 100;

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        {/* Header */}
        <div className="card p-6 border border-slate-200 mb-8">
          <button onClick={() => navigate(-1)} className="text-slate-600 hover:text-slate-900 mb-4 font-medium">
            ← Indietro
          </button>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6 pb-6 border-b border-slate-200">
            <div>
              <p className="text-slate-600 text-sm font-medium">Rotta ID</p>
              <h1 className="text-3xl font-bold text-slate-900 mt-1">{mockRoute.id}</h1>
            </div>
            <div>
              <p className="text-slate-600 text-sm font-medium">Stato</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></span>
                <span className="text-lg font-semibold text-slate-900">In corso</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-slate-600 text-xs font-medium">DRIVER</p>
              <p className="text-slate-900 font-semibold mt-1">{mockRoute.driver}</p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">VEICOLO</p>
              <p className="text-slate-900 font-semibold mt-1">{mockRoute.vehicle}</p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">DATA</p>
              <p className="text-slate-900 font-semibold mt-1">{mockRoute.date}</p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">DISTANZA</p>
              <p className="text-slate-900 font-semibold mt-1">{mockRoute.totalDistance}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Progress Bar + Mappa */}
          <div className="lg:col-span-1 space-y-6">
            {/* Progress Section */}
            <div className="card p-6 border border-slate-200">
              <p className="text-sm font-semibold text-slate-900 mb-4">Progresso rotta</p>
              <div className="space-y-3">
                <div className="w-full bg-slate-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-green-500 to-blue-500 h-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-2xl font-bold text-slate-900">{completed}/{total}</p>
                <p className="text-xs text-slate-600">Consegne completate ({Math.round(progress)}%)</p>
              </div>

              {/* Stats */}
              <div className="mt-6 space-y-3">
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">Consegnati</span>
                  <span className="font-bold text-green-600">{completed}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">In corso</span>
                  <span className="font-bold text-blue-600">1</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">In attesa</span>
                  <span className="font-bold text-gray-600">2</span>
                </div>
              </div>
            </div>

            {/* Mappa Placeholder */}
            <div className="card p-6 border border-slate-200 overflow-hidden">
              <p className="text-sm font-semibold text-slate-900 mb-3">Percorso</p>
              <div className="w-full h-64 bg-gradient-to-br from-slate-100 to-slate-200 rounded-lg flex items-center justify-center border border-slate-300 relative">
                <div className="text-center">
                  <div className="text-3xl mb-2">🗺️</div>
                  <p className="text-xs text-slate-600">Mappa interattiva</p>
                  <p className="text-xs text-slate-500 mt-1">Integrabile con Leaflet/Mapbox</p>
                </div>
                {/* Marker example */}
                <div className="absolute top-8 left-8 w-6 h-6 bg-green-500 rounded-full border-2 border-white shadow-lg"></div>
                <div className="absolute top-20 left-16 w-6 h-6 bg-green-500 rounded-full border-2 border-white shadow-lg"></div>
                <div className="absolute top-32 left-24 w-6 h-6 bg-blue-500 rounded-full border-2 border-white shadow-lg animate-pulse"></div>
                <div className="absolute bottom-8 right-8 w-6 h-6 bg-gray-400 rounded-full border-2 border-white shadow-lg"></div>
              </div>
              <p className="text-xs text-slate-500 mt-2">🟢 Completate • 🔵 In corso • ⚫ In attesa</p>
            </div>
          </div>

          {/* Timeline Verticale */}
          <div className="lg:col-span-2">
            <div className="card p-6 border border-slate-200">
              <h2 className="text-lg font-bold text-slate-900 mb-6">📍 Sequenza consegne</h2>

              <div className="space-y-4">
                {mockRoute.deliveries.map((delivery, idx) => {
                  const config = statusConfig[delivery.status];

                  return (
                    <div
                      key={delivery.id}
                      className={`relative pb-6 ${idx !== mockRoute.deliveries.length - 1 ? "border-b border-slate-200" : ""}`}
                    >
                      {/* Timeline dot + line */}
                      <div className="flex gap-4">
                        {/* Numero fermata */}
                        <div
                          className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-sm ${config.color} shadow-md`}
                        >
                          {idx + 1}
                        </div>

                        {/* Content */}
                        <div
                          className="flex-1 cursor-pointer hover:bg-slate-50 p-3 rounded-lg transition"
                          onClick={() => setExpandedDelivery(expandedDelivery === delivery.id ? null : delivery.id)}
                        >
                          {/* Header */}
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1">
                              <h4 className="font-bold text-slate-900">{delivery.order}</h4>
                              <p className="text-sm text-slate-600 mt-1">{delivery.address}</p>
                            </div>
                            <span className={`badge ${delivery.status === "delivered" ? "badge-success" : delivery.status === "in_progress" ? "badge-info" : "badge-warning"}`}>
                              {config.label}
                            </span>
                          </div>

                          {/* Timestamp */}
                          {delivery.timestamp && (
                            <p className="text-xs text-slate-500 font-medium">⏰ {delivery.timestamp}</p>
                          )}

                          {/* Expanded Details */}
                          {expandedDelivery === delivery.id && (
                            <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 bg-slate-50 p-3 rounded-lg">
                              <div>
                                <p className="text-xs font-semibold text-slate-600 uppercase">Destinatario</p>
                                <p className="text-sm text-slate-900 mt-1">{delivery.recipientName}</p>
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-slate-600 uppercase">Note</p>
                                <p className="text-sm text-slate-900 mt-1">{delivery.notes}</p>
                              </div>
                              <button className="mt-3 px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-sm text-slate-900 rounded-lg transition font-medium">
                                📸 Vedi foto firma
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
