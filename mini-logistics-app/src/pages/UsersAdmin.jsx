import { useEffect, useState } from "react";
import Layout from "../components/Layout";

import { API_URL } from "../utils/api";

export default function UsersAdmin() {
  const [users, setUsers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [activeTab, setActiveTab] = useState("users"); // users, vehicles, employees
  
  const [userForm, setUserForm] = useState({
    name: "",
    surname: "",
    email: "",
    password: "",
    roleId: 2,
  });
  
  const [vehicleForm, setVehicleForm] = useState({
    plate: "",
    model: "",
    year: new Date().getFullYear(),
    status: "available",
  });
  
  const [employeeForm, setEmployeeForm] = useState({
    name: "",
    surname: "",
    email: "",
    password: "",
    phone: "",
    roleId: 2, // Driver by default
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

  const fetchVehicles = async () => {
    try {
      const res = await fetch(`${API_URL}/api/vehicles`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Errore durante il fetch veicoli");
      setVehicles(data);
    } catch (err) {
      console.error("Errore fetch veicoli:", err);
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
        body: JSON.stringify(userForm),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione utente:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Utente creato con successo ✅");
      setUserForm({ name: "", surname: "", email: "", password: "", roleId: 2 });
      fetchUsers();
    } catch (err) {
      console.error("Errore di rete:", err);
      setError("Errore di rete");
    }
  };

  const createVehicle = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`${API_URL}/api/vehicles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(vehicleForm),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione veicolo:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Veicolo creato con successo ✅");
      setVehicleForm({ plate: "", model: "", year: new Date().getFullYear(), status: "available" });
      fetchVehicles();
    } catch (err) {
      console.error("Errore di rete:", err);
      setError("Errore di rete");
    }
  };

  const createEmployee = async (e) => {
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
        body: JSON.stringify(employeeForm),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione dipendente:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Dipendente creato con successo ✅");
      setEmployeeForm({ name: "", surname: "", email: "", password: "", phone: "", roleId: 2 });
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

      setSuccess("Utente eliminato ✅");
      fetchUsers();
    } catch (err) {
      console.error("Errore eliminazione:", err);
      setError("Errore durante l'eliminazione dell'utente.");
    }
  };

  const deleteVehicle = async (id) => {
    if (!window.confirm("Confermi eliminazione veicolo?")) return;

    try {
      const res = await fetch(`${API_URL}/api/vehicles/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Errore durante l'eliminazione");
      }

      setSuccess("Veicolo eliminato ✅");
      fetchVehicles();
    } catch (err) {
      console.error("Errore eliminazione:", err);
      setError("Errore durante l'eliminazione del veicolo.");
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchVehicles();
  }, []);

  return (
    <Layout>
      <div className="mb-6">
        <h2 className="text-3xl font-bold mb-2">🛠️ Pannello Amministrazione</h2>
        <p className="text-gray-600">Gestisci utenti, dipendenti e veicoli</p>
      </div>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}</div>}
      {success && <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">{success}</div>}

      {/* Tabs */}
      <div className="flex border-b border-gray-300 mb-6">
        <button
          onClick={() => setActiveTab("users")}
          className={`px-6 py-3 font-medium ${
            activeTab === "users"
              ? "text-blue-600 border-b-2 border-blue-600"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          👥 Utenti
        </button>
        <button
          onClick={() => setActiveTab("employees")}
          className={`px-6 py-3 font-medium ${
            activeTab === "employees"
              ? "text-blue-600 border-b-2 border-blue-600"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          🧑‍💼 Dipendenti
        </button>
        <button
          onClick={() => setActiveTab("vehicles")}
          className={`px-6 py-3 font-medium ${
            activeTab === "vehicles"
              ? "text-blue-600 border-b-2 border-blue-600"
              : "text-gray-600 hover:text-gray-900"
          }`}
        >
          🚚 Veicoli
        </button>
      </div>

      {/* Users Tab */}
      {activeTab === "users" && (
        <div>
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">➕ Crea Nuovo Utente</h3>
            <form onSubmit={createUser} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <input
                placeholder="Nome"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Cognome"
                value={userForm.surname}
                onChange={(e) => setUserForm({ ...userForm, surname: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Email"
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Password"
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <select
                value={userForm.roleId}
                onChange={(e) => setUserForm({ ...userForm, roleId: parseInt(e.target.value) })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
              >
                <option value={1}>Admin</option>
                <option value={2}>Driver</option>
                <option value={3}>Operator</option>
              </select>
              <button type="submit" className="bg-blue-600 text-white py-3 rounded hover:bg-blue-700 font-medium">
                ✅ Crea Utente
              </button>
            </form>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">Nome</th>
                  <th className="p-3 text-left">Email</th>
                  <th className="p-3 text-left">Ruolo</th>
                  <th className="p-3 text-center">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b hover:bg-gray-50">
                    <td className="p-3">{u.id}</td>
                    <td className="p-3">{u.name} {u.surname}</td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        u.roleId === 1 ? 'bg-purple-100 text-purple-800' :
                        u.roleId === 2 ? 'bg-blue-100 text-blue-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {u.roleId === 1 ? "Admin" : u.roleId === 2 ? "Driver" : "Operator"}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => deleteUser(u.id)}
                        className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-sm"
                      >
                        🗑️ Elimina
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Employees Tab */}
      {activeTab === "employees" && (
        <div>
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">➕ Aggiungi Nuovo Dipendente</h3>
            <form onSubmit={createEmployee} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <input
                placeholder="Nome"
                value={employeeForm.name}
                onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Cognome"
                value={employeeForm.surname}
                onChange={(e) => setEmployeeForm({ ...employeeForm, surname: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Email"
                type="email"
                value={employeeForm.email}
                onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Telefono"
                value={employeeForm.phone}
                onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
              />
              <input
                placeholder="Password"
                type="password"
                value={employeeForm.password}
                onChange={(e) => setEmployeeForm({ ...employeeForm, password: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <select
                value={employeeForm.roleId}
                onChange={(e) => setEmployeeForm({ ...employeeForm, roleId: parseInt(e.target.value) })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
              >
                <option value={2}>Driver</option>
                <option value={3}>Operator</option>
              </select>
              <button type="submit" className="bg-green-600 text-white py-3 rounded hover:bg-green-700 font-medium col-span-full lg:col-span-1">
                ✅ Aggiungi Dipendente
              </button>
            </form>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">Nome</th>
                  <th className="p-3 text-left">Email</th>
                  <th className="p-3 text-left">Telefono</th>
                  <th className="p-3 text-left">Ruolo</th>
                  <th className="p-3 text-center">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {users.filter(u => u.roleId === 2 || u.roleId === 3).map((u) => (
                  <tr key={u.id} className="border-b hover:bg-gray-50">
                    <td className="p-3">{u.id}</td>
                    <td className="p-3">{u.name} {u.surname}</td>
                    <td className="p-3">{u.email}</td>
                    <td className="p-3">{u.phone || "-"}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        u.roleId === 2 ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {u.roleId === 2 ? "Driver" : "Operator"}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => deleteUser(u.id)}
                        className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-sm"
                      >
                        🗑️ Elimina
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vehicles Tab */}
      {activeTab === "vehicles" && (
        <div>
          <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-bold mb-4">➕ Aggiungi Nuovo Veicolo</h3>
            <form onSubmit={createVehicle} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <input
                placeholder="Targa (es: AB123CD)"
                value={vehicleForm.plate}
                onChange={(e) => setVehicleForm({ ...vehicleForm, plate: e.target.value.toUpperCase() })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                placeholder="Modello (es: Fiat Ducato)"
                value={vehicleForm.model}
                onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                required
              />
              <input
                type="number"
                placeholder="Anno"
                value={vehicleForm.year}
                onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
                min="1900"
                max={new Date().getFullYear() + 1}
                required
              />
              <select
                value={vehicleForm.status}
                onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value })}
                className="border border-gray-300 p-3 rounded focus:ring-2 focus:ring-blue-500"
              >
                <option value="available">Disponibile</option>
                <option value="in_use">In uso</option>
                <option value="maintenance">In manutenzione</option>
              </select>
              <button type="submit" className="bg-orange-600 text-white py-3 rounded hover:bg-orange-700 font-medium col-span-full lg:col-span-1">
                ✅ Aggiungi Veicolo
              </button>
            </form>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">Targa</th>
                  <th className="p-3 text-left">Modello</th>
                  <th className="p-3 text-left">Anno</th>
                  <th className="p-3 text-left">Stato</th>
                  <th className="p-3 text-center">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((v) => (
                  <tr key={v.id} className="border-b hover:bg-gray-50">
                    <td className="p-3">{v.id}</td>
                    <td className="p-3 font-mono font-bold">{v.plate}</td>
                    <td className="p-3">{v.model}</td>
                    <td className="p-3">{v.year}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        v.status === 'available' ? 'bg-green-100 text-green-800' :
                        v.status === 'in_use' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {v.status === 'available' ? '🟢 Disponibile' :
                         v.status === 'in_use' ? '🔵 In uso' :
                         '🟡 Manutenzione'}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => deleteVehicle(v.id)}
                        className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-sm"
                      >
                        🗑️ Elimina
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
