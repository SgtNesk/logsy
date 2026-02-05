import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

export default function AdminUtenti() {
  const [activeTab, setActiveTab] = useState("info");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  // Form states
  const [vehicleForm, setVehicleForm] = useState({
    plate: "",
    model: "",
    status: "ACTIVE",
  });

  const [employeeForm, setEmployeeForm] = useState({
    name: "",
    email: "",
    role: "DRIVER",
    phone: "",
  });

  const [helpDeskForm, setHelpDeskForm] = useState({
    description: "",
  });

  // Carica elenco utenti
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch(`${API_URL}/api/users`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch((err) => console.error(err));
  }, []);

  // Handler form Aggiungi Veicolo
  const handleVehicleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/vehicles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(vehicleForm),
      });

      if (response.ok) {
        const data = await response.json();
        setMessage({ type: "success", text: `Veicolo aggiunto: ${vehicleForm.plate}` });
        setVehicleForm({ plate: "", model: "", status: "ACTIVE" });
      } else {
        setMessage({ type: "error", text: "Errore nell'aggiunta del veicolo" });
      }
    } catch (err) {
      setMessage({ type: "error", text: `Errore: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  // Handler form Aggiungi Dipendente
  const handleEmployeeSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(employeeForm),
      });

      if (response.ok) {
        const data = await response.json();
        setMessage({ type: "success", text: `Dipendente aggiunto: ${employeeForm.name}` });
        setEmployeeForm({ name: "", email: "", role: "DRIVER", phone: "" });
      } else {
        setMessage({ type: "error", text: "Errore nell'aggiunta del dipendente" });
      }
    } catch (err) {
      setMessage({ type: "error", text: `Errore: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  // Handler form Help Desk
  const handleHelpDeskSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/help-tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...helpDeskForm,
          status: "OPEN",
          createdAt: new Date(),
        }),
      });

      if (response.ok) {
        setMessage({ type: "success", text: "Ticket di supporto inviato con successo" });
        setHelpDeskForm({ description: "" });
      } else {
        setMessage({ type: "error", text: "Errore nell'invio del ticket" });
      }
    } catch (err) {
      setMessage({ type: "error", text: `Errore: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">👨‍💼 Admin Utenti</h1>
        <p className="text-gray-600">Gestione veicoli, dipendenti e supporto tecnico</p>
      </div>

      {/* Message Alert */}
      {message && (
        <div
          className={`mb-6 p-4 rounded-lg ${
            message.type === "success"
              ? "bg-green-100 text-green-800 border border-green-300"
              : "bg-red-100 text-red-800 border border-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-gray-300">
        {[
          { id: "info", label: "ℹ️ Info Utenti" },
          { id: "vehicle", label: "🚗 Aggiungi Veicolo" },
          { id: "employee", label: "👤 Aggiungi Dipendente" },
          { id: "helpdesk", label: "🛠️ Help Desk" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 font-semibold transition ${
              activeTab === tab.id
                ? "border-b-4 border-blue-600 text-blue-600"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow-md p-6">
        {/* Tab: Info Utenti */}
        {activeTab === "info" && (
          <div>
            <h2 className="text-2xl font-bold mb-4">Elenco Utenti</h2>
            {users.length === 0 ? (
              <p className="text-gray-600">Nessun utente trovato</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-2 text-left">Nome</th>
                      <th className="px-4 py-2 text-left">Email</th>
                      <th className="px-4 py-2 text-left">Ruolo</th>
                      <th className="px-4 py-2 text-left">Telefono</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-2">{user.name || "N/A"}</td>
                        <td className="px-4 py-2">{user.email}</td>
                        <td className="px-4 py-2">
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                            {user.role?.name || "User"}
                          </span>
                        </td>
                        <td className="px-4 py-2">{user.phone || "N/A"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab: Aggiungi Veicolo */}
        {activeTab === "vehicle" && (
          <div>
            <h2 className="text-2xl font-bold mb-4">🚗 Aggiungi Nuovo Veicolo</h2>
            <form onSubmit={handleVehicleSubmit} className="max-w-md space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Targa *
                </label>
                <input
                  type="text"
                  placeholder="es. AB123CD"
                  value={vehicleForm.plate}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, plate: e.target.value })
                  }
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Modello *
                </label>
                <input
                  type="text"
                  placeholder="es. Fiat Ducato"
                  value={vehicleForm.model}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, model: e.target.value })
                  }
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stato *
                </label>
                <select
                  value={vehicleForm.status}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, status: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="ACTIVE">Attivo</option>
                  <option value="MAINTENANCE">Manutenzione</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
              >
                {loading ? "Salvataggio..." : "💾 Salva Veicolo"}
              </button>
            </form>
          </div>
        )}

        {/* Tab: Aggiungi Dipendente */}
        {activeTab === "employee" && (
          <div>
            <h2 className="text-2xl font-bold mb-4">👤 Aggiungi Nuovo Dipendente</h2>
            <form onSubmit={handleEmployeeSubmit} className="max-w-md space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  placeholder="es. Mario Rossi"
                  value={employeeForm.name}
                  onChange={(e) =>
                    setEmployeeForm({ ...employeeForm, name: e.target.value })
                  }
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  placeholder="mario@example.com"
                  value={employeeForm.email}
                  onChange={(e) =>
                    setEmployeeForm({ ...employeeForm, email: e.target.value })
                  }
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ruolo *
                </label>
                <select
                  value={employeeForm.role}
                  onChange={(e) =>
                    setEmployeeForm({ ...employeeForm, role: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="DRIVER">Autista</option>
                  <option value="OPERATOR">Operatore</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Telefono
                </label>
                <input
                  type="tel"
                  placeholder="es. +39 123 456 7890"
                  value={employeeForm.phone}
                  onChange={(e) =>
                    setEmployeeForm({ ...employeeForm, phone: e.target.value })
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-50"
              >
                {loading ? "Salvataggio..." : "💾 Salva Dipendente"}
              </button>
            </form>
          </div>
        )}

        {/* Tab: Help Desk */}
        {activeTab === "helpdesk" && (
          <div>
            <h2 className="text-2xl font-bold mb-4">🛠️ Help Desk - Invia Richiesta</h2>
            <form onSubmit={handleHelpDeskSubmit} className="max-w-md">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descrizione del Problema *
                </label>
                <textarea
                  placeholder="Descrivi il problema che stai riscontrando..."
                  value={helpDeskForm.description}
                  onChange={(e) =>
                    setHelpDeskForm({ description: e.target.value })
                  }
                  required
                  rows={6}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-purple-600 text-white py-2 rounded-lg hover:bg-purple-700 transition disabled:opacity-50"
              >
                {loading ? "Invio..." : "✉️ Invia Richiesta"}
              </button>
            </form>
          </div>
        )}
      </div>
    </Layout>
  );
}
