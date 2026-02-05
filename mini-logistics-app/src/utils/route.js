import { API_URL, getAuthHeaders } from "./api";

// 📥 Ottieni tutte le rotte
export async function fetchRoutes() {
  const res = await fetch(`${API_URL}/api/routes`, {
    headers: getAuthHeaders()
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore recupero rotte");
  }

  return await res.json();
}

// 🗑️ Elimina una rotta
export async function deleteRoute(id) {
  const res = await fetch(`${API_URL}/api/routes/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders()
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore eliminazione rotta");
  }

  return await res.json();
}

// 🚚 Assegna rotta a driver
export async function assignRouteToDriver(routeId, driverId) {
  const res = await fetch(`${API_URL}/api/routes/${routeId}/assign`, {
    method: "PUT", // ✅ Corretto da POST a PUT
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ driverId }) // ✅ Corretto da userId a driverId
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore assegnazione driver");
  }

  return await res.json();
}

// ✅ Completa una rotta
export async function completeRoute(routeId) {
  const res = await fetch(`${API_URL}/api/routes/${routeId}/complete`, {
    method: "PUT",
    headers: {
      ...getAuthHeaders()
    }
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore completamento rotta");
  }

  return await res.json();
}
