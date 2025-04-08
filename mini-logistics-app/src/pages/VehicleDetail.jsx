import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import Layout from "../components/Layout";

const API_URL = import.meta.env.VITE_API_URL;

export default function VehicleDetail() {
  const { plate } = useParams(); // ✅ id sostituito da plate
  const [vehicle, setVehicle] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [newDoc, setNewDoc] = useState({
    type: "",
    description: "",
    file: null,
  });
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const fetchVehicle = async () => {
    try {
      const res = await fetch(`${API_URL}/api/vehicles/by-plate/${plate}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore veicolo");
      setVehicle(data);
    } catch (err) {
      console.error("Errore fetch veicolo:", err);
      setError("Errore nel recupero del veicolo.");
    }
  };

  const fetchDocs = async () => {
    try {
      const res = await fetch(`${API_URL}/api/vehicle-docs/${vehicle?.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setDocuments(data);
    } catch (err) {
      console.error("Errore fetch documenti:", err);
    }
  };

  const addDoc = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("type", newDoc.type);
    formData.append("description", newDoc.description);
    formData.append("file", newDoc.file);

    try {
      await fetch(`${API_URL}/api/vehicle-docs/${vehicle.id}/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      setNewDoc({ type: "", description: "", file: null });
      fetchDocs();
    } catch (err) {
      console.error("Errore upload documento:", err);
    }
  };

  const deleteDoc = async (docId) => {
    if (!confirm("Eliminare il documento?")) return;
    try {
      await fetch(`${API_URL}/api/vehicle-docs/${docId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchDocs();
    } catch (err) {
      console.error("Errore eliminazione:", err);
    }
  };

  useEffect(() => {
    fetchVehicle();
  }, [plate]); // ✅ usiamo plate, non id

  useEffect(() => {
    if (vehicle?.id) {
      fetchDocs();
    }
  }, [vehicle]);

  if (error) return <Layout><p>{error}</p></Layout>;
  if (!vehicle) return <Layout><p>Caricamento...</p></Layout>;

  const chartData = [
    { name: "Rifornimenti €", value: vehicle.refuels.reduce((a, r) => a + r.cost, 0) },
    { name: "Rifornimenti L", value: vehicle.refuels.reduce((a, r) => a + r.liters, 0) },
    { name: "Km percorsi", value: vehicle.total_km },
    { name: "Costi manutenzione", value: vehicle.maintenances.reduce((a, m) => a + m.cost, 0) },
    { name: "Multe", value: vehicle.fines.length }
  ];

  return (
    <Layout>
      <Link to="/vehicles" className="text-sm bg-beige px-4 py-2 rounded">← Indietro</Link>

      <div className="grid grid-cols-2 gap-6 mt-4">
        <img src={`/assets/image-2.png`} alt="Van" className="rounded-xl" />

        <div>
          <ul className="space-y-2 text-sm">
            <li><strong>Modello</strong>: {vehicle.model}</li>
            <li><strong>Targa</strong>: {vehicle.plate}</li>
            <li><strong>Anno</strong>: {vehicle.year}</li>
            <li><strong>KM totali</strong>: {vehicle.total_km} km</li>
            <li><strong>Stato</strong>: {vehicle.status}</li>
            <li><strong>Assegnato a</strong>: {vehicle.assigned_user ? `${vehicle.assigned_user.name} ${vehicle.assigned_user.surname}` : "—"}</li>
          </ul>
        </div>
      </div>

      <div className="mt-10">
        <h2 className="font-semibold text-lg mb-2">Statistiche</h2>
        <BarChart width={600} height={300} data={chartData} layout="vertical">
          <XAxis type="number" />
          <YAxis dataKey="name" type="category" />
          <Tooltip />
          <Bar dataKey="value" />
        </BarChart>
      </div>

      <div className="mt-10">
        <h3 className="text-lg font-semibold">Documenti Veicolo</h3>

        <form onSubmit={addDoc} className="grid grid-cols-4 gap-2 my-2">
          <input
            placeholder="Tipo (es. Libretto)"
            value={newDoc.type}
            onChange={(e) => setNewDoc({ ...newDoc, type: e.target.value })}
            className="border p-2 rounded"
            required
          />
          <input
            placeholder="Descrizione"
            value={newDoc.description}
            onChange={(e) => setNewDoc({ ...newDoc, description: e.target.value })}
            className="border p-2 rounded"
          />
          <input
            type="file"
            onChange={(e) => setNewDoc({ ...newDoc, file: e.target.files[0] })}
            className="border p-2 rounded"
            required
          />
          <button type="submit" className="bg-blue-600 text-white rounded hover:bg-blue-700">
            Aggiungi
          </button>
        </form>

        <ul className="mt-4 space-y-2">
          {documents.map((doc) => (
            <li key={doc.id} className="border p-3 rounded flex justify-between items-center">
              <div>
                <strong>{doc.type}</strong> – {doc.description} <br />
                <a href={`${API_URL}${doc.fileUrl}`} target="_blank" className="text-blue-500 underline">Visualizza</a>
              </div>
              <button
                onClick={() => deleteDoc(doc.id)}
                className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600"
              >
                Elimina
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
