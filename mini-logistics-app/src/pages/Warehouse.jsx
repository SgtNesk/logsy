import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import ParcelModal from "../components/ParcelModal";
import { deleteParcel } from "../utils/parcel";
import { createParcel, updateParcel } from "../utils/parcel";

const API_URL = import.meta.env.VITE_API_URL;

export default function Warehouse() {
  const [parcels, setParcels] = useState([]);
  const [selectedParcels, setSelectedParcels] = useState([]);
  const [assignedDriver, setAssignedDriver] = useState("");
  const [creatingParcel, setCreatingParcel] = useState(false);
  const [editingParcel, setEditingParcel] = useState(null);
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
    const conferma = window.confirm("Sei sicuro di voler eliminare questo pacco?");
    if (!conferma) return;

    try {
      await deleteParcel(id);
      await fetchParcels();
    } catch (err) {
      console.error("Errore durante l'eliminazione:", err.message);
      setError("Errore durante l'eliminazione del pacco.");
    }
  };

  useEffect(() => {
    fetchParcels();
  }, []);

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">📦 Magazzino – Gestione Pacchi</h2>

      {error && <p className="text-red-600">{error}</p>}

      <table className="w-full border text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2">✔</th>
            <th>ID Pacco</th>
            <th>Destinatario</th>
            <th>Indirizzo</th>
            <th>Telefono</th>
            <th>Stato</th>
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
              <td className="p-2 text-right">
                <button
                  onClick={() => setEditingParcel(p)}
                  className="text-blue-600 text-sm underline"
                >
                  Modifica
                </button>
                <button
                  onClick={() => handleDeleteParcel(p.id)}
                  className="text-red-600 text-sm ml-3 underline"
                >
                  Elimina
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex items-center gap-4">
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
          disabled={!assignedDriver || selectedParcels.length === 0}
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
    </Layout>
  );
}
