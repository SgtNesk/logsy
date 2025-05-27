import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import ParcelModal from "../components/ParcelModal";
import ParcelDetailsModal from "../components/ParcelDetailsModal";
import CSVImportModal from "../components/CSVImportModal";
import { deleteParcel, createParcel, updateParcel } from "../utils/parcel";

const API_URL = import.meta.env.VITE_API_URL;

export default function Warehouse() {
  const [parcels, setParcels] = useState([]);
  const [selectedParcels, setSelectedParcels] = useState([]);
  const [assignedDriver, setAssignedDriver] = useState("");
  const [creatingParcel, setCreatingParcel] = useState(false);
  const [editingParcel, setEditingParcel] = useState(null);
  const [viewingParcel, setViewingParcel] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const fetchParcels = async () => {
    try {
      const res = await fetch(`${API_URL}/api/parcels`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Errore caricamento pacchi");
      setParcels(data);
    } catch (err) {
      console.error("Errore fetch pacchi:", err);
      setError("Errore nel recupero pacchi.");
    }
  };

  const toggleSelect = (id) => {
    setSelectedParcels((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleDeleteParcel = async (id) => {
    if (!window.confirm("Sei sicuro di voler eliminare questo pacco?")) return;
    try {
      await deleteParcel(id);
      await fetchParcels();
    } catch (err) {
      console.error("Errore durante l'eliminazione:", err.message);
      setError("Errore durante l'eliminazione del pacco.");
    }
  };

  const handleCreateRoute = async () => {
    try {
      const response = await fetch(`${API_URL}/api/routes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          parcelIds: selectedParcels,
          origin: "Centro Logistico Milano",
          destination: "Destinazioni multiple",
          departure_time: new Date(),
          arrival_time: new Date(Date.now() + 2 * 60 * 60 * 1000),
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Errore creazione rotta");

      alert("✅ Rotta creata con successo!");
      setSelectedParcels([]);
      fetchParcels();
    } catch (err) {
      console.error("❌ Errore creazione rotta:", err.message);
      setError("Errore durante la creazione della rotta.");
    }
  };

  const handleCSVImport = async () => {
    await fetchParcels();
    setImportModalOpen(false);
  };

  useEffect(() => {
    fetchParcels();
  }, []);

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">📦 Magazzino – Gestione Pacchi</h2>

      {error && <p className="text-red-600">{error}</p>}
      <div className="max-h-[800px] overflow-y-auto border rounded">
      <table className="w-full text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">✔</th>
            <th>ID Pacco</th>
            <th>Destinatario</th>
            <th>Indirizzo</th>
            <th>Telefono</th>
            <th>Stato</th>
            <th>📍</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {parcels.map((p) => (
            <tr key={p.id} className="border-b hover:bg-gray-50">
              <td className="text-center p-2">
                <input
                  type="checkbox"
                  checked={selectedParcels.includes(p.id)}
                  onChange={() => toggleSelect(p.id)}
                />
              </td>
              <td className="p-2 font-mono">{p.code}</td>
              <td className="p-2">{p.recipientName}</td>
              <td className="p-2">{p.recipientAddress}</td>
              <td className="p-2">{p.recipientPhone}</td>
              <td className="p-2">
                <span
                  className={`px-3 py-1 rounded text-white text-xs font-bold ${
                    p.status === "Ground"
                      ? "bg-red-600"
                      : p.status === "Route"
                      ? "bg-orange-400"
                      : "bg-green-500"
                  }`}
                >
                  {p.status}
                </span>
              </td>
              <td className="text-center p-2">
                {p.assignedToRoute ? (
                  <span title="Assegnato a rotta" className="text-green-500 text-xl">🟢</span>
                ) : (
                  <span title="Non assegnato" className="text-gray-300 text-xl">⚪</span>
                )}
              </td>
              <td className="p-2 text-right">
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setViewingParcel(p)}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                    title="Visualizza i dettagli del pacco"
                  >
                    📄
                  </button>
                  <button
                    onClick={() => setEditingParcel(p)}
                    className="text-yellow-600 hover:text-yellow-800 text-sm underline"
                    title="Modifica questo pacco"
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => handleDeleteParcel(p.id)}
                    className="text-red-600 hover:text-red-800 text-sm underline"
                    title="Elimina questo pacco"
                  >
                    🗑️
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="sticky bottom-0 bg-white py-4 mt-6 flex items-center gap-4 border-t z-10">
        <select
          className="border p-2 rounded"
          value={assignedDriver}
          onChange={(e) => setAssignedDriver(e.target.value)}
        >
          <option value="">-- Assegna a driver --</option>
          {["Mario", "Luisa", "Paolo"].map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <button
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          disabled={selectedParcels.length === 0}
          onClick={handleCreateRoute}
        >
          ➕ Crea rotta
        </button>

        <button
          className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50"
          disabled={!assignedDriver || selectedParcels.length === 0}
        >
          📤 Assegna a {assignedDriver || "(driver)"}
        </button>

        <button
          onClick={() => setCreatingParcel(true)}
          className="bg-purple-600 text-white px-4 py-2 rounded"
        >
          ➕ Nuovo Pacco
        </button>

        <button
          onClick={() => setImportModalOpen(true)}
          className="bg-gray-600 text-white px-4 py-2 rounded"
        >
          📥 Importa da CSV
        </button>
      </div>

      {(creatingParcel || editingParcel) && (
        <ParcelModal
          mode={creatingParcel ? "create" : "edit"}
          parcel={editingParcel}
          onClose={() => {
            setCreatingParcel(false);
            setEditingParcel(null);
          }}
          onSubmit={async (data) => {
            try {
              if (creatingParcel) {
                await createParcel(data);
              } else {
                await updateParcel(data.id, data);
              }
              await fetchParcels();
            } catch (err) {
              console.error("Errore salvataggio pacco:", err);
              setError("Errore durante il salvataggio.");
            }
          }}
        />
      )}

      {viewingParcel && (
        <ParcelDetailsModal
          parcel={viewingParcel}
          onClose={() => setViewingParcel(null)}
        />
      )}

      {importModalOpen && (
        <CSVImportModal
          onClose={() => setImportModalOpen(false)}
          onImport={handleCSVImport} 
        />
      )}

    </Layout>
  );
}
