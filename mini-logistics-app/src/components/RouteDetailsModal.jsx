import { useState } from "react";

export default function RouteDetailsModal({ route, drivers = [], onClose, onAssignDriver }) {
  const [selectedDriverId, setSelectedDriverId] = useState("");

  const handleAssign = () => {
    if (!selectedDriverId) return;
    onAssignDriver(route.id, selectedDriverId);
    setSelectedDriverId("");
  };

  const parcels = route.waybills?.flatMap(wb => wb.parcels) || [];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 sm:p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-auto overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center shrink-0">
          <h3 className="text-lg font-bold text-slate-900">🚚 Rotta #{route.id}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-2xl leading-none">×</button>
        </div>

        {/* Body — scrollable */}
        <div className="px-6 py-5 space-y-5 overflow-y-auto">
          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Origine', route.origin],
              ['Destinazione', route.destination],
              ['Partenza', route.departure_time ? new Date(route.departure_time).toLocaleString() : '-'],
              ['Arrivo previsto', route.arrival_time ? new Date(route.arrival_time).toLocaleString() : '-'],
            ].map(([label, value]) => (
              <div key={label} className="bg-slate-50 rounded-lg px-3 py-2">
                <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">{label}</p>
                <p className="text-sm font-semibold text-slate-800 mt-0.5">{value || '-'}</p>
              </div>
            ))}
          </div>

          {/* Driver / Vehicle */}
          {(route.driver || route.vehicle) && (
            <div className="flex gap-3">
              {route.driver && (
                <div className="flex-1 bg-blue-50 rounded-lg px-3 py-2">
                  <p className="text-[11px] font-medium text-blue-400 uppercase tracking-wide">Driver</p>
                  <p className="text-sm font-semibold text-blue-800 mt-0.5">{route.driver.name} {route.driver.surname}</p>
                </div>
              )}
              {route.vehicle && (
                <div className="flex-1 bg-indigo-50 rounded-lg px-3 py-2">
                  <p className="text-[11px] font-medium text-indigo-400 uppercase tracking-wide">Veicolo</p>
                  <p className="text-sm font-semibold text-indigo-800 font-mono mt-0.5">{route.vehicle.plate}</p>
                </div>
              )}
            </div>
          )}

          {/* Parcels */}
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-2">📦 Pacchi assegnati <span className="text-slate-400 font-normal">({parcels.length})</span></h4>
            {parcels.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Nessun pacco associato</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {parcels.map(p => (
                  <div key={p.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs text-slate-500">{p.code}</span>
                      <span className="truncate text-slate-800">{p.recipientName}</span>
                    </div>
                    <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${
                      p.status === 'DELIVERED' ? 'bg-green-100 text-green-700' :
                      p.status === 'IN_TRANSIT' ? 'bg-blue-100 text-blue-700' :
                      p.status === 'FAILED' ? 'bg-red-100 text-red-700' :
                      'bg-slate-200 text-slate-600'
                    }`}>{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assign driver inline */}
          {!route.vehicle && drivers.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 space-y-2">
              <h4 className="text-sm font-semibold text-amber-800">🧑‍✈️ Assegna Driver</h4>
              <div className="flex items-center gap-2">
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                >
                  <option value="">-- Seleziona driver --</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {d.surname} ({d.email})
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAssign}
                  className="shrink-0 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-green-600 hover:bg-green-700 disabled:opacity-40 transition"
                  disabled={!selectedDriverId}
                >
                  Assegna
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end shrink-0">
          <button onClick={onClose} className="px-5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200 transition">
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}