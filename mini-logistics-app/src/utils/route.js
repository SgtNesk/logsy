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

  const json = await res.json();
  // API returns paginated { data, total, page, limit }
  return Array.isArray(json) ? json : (json.data ?? []);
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
    method: "PATCH",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ driverId })
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore assegnazione driver");
  }

  return await res.json();
}

// ✏️ Modifica una rotta
export async function updateRoute(routeId, data) {
  const res = await fetch(`${API_URL}/api/routes/${routeId}`, {
    method: "PATCH",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore modifica rotta");
  }

  return await res.json();
}

// ✅ Completa una rotta
export async function completeRoute(routeId) {
  const res = await fetch(`${API_URL}/api/routes/${routeId}`, {
    method: "PATCH",
    headers: {
      ...getAuthHeaders(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ status: "completed" })
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore completamento rotta");
  }

  return await res.json();
}
