// src/utils/parcel.js

const API_URL = import.meta.env.VITE_API_URL;

// POST: Crea pacco
export async function createParcel(data) {
  const token = localStorage.getItem("token"); // ✅ Spostato qui
  try {
    const res = await fetch(`${API_URL}/api/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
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

// ✏️ Funzione per aggiornare un pacco
export async function updateParcel(id, updatedData) {
  const token = localStorage.getItem("token"); // ✅ Spostato qui
  try {
    const res = await fetch(`${API_URL}/api/parcels/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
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
    const res = await fetch(`${API_URL}/api/parcels/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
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
