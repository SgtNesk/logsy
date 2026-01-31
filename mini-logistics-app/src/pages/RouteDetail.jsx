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
  delivered: { icon: "✓", color: "bg-green-500", label: "Consegnato" },
  in_progress: { icon: "→", color: "bg-blue-500", label: "In corso" },
  pending: { icon: "○", color: "bg-gray-400", label: "In attesa" },
  failed: { icon: "✕", color: "bg-red-500", label: "Fallito" },
};

export default function RouteDetail() {
  const navigate = useNavigate();
  const [expandedDelivery, setExpandedDelivery] = useState(null);

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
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

        <div className="card p-6 border border-slate-200 mb-8">
          <p className="text-sm font-medium text-slate-600 mb-4">Progresso consegne</p>
          <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-500 to-blue-500 h-full transition-all duration-500"
              style={{ width: "60%" }}
            ></div>
          </div>
          <p className="text-xs text-slate-600 mt-2">3 di 5 consegne completate (60%)</p>
        </div>

        <div className="card p-6 border border-slate-200">
          <h2 className="text-2xl font-bold text-slate-900 mb-8">Sequenza consegne</h2>

          <div className="relative">
            {mockRoute.deliveries.map((delivery, idx) => {
              const config = statusConfig[delivery.status];
              const isLast = idx === mockRoute.deliveries.length - 1;

              return (
                <div key={delivery.id} className="mb-8 relative">
                  {!isLast && (
                    <div className="absolute left-4 top-12 bottom-0 w-1 bg-slate-200"></div>
                  )}

                  <div className="flex items-start gap-6">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 relative z-10 ${config.color}`}
                    >
                      {config.icon}
                    </div>

                    <div
                      className="flex-1 card p-4 border border-slate-200 hover:shadow-md transition cursor-pointer"
                      onClick={() =>
                        setExpandedDelivery(
                          expandedDelivery === delivery.id ? null : delivery.id
                        )
                      }
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-bold text-slate-900">{delivery.order}</h4>
                          <p className="text-sm text-slate-600 mt-1">{delivery.address}</p>
                        </div>
                        <span className={`badge ${delivery.status === "delivered" ? "badge-success" : delivery.status === "in_progress" ? "badge-info" : "badge-warning"}`}>
                          {config.label}
                        </span>
                      </div>

                      {delivery.timestamp && (
                        <p className="text-xs text-slate-500 mt-2">⏰ {delivery.timestamp}</p>
                      )}

                      {expandedDelivery === delivery.id && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                          <div>
                            <p className="text-xs font-medium text-slate-600">DESTINATARIO</p>
                            <p className="text-sm text-slate-900 mt-1">{delivery.recipientName}</p>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-600">NOTE</p>
                            <p className="text-sm text-slate-900 mt-1">{delivery.notes}</p>
                          </div>
                          <button className="mt-3 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-sm text-slate-900 rounded-lg transition font-medium">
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
    </Layout>
  );
}
