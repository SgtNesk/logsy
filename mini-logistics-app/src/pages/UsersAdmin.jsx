import { useEffect, useState } from "react";
import Layout from "../components/Layout";

const API_URL = import.meta.env.VITE_API_URL;

export default function UsersAdmin() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    surname: "",
    email: "",
    password: "",
    roleId: 1,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const token = localStorage.getItem("token");

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Errore durante il fetch utenti");
      setUsers(data);
    } catch (err) {
      console.error("Errore fetch utenti:", err);
      setError("Errore nel recupero degli utenti.");
    }
  };

  const createUser = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`${API_URL}/api/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione utente:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Utente creato con successo ✅");
      setForm({ name: "", surname: "", email: "", password: "", roleId: 2 });
      fetchUsers();
    } catch (err) {
      console.error("Errore di rete:", err);
      setError("Errore di rete");
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm("Confermi eliminazione utente?")) return;

    try {
      const res = await fetch(`${API_URL}/api/users/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Errore durante l'eliminazione");
      }

      fetchUsers();
    } catch (err) {
      console.error("Errore eliminazione:", err);
      setError("Errore durante l'eliminazione dell'utente.");
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">Gestione Utenti</h2>

      {error && <p className="text-red-600 mb-2">{error}</p>}
      {success && <p className="text-green-600 mb-2">{success}</p>}

      <form onSubmit={createUser} className="mb-6 grid grid-cols-5 gap-2 items-end">
        <input
          placeholder="Nome"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="border p-2 rounded"
          required
        />
        <input
          placeholder="Cognome"
          value={form.surname}
          onChange={(e) => setForm({ ...form, surname: e.target.value })}
          className="border p-2 rounded"
          required
        />
        <input
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="border p-2 rounded"
          required
        />
        <input
          placeholder="Password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="border p-2 rounded"
          required
        />
        <select
          value={form.roleId}
          onChange={(e) => setForm({ ...form, roleId: parseInt(e.target.value) })}
          className="border p-2 rounded"
        >
          <option value={1}>Admin</option>
          <option value={2}>Driver</option>
          <option value={3}>Operator</option>
        </select>
        <button type="submit" className="col-span-5 bg-blue-600 text-white py-2 mt-2 rounded hover:bg-blue-700">
          Crea Utente
        </button>
      </form>

      <table className="w-full border">
        <thead>
          <tr className="bg-gray-100">
            <th className="p-2 border">ID</th>
            <th className="p-2 border">Nome</th>
            <th className="p-2 border">Email</th>
            <th className="p-2 border">Ruolo</th>
            <th className="p-2 border">Azioni</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td className="p-2 border">{u.id}</td>
              <td className="p-2 border">{u.name} {u.surname}</td>
              <td className="p-2 border">{u.email}</td>
              <td className="p-2 border">{u.roleId}</td>
              <td className="p-2 border text-center">
                <button
                  onClick={() => deleteUser(u.id)}
                  className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600"
                >
                  Elimina
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Layout>
  );
}
