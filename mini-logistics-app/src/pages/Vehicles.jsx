import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";

const API_URL = import.meta.env.VITE_API_URL;

export default function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const fetchVehicles = async () => {
    try {
      const res = await fetch(`${API_URL}/api/vehicles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Errore caricamento veicoli");
      }

      setVehicles(data);
    } catch (err) {
      console.error("Errore fetch veicoli:", err);
      setError("Errore nel recupero dei veicoli.");
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">Veicoli Attivi</h2>
      {error && <p className="text-red-600">{error}</p>}
      <div className="grid grid-cols-4 gap-4">
        {vehicles.map((v) => (
          <Link to={`/vehicles/${v.plate}`} key={v.plate} className="text-center">
            <img
              src={`/assets/image-2.png`} // oppure v.image se disponibile da DB
              alt={v.model}
              className="rounded-xl w-400 h-400 object-cover"
            />
            <div className="mt-2 font-semibold">{v.model} – {v.plate}</div>
          </Link>
        ))}
      </div>
    </Layout>
  );
}
