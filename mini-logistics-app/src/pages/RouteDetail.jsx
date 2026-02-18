import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

const statusConfig = {
  DELIVERED: { icon: "✓", color: "bg-green-500", label: "Consegnato", textColor: "text-green-700", badge: "badge-success" },
  IN_TRANSIT: { icon: "→", color: "bg-blue-500", label: "In transito", textColor: "text-blue-700", badge: "badge-info" },
  ASSIGNED: { icon: "◎", color: "bg-indigo-500", label: "Assegnato", textColor: "text-indigo-700", badge: "badge-info" },
  PENDING: { icon: "○", color: "bg-gray-400", label: "In attesa", textColor: "text-gray-700", badge: "badge-warning" },
  PICKED_UP: { icon: "↑", color: "bg-yellow-500", label: "Ritirato", textColor: "text-yellow-700", badge: "badge-warning" },
  FAILED: { icon: "✕", color: "bg-red-500", label: "Fallito", textColor: "text-red-700", badge: "badge-error" },
  RETURNED: { icon: "↩", color: "bg-orange-500", label: "Reso", textColor: "text-orange-700", badge: "badge-warning" },
};

const routeStatusConfig = {
  planned: { label: "Pianificata", color: "text-gray-600", dot: "bg-gray-400" },
  assigned: { label: "Assegnata", color: "text-indigo-600", dot: "bg-indigo-500" },
  in_transit: { label: "In corso", color: "text-blue-600", dot: "bg-blue-500 animate-pulse" },
  completed: { label: "Completata", color: "text-green-600", dot: "bg-green-500" },
};

export default function RouteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedDelivery, setExpandedDelivery] = useState(null);
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeResult, setOptimizeResult] = useState(null);

  const handleOptimize = async () => {
    setOptimizing(true);
    setOptimizeResult(null);
    try {
      const token = localStorage.getItem('token');
      const csrfRes = await fetch(`${API_URL}/api/auth/csrf-token`, { credentials: 'include' });
      const { csrfToken } = await csrfRes.json();
      const res = await fetch(`${API_URL}/api/routes/${id}/optimize-order`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore server');
      setOptimizeResult(data);
      // Ricarica la rotta per aggiornare routeOrder
      const routeRes = await fetch(`${API_URL}/api/routes/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      const routeData = await routeRes.json();
      setRoute(routeData);
    } catch (err) {
      setOptimizeResult({ error: err.message });
    } finally {
      setOptimizing(false);
    }
  };

  useEffect(() => {
    const fetchRoute = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${API_URL}/api/routes/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) throw new Error("Rotta non trovata");
        const data = await response.json();
        setRoute(data);
      } catch (err) {
        console.error("Errore:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchRoute();
  }, [id]);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-slate-500 text-lg">Caricamento rotta...</div>
        </div>
      </Layout>
    );
  }

  if (error || !route) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <div className="text-red-500 text-lg">{error || "Rotta non trovata"}</div>
          <button onClick={() => navigate(-1)} className="btn-primary">← Indietro</button>
        </div>
      </Layout>
    );
  }

  // Estrai tutti i pacchi dai waybills
  const allParcels = route.waybills?.flatMap(w => w.parcels || []) || [];
  const completed = allParcels.filter((p) => p.status === "DELIVERED").length;
  const total = allParcels.length;
  const progress = total > 0 ? (completed / total) * 100 : 0;

  const inTransit = allParcels.filter(p => p.status === "IN_TRANSIT").length;
  const pending = allParcels.filter(p => ["PENDING", "ASSIGNED", "PICKED_UP"].includes(p.status)).length;
  const failed = allParcels.filter(p => p.status === "FAILED").length;

  const rs = routeStatusConfig[route.status] || routeStatusConfig.planned;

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
              <h1 className="text-3xl font-bold text-slate-900 mt-1">RT-{String(route.id).padStart(3, '0')}</h1>
            </div>
            <div>
              <p className="text-slate-600 text-sm font-medium">Stato</p>
              <div className="mt-2 flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${rs.dot}`}></span>
                <span className={`text-lg font-semibold ${rs.color}`}>{rs.label}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-slate-600 text-xs font-medium">DRIVER</p>
              <p className="text-slate-900 font-semibold mt-1">
                {route.driver ? `${route.driver.name} ${route.driver.surname}` : "Non assegnato"}
              </p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">VEICOLO</p>
              <p className="text-slate-900 font-semibold mt-1">
                {route.vehicle?.plate || "Non assegnato"}
              </p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">PARTENZA</p>
              <p className="text-slate-900 font-semibold mt-1">
                {new Date(route.departure_time).toLocaleDateString('it-IT')}
              </p>
            </div>
            <div>
              <p className="text-slate-600 text-xs font-medium">PERCORSO</p>
              <p className="text-slate-900 font-semibold mt-1">{route.origin} → {route.destination}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Progress + Stats */}
          <div className="lg:col-span-1 space-y-6">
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

              <div className="mt-6 space-y-3">
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">Consegnati</span>
                  <span className="font-bold text-green-600">{completed}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">In transito</span>
                  <span className="font-bold text-blue-600">{inTransit}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                  <span className="text-sm text-slate-600">In attesa</span>
                  <span className="font-bold text-gray-600">{pending}</span>
                </div>
                {failed > 0 && (
                  <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                    <span className="text-sm text-red-600">Falliti</span>
                    <span className="font-bold text-red-600">{failed}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Info waybills */}
            <div className="card p-6 border border-slate-200">
              <p className="text-sm font-semibold text-slate-900 mb-3">📋 Lettere di vettura</p>
              {route.waybills?.length > 0 ? (
                <div className="space-y-2">
                  {route.waybills.map(w => (
                    <div key={w.id} className="p-3 bg-slate-50 rounded-lg">
                      <p className="font-mono text-sm font-semibold text-slate-900">{w.code}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {w.parcels?.length || 0} pacchi • Creata da {w.user?.name || 'N/A'} {w.user?.surname || ''}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Nessun waybill associato</p>
              )}
            </div>
          </div>

          {/* Timeline pacchi */}
          <div className="lg:col-span-2">
            <div className="card p-6 border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-900">📍 Pacchi nella rotta ({total})</h2>
                {!['completed', 'cancelled'].includes(route.status) && allParcels.length >= 2 && (
                  <button
                    onClick={handleOptimize}
                    disabled={optimizing}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 disabled:opacity-60 transition-colors"
                    title="Riordina le consegne per percorso ottimale (nearest-neighbor)"
                  >
                    {optimizing ? (
                      <><span className="animate-spin inline-block">⟳</span> Ottimizzando…</>
                    ) : (
                      <>🔀 Ottimizza ordine</>
                    )}
                  </button>
                )}
              </div>
              {optimizeResult && (
                <div className={`mb-4 px-4 py-3 rounded-lg text-sm border ${
                  optimizeResult.error
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-green-50 border-green-200 text-green-800'
                }`}>
                  {optimizeResult.error
                    ? `❌ Errore: ${optimizeResult.error}`
                    : `✅ Ordine ottimizzato — ${optimizeResult.optimized} pacchi geocodificati${optimizeResult.skipped > 0 ? `, ${optimizeResult.skipped} senza coordinate (messi in fondo)` : ''}`
                  }
                </div>
              )}

              {allParcels.length > 0 ? (
                <div className="space-y-4">
                  {allParcels.map((parcel, idx) => {
                    const config = statusConfig[parcel.status] || statusConfig.PENDING;

                    return (
                      <div
                        key={parcel.id}
                        className={`relative pb-4 ${idx !== allParcels.length - 1 ? "border-b border-slate-200" : ""}`}
                      >
                        <div className="flex gap-4">
                          <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-white text-sm ${config.color} shadow-md`}>
                            {parcel.routeOrder || idx + 1}
                          </div>

                          <div
                            className="flex-1 cursor-pointer hover:bg-slate-50 p-3 rounded-lg transition"
                            onClick={() => setExpandedDelivery(expandedDelivery === parcel.id ? null : parcel.id)}
                          >
                            <div className="flex justify-between items-start mb-2">
                              <div className="flex-1">
                                <h4 className="font-bold text-slate-900">{parcel.code}</h4>
                                <p className="text-sm text-slate-600 mt-1">
                                  {parcel.recipientAddress}, {parcel.recipientZip} {parcel.recipientCity} {parcel.recipientProvince}
                                </p>
                              </div>
                              <span className={`badge ${config.badge}`}>
                                {config.label}
                              </span>
                            </div>

                            {parcel.deliveredAt && (
                              <p className="text-xs text-slate-500 font-medium">
                                ⏰ {new Date(parcel.deliveredAt).toLocaleString('it-IT')}
                              </p>
                            )}

                            {expandedDelivery === parcel.id && (
                              <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 bg-slate-50 p-3 rounded-lg">
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Destinatario</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.recipientName}</p>
                                    <p className="text-xs text-slate-500">{parcel.recipientPhone}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Mittente</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.senderName}</p>
                                    <p className="text-xs text-slate-500">{parcel.senderPhone}</p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Peso</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.weight} kg</p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Dimensioni</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.dimensions || 'N/A'}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Descrizione</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.description}</p>
                                  </div>
                                </div>
                                {parcel.trackingNotes && (
                                  <div>
                                    <p className="text-xs font-semibold text-slate-600 uppercase">Note</p>
                                    <p className="text-sm text-slate-900 mt-1">{parcel.trackingNotes}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-4xl mb-3">📭</p>
                  <p>Nessun pacco associato a questa rotta</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
