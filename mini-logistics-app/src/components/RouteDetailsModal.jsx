import { useState } from "react";

export default function RouteDetailsModal({ route, drivers = [], onClose, onAssignDriver }) {
  const [selectedDriverId, setSelectedDriverId] = useState("");

  const handleAssign = () => {
    if (!selectedDriverId) return;
    onAssignDriver(route.id, selectedDriverId);
    setSelectedDriverId("");
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-[600px] shadow-xl">
        <h3 className="text-xl font-bold mb-4">🚚 Dettagli Rotta #{route.id}</h3>

        <div className="text-sm space-y-2">
          <p><strong>Origine:</strong> {route.origin}</p>
          <p><strong>Destinazione:</strong> {route.destination}</p>
          <p><strong>Partenza:</strong> {new Date(route.departure_time).toLocaleString()}</p>
          <p><strong>Arrivo previsto:</strong> {new Date(route.arrival_time).toLocaleString()}</p>
        </div>

        <h4 className="mt-4 font-semibold">📦 Pacchi Assegnati</h4>
        <ul className="list-disc ml-5 text-sm mt-2 max-h-40 overflow-y-auto">
          {route.waybills?.flatMap(wb => wb.parcels)?.map(p => (
            <li key={p.id} className="mb-1">
              <span className="font-mono">{p.code}</span> – {p.recipientName} ({p.status})
            </li>
          )) || <li>Nessun pacco trovato</li>}
        </ul>

        {!route.vehicle && (
          <div className="mt-6">
            <h4 className="font-semibold mb-2">🧑‍✈️ Assegna Driver</h4>
            <div className="flex items-center gap-2">
              <select
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
                className="border p-2 rounded w-full"
              >
                <option value="">-- Seleziona un driver --</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.surname} ({d.email})
                  </option>
                ))}
              </select>
              <button
                onClick={handleAssign}
                className="bg-green-600 text-white px-4 py-2 rounded"
                disabled={!selectedDriverId}
              >
                ✅ Assegna
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-end mt-6">
          <button onClick={onClose} className="px-4 py-2 bg-gray-300 rounded">
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}