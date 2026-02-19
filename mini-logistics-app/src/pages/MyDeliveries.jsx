import { useEffect, useState } from "react";
import Layout from "../components/Layout";

import { API_URL } from "../utils/api";

const statusColors = {
  // Route statuses (lowercase)
  planned: "bg-gray-200 text-gray-800",
  assigned: "bg-blue-200 text-blue-800",
  in_transit: "bg-purple-200 text-purple-800",
  completed: "bg-green-200 text-green-800",
  cancelled: "bg-red-200 text-red-800",
  // Parcel statuses (UPPERCASE)
  PENDING: "bg-gray-200 text-gray-800",
  ASSIGNED: "bg-blue-200 text-blue-800",
  PICKED_UP: "bg-yellow-200 text-yellow-800",
  IN_TRANSIT: "bg-purple-200 text-purple-800",
  DELIVERED: "bg-green-200 text-green-800",
  FAILED: "bg-red-200 text-red-800",
  RETURNED: "bg-orange-200 text-orange-800",
};

export default function MyDeliveries() {
  const [routes, setRoutes] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    setLoading(true);
    Promise.all([
      fetch(`${API_URL}/api/routes`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()),
      fetch(`${API_URL}/api/parcels/my-deliveries`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => res.json()),
    ])
      .then(([routesData, parcelsData]) => {
        // Filter routes assigned to this driver (driver relation exists when assigned)
        const routesList = routesData?.data || routesData || [];
        const userRoutes = routesList.filter((r) => r.driverId || r.driver);
        setRoutes(userRoutes);

        // Filter parcels assigned to this driver
        setParcels(parcelsData?.parcels || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout><p className="text-center">Caricamento...</p></Layout>;

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">📦 Le mie consegne</h1>
        <p className="text-sm text-gray-600">Rotte e pacchi assegnati a te</p>
      </div>

      {error && <div className="bg-red-100 p-4 rounded mb-4 text-red-800">{error}</div>}

      {/* Rotte assegnate */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Le mie rotte ({routes.length})</h2>
        {routes.length === 0 ? (
          <p className="text-gray-600">Nessuna rotta assegnata</p>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {routes.map((route) => (
              <div key={route.id} className="border rounded-lg p-4 bg-blue-50">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold">Rotta #{route.id}</h3>
                    <p className="text-sm text-gray-600">
                      Percorso: {route.origin} → {route.destination}
                    </p>
                    <p className="text-sm text-gray-600">
                      Data: {route.departure_time ? new Date(route.departure_time).toLocaleDateString() : "Non specificata"}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${statusColors[route.status] || "bg-gray-200"}`}>
                    {route.status || "PENDING"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pacchi assegnati */}
      <div>
        <h2 className="text-xl font-semibold mb-4">I miei pacchi ({parcels.length})</h2>
        {parcels.length === 0 ? (
          <p className="text-gray-600">Nessun pacco assegnato</p>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {parcels.map((parcel) => (
              <div key={parcel.id} className="border rounded-lg p-4 hover:bg-gray-50">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="font-bold">Pacco #{parcel.id}</h3>
                    <p className="text-sm text-gray-600">
                      Destinatario: <strong>{parcel.recipientName}</strong>
                    </p>
                    <p className="text-sm text-gray-600">
                      Indirizzo: {parcel.recipientAddress}
                    </p>
                    <p className="text-sm text-gray-600">
                      Peso: {parcel.weight} kg | Dimensioni: {parcel.dimensions}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold flex-shrink-0 ml-4 ${statusColors[parcel.status] || "bg-gray-200"}`}>
                    {parcel.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
