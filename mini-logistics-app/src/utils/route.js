import { API_URL, getAuthHeaders } from "./api";

// 📥 Ottieni tutte le rotte (con filtri opzionali)
export async function fetchRoutes(params = {}) {
  const qs = new URLSearchParams();
  if (params.status) qs.append('status', params.status);
  if (params.search) qs.append('search', params.search);
  if (params.sortBy) qs.append('sortBy', params.sortBy);
  if (params.sortOrder) qs.append('sortOrder', params.sortOrder);
  if (params.page) qs.append('page', params.page);
  if (params.limit) qs.append('limit', params.limit);

  const res = await fetch(`${API_URL}/api/routes?${qs}`, {
    headers: getAuthHeaders()
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error?.error || "Errore recupero rotte");
  }

  const json = await res.json();
  return json;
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
