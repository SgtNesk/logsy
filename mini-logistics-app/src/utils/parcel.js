// src/utils/parcel.js

import { API_URL, getCSRFToken, fetchCSRFToken } from "./api";

// POST: Crea pacco
export async function createParcel(data) {
  const token = localStorage.getItem("token"); // ✅ Spostato qui
  try {
    let csrfToken = getCSRFToken();
    if (!csrfToken) csrfToken = await fetchCSRFToken();
    const res = await fetch(`${API_URL}/api/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error?.error || "Errore creazione pacco");
    }

    return await res.json();
  } catch (err) {
    console.error("❌ Errore createParcel:", err.message);
    throw err;
  }
}

// POST: Bulk crea pacchi
export async function bulkCreateParcels(items) {
  const token = localStorage.getItem("token");
  try {
    let csrfToken = getCSRFToken();
    if (!csrfToken) csrfToken = await fetchCSRFToken();
    const res = await fetch(`${API_URL}/api/parcels/bulk`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify(items),
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error?.error || "Errore creazione bulk pacchi");
    }

    return await res.json();
  } catch (err) {
    console.error("❌ Errore bulkCreateParcels:", err.message);
    throw err;
  }
}

// ✏️ Funzione per aggiornare un pacco
export async function updateParcel(id, updatedData) {
  const token = localStorage.getItem("token"); // ✅ Spostato qui
  try {
    let csrfToken = getCSRFToken();
    if (!csrfToken) csrfToken = await fetchCSRFToken();
    const res = await fetch(`${API_URL}/api/parcels/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify(updatedData),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error?.error || "Errore aggiornamento pacco");
    }

    return await res.json();
  } catch (err) {
    console.error("❌ Errore updateParcel:", err.message);
    throw err;
  }
}

// 🗑️ Nuova funzione: elimina pacco
export async function deleteParcel(id) {
  const token = localStorage.getItem("token"); // ✅ Spostato qui
  try {
    let csrfToken = getCSRFToken();
    if (!csrfToken) csrfToken = await fetchCSRFToken();
    const res = await fetch(`${API_URL}/api/parcels/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        "X-CSRF-Token": csrfToken,
      },
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error?.error || "Errore eliminazione pacco");
    }

    return await res.json();
  } catch (err) {
    console.error("❌ Errore deleteParcel:", err.message);
    throw err;
  }
}
