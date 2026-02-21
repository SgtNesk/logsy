import { useEffect, useState } from "react";
import Layout from "../components/Layout";

import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

// --- Collapsible Section Component ---
function Section({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="col-span-full border border-gray-200 rounded-lg overflow-hidden mb-2">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex justify-between items-center p-3 bg-gray-50 hover:bg-gray-100 text-left font-medium text-sm text-gray-700">
        <span>{title}</span>
        <span className="text-gray-400">{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{children}</div>}
    </div>
  );
}

// --- Reusable input helper ---
const inputCls = "border border-gray-300 p-2.5 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500";

const emptyVehicleForm = {
  plate: "", brand: "", model: "", year: new Date().getFullYear(), vehicleType: "VAN", fuelType: "DIESEL", status: "available",
  engineDisplacement: "", horsePower: "", maxPayload: "", cargoVolume: "", color: "",
  vin: "", insuranceCompany: "", insurancePolicy: "", insuranceExpiry: "", insuranceType: "",
  lastRevisionDate: "", nextRevisionDate: "", taxPaidUntil: "", purchaseDate: "", purchasePrice: "", notes: "",
};

const emptyEmployeeForm = {
  name: "", surname: "", email: "", password: "", phone: "", roleId: 2,
  fiscalCode: "", birthDate: "", birthPlace: "", nationality: "Italiana",
  address: "", city: "", province: "", zip: "",
  hireDate: "", badgeNumber: "", department: "", position: "", workSchedule: "FULL_TIME",
  licenseType: "", licenseNumber: "", licenseExpiry: "",
  emergencyContact: "", emergencyPhone: "", notes: "",
};

export default function UsersAdmin() {
  const [users, setUsers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [activeTab, setActiveTab] = useState("users");
  
  const [userForm, setUserForm] = useState({ name: "", surname: "", email: "", password: "", roleId: 2 });
  const [vehicleForm, setVehicleForm] = useState({ ...emptyVehicleForm });
  const [employeeForm, setEmployeeForm] = useState({ ...emptyEmployeeForm });
  
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  
  // Edit state
  const [editingUser, setEditingUser] = useState(null);
  const [editUserForm, setEditUserForm] = useState({ name: "", surname: "", email: "", roleId: 2 });
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [editVehicleForm, setEditVehicleForm] = useState({ ...emptyVehicleForm, total_km: 0 });
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [editEmployeeForm, setEditEmployeeForm] = useState({ ...emptyEmployeeForm });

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
      setVehicles(data.data || []);
    } catch (err) {
      console.error("Errore fetch veicoli:", err);
    }
  };

  const createUser = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(userForm),
      });

      const data = await res.json();

      if (!res.ok) {
        // Gestione errori array (validazione backend)
        let msg = data.error || data.message || "Errore generico";
        if (Array.isArray(data.errors) && data.errors.length > 0) {
          msg = data.errors.join("\n");
        }
        console.error("Errore creazione utente:", msg);
        setError(msg);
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

  // Strip empty strings → null so the API doesn't store ""
  const clean = (obj) => {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === "" || v === undefined) continue;
      out[k] = v;
    }
    return out;
  };

  const createVehicle = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/vehicles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(clean(vehicleForm)),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione veicolo:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Veicolo creato con successo ✅");
      setVehicleForm({ ...emptyVehicleForm });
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
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/employees`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(clean(employeeForm)),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Errore creazione dipendente:", data.error || data.message);
        setError(data.error || data.message || "Errore generico");
        return;
      }

      setSuccess("Dipendente creato con successo ✅");
      setEmployeeForm({ ...emptyEmployeeForm });
      fetchUsers();
    } catch (err) {
      console.error("Errore di rete:", err);
      setError("Errore di rete");
    }
  };

  const deleteUser = async (id) => {
    if (!window.confirm("Confermi eliminazione utente?")) return;

    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/users/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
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
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/vehicles/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-CSRF-Token": csrfToken,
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

  // === Edit handlers ===
  const openEditUser = (user) => {
    setEditingUser(user);
    setEditUserForm({ name: user.name, surname: user.surname, email: user.email, roleId: user.roleId });
  };
  
  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/users/${editingUser.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": csrfToken },
        body: JSON.stringify(editUserForm),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || d.message); }
      setSuccess("Utente aggiornato ✅");
      setEditingUser(null);
      fetchUsers();
    } catch (err) { setError(err.message || "Errore aggiornamento utente"); }
  };

  const openEditVehicle = (v) => {
    setEditingVehicle(v);
    setEditVehicleForm({
      plate: v.plate, brand: v.brand || "", model: v.model, year: v.year, vehicleType: v.vehicleType || "VAN",
      fuelType: v.fuelType || "DIESEL", status: v.status, total_km: v.total_km || 0,
      engineDisplacement: v.engineDisplacement || "", horsePower: v.horsePower || "",
      maxPayload: v.maxPayload || "", cargoVolume: v.cargoVolume || "", color: v.color || "",
      vin: v.vin || "", insuranceCompany: v.insuranceCompany || "", insurancePolicy: v.insurancePolicy || "",
      insuranceExpiry: v.insuranceExpiry ? v.insuranceExpiry.slice(0, 10) : "",
      insuranceType: v.insuranceType || "",
      lastRevisionDate: v.lastRevisionDate ? v.lastRevisionDate.slice(0, 10) : "",
      nextRevisionDate: v.nextRevisionDate ? v.nextRevisionDate.slice(0, 10) : "",
      taxPaidUntil: v.taxPaidUntil ? v.taxPaidUntil.slice(0, 10) : "",
      purchaseDate: v.purchaseDate ? v.purchaseDate.slice(0, 10) : "",
      purchasePrice: v.purchasePrice || "", notes: v.notes || "",
    });
  };

  const handleEditVehicle = async (e) => {
    e.preventDefault();
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/vehicles/${editingVehicle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": csrfToken },
        body: JSON.stringify(clean(editVehicleForm)),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || d.message); }
      setSuccess("Veicolo aggiornato ✅");
      setEditingVehicle(null);
      fetchVehicles();
    } catch (err) { setError(err.message || "Errore aggiornamento veicolo"); }
  };

  const openEditEmployee = (u) => {
    setEditingEmployee(u);
    setEditEmployeeForm({
      name: u.name, surname: u.surname, email: u.email, phone: u.phone || "", roleId: u.roleId,
      fiscalCode: u.fiscalCode || "", birthDate: u.birthDate ? u.birthDate.slice(0, 10) : "",
      birthPlace: u.birthPlace || "", nationality: u.nationality || "Italiana",
      address: u.address || "", city: u.city || "", province: u.province || "", zip: u.zip || "",
      hireDate: u.hireDate ? u.hireDate.slice(0, 10) : "", badgeNumber: u.badgeNumber || "",
      department: u.department || "", position: u.position || "", workSchedule: u.workSchedule || "FULL_TIME",
      licenseType: u.licenseType || "", licenseNumber: u.licenseNumber || "",
      licenseExpiry: u.licenseExpiry ? u.licenseExpiry.slice(0, 10) : "",
      emergencyContact: u.emergencyContact || "", emergencyPhone: u.emergencyPhone || "", notes: u.notes || "",
    });
  };

  const handleEditEmployee = async (e) => {
    e.preventDefault();
    try {
      let csrfToken = getCSRFToken();
      if (!csrfToken) csrfToken = await fetchCSRFToken();
      const res = await fetch(`${API_URL}/api/employees/${editingEmployee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": csrfToken },
        body: JSON.stringify(clean(editEmployeeForm)),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || d.message); }
      setSuccess("Dipendente aggiornato ✅");
      setEditingEmployee(null);
      fetchUsers();
    } catch (err) { setError(err.message || "Errore aggiornamento dipendente"); }
  };

  return (
    <Layout>
      <div className="mb-6">
        <h2 className="text-3xl font-bold mb-2">🛠️ Pannello Amministrazione</h2>
        <p className="text-gray-600">Gestisci utenti, dipendenti e veicoli</p>
      </div>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 whitespace-pre-line">{error}</div>}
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
              <div className="text-xs text-gray-500 mt-1 mb-2">
                La password deve contenere almeno 8 caratteri, una maiuscola, una minuscola, un numero e un carattere speciale (@$!%*?&).
              </div>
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
                    <td className="p-3 text-center space-x-2">
                      <button
                        onClick={() => openEditUser(u)}
                        className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 text-sm"
                      >
                        ✏️ Modifica
                      </button>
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
            <form onSubmit={createEmployee} className="space-y-2">
              {/* Dati Base — always open */}
              <Section title="📋 Dati Base" defaultOpen>
                <input placeholder="Nome *" value={employeeForm.name} onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })} className={inputCls} required />
                <input placeholder="Cognome *" value={employeeForm.surname} onChange={(e) => setEmployeeForm({ ...employeeForm, surname: e.target.value })} className={inputCls} required />
                <input placeholder="Email *" type="email" value={employeeForm.email} onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })} className={inputCls} required />
                <input placeholder="Telefono" value={employeeForm.phone} onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })} className={inputCls} />
                <input placeholder="Password *" type="password" value={employeeForm.password} onChange={(e) => setEmployeeForm({ ...employeeForm, password: e.target.value })} className={inputCls} required />
                <select value={employeeForm.roleId} onChange={(e) => setEmployeeForm({ ...employeeForm, roleId: parseInt(e.target.value) })} className={inputCls}>
                  <option value={2}>Driver</option>
                  <option value={3}>Operator</option>
                </select>
              </Section>

              <Section title="🪪 Anagrafica">
                <input placeholder="Codice Fiscale" value={employeeForm.fiscalCode} onChange={(e) => setEmployeeForm({ ...employeeForm, fiscalCode: e.target.value.toUpperCase() })} className={inputCls} maxLength={16} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data di Nascita</label><input type="date" value={employeeForm.birthDate} onChange={(e) => setEmployeeForm({ ...employeeForm, birthDate: e.target.value })} className={inputCls} /></div>
                <input placeholder="Luogo di Nascita" value={employeeForm.birthPlace} onChange={(e) => setEmployeeForm({ ...employeeForm, birthPlace: e.target.value })} className={inputCls} />
                <input placeholder="Nazionalità" value={employeeForm.nationality} onChange={(e) => setEmployeeForm({ ...employeeForm, nationality: e.target.value })} className={inputCls} />
              </Section>

              <Section title="📍 Indirizzo">
                <input placeholder="Indirizzo" value={employeeForm.address} onChange={(e) => setEmployeeForm({ ...employeeForm, address: e.target.value })} className={inputCls + " lg:col-span-2"} />
                <input placeholder="Città" value={employeeForm.city} onChange={(e) => setEmployeeForm({ ...employeeForm, city: e.target.value })} className={inputCls} />
                <input placeholder="Provincia (es: MI)" value={employeeForm.province} onChange={(e) => setEmployeeForm({ ...employeeForm, province: e.target.value.toUpperCase() })} className={inputCls} maxLength={2} />
                <input placeholder="CAP" value={employeeForm.zip} onChange={(e) => setEmployeeForm({ ...employeeForm, zip: e.target.value })} className={inputCls} maxLength={5} />
              </Section>

              <Section title="💼 Dati Lavorativi">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data Assunzione</label><input type="date" value={employeeForm.hireDate} onChange={(e) => setEmployeeForm({ ...employeeForm, hireDate: e.target.value })} className={inputCls} /></div>
                <input placeholder="N. Badge" value={employeeForm.badgeNumber} onChange={(e) => setEmployeeForm({ ...employeeForm, badgeNumber: e.target.value })} className={inputCls} />
                <input placeholder="Reparto" value={employeeForm.department} onChange={(e) => setEmployeeForm({ ...employeeForm, department: e.target.value })} className={inputCls} />
                <input placeholder="Posizione" value={employeeForm.position} onChange={(e) => setEmployeeForm({ ...employeeForm, position: e.target.value })} className={inputCls} />
                <select value={employeeForm.workSchedule} onChange={(e) => setEmployeeForm({ ...employeeForm, workSchedule: e.target.value })} className={inputCls}>
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="SHIFT">Turni</option>
                </select>
              </Section>

              <Section title="🪪 Patente">
                <input placeholder="Tipo Patente (es: B, C, CE)" value={employeeForm.licenseType} onChange={(e) => setEmployeeForm({ ...employeeForm, licenseType: e.target.value.toUpperCase() })} className={inputCls} />
                <input placeholder="Numero Patente" value={employeeForm.licenseNumber} onChange={(e) => setEmployeeForm({ ...employeeForm, licenseNumber: e.target.value })} className={inputCls} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Scadenza Patente</label><input type="date" value={employeeForm.licenseExpiry} onChange={(e) => setEmployeeForm({ ...employeeForm, licenseExpiry: e.target.value })} className={inputCls} /></div>
              </Section>

              <Section title="🆘 Emergenza">
                <input placeholder="Contatto Emergenza" value={employeeForm.emergencyContact} onChange={(e) => setEmployeeForm({ ...employeeForm, emergencyContact: e.target.value })} className={inputCls} />
                <input placeholder="Telefono Emergenza" value={employeeForm.emergencyPhone} onChange={(e) => setEmployeeForm({ ...employeeForm, emergencyPhone: e.target.value })} className={inputCls} />
              </Section>

              <Section title="📝 Note">
                <textarea placeholder="Note aggiuntive..." value={employeeForm.notes} onChange={(e) => setEmployeeForm({ ...employeeForm, notes: e.target.value })} className={inputCls + " col-span-full"} rows={3} />
              </Section>

              <button type="submit" className="w-full bg-green-600 text-white py-3 rounded hover:bg-green-700 font-medium mt-2">
                ✅ Aggiungi Dipendente
              </button>
            </form>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">Nome</th>
                  <th className="p-3 text-left">Email</th>
                  <th className="p-3 text-left">Telefono</th>
                  <th className="p-3 text-left">Cod.Fiscale</th>
                  <th className="p-3 text-left">Reparto</th>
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
                    <td className="p-3 font-mono text-xs">{u.fiscalCode || "-"}</td>
                    <td className="p-3 text-sm">{u.department || "-"}</td>
                    <td className="p-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        u.roleId === 2 ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {u.roleId === 2 ? "Driver" : "Operator"}
                      </span>
                    </td>
                    <td className="p-3 text-center space-x-2">
                      <button onClick={() => openEditEmployee(u)} className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 text-sm">✏️ Modifica</button>
                      <button onClick={() => deleteUser(u.id)} className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-sm">🗑️ Elimina</button>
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
            <form onSubmit={createVehicle} className="space-y-2">
              <Section title="🚚 Dati Base" defaultOpen>
                <input placeholder="Targa (es: AB123CD) *" value={vehicleForm.plate} onChange={(e) => setVehicleForm({ ...vehicleForm, plate: e.target.value.toUpperCase() })} className={inputCls} required />
                <input placeholder="Marca (es: Iveco)" value={vehicleForm.brand} onChange={(e) => setVehicleForm({ ...vehicleForm, brand: e.target.value })} className={inputCls} />
                <input placeholder="Modello (es: Daily 35S14) *" value={vehicleForm.model} onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })} className={inputCls} required />
                <input type="number" placeholder="Anno *" value={vehicleForm.year} onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })} className={inputCls} min="1900" max={new Date().getFullYear() + 1} required />
                <select value={vehicleForm.vehicleType} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleType: e.target.value })} className={inputCls}>
                  <option value="VAN">Furgone</option>
                  <option value="TRUCK">Camion</option>
                  <option value="CAR">Auto</option>
                  <option value="MOTORCYCLE">Moto</option>
                  <option value="TRAILER">Rimorchio</option>
                  <option value="OTHER">Altro</option>
                </select>
                <select value={vehicleForm.status} onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value })} className={inputCls}>
                  <option value="available">Disponibile</option>
                  <option value="in_use">In uso</option>
                  <option value="maintenance">In manutenzione</option>
                </select>
                <input placeholder="Colore" value={vehicleForm.color} onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })} className={inputCls} />
                <input placeholder="N. Telaio (VIN)" value={vehicleForm.vin} onChange={(e) => setVehicleForm({ ...vehicleForm, vin: e.target.value.toUpperCase() })} className={inputCls} maxLength={17} />
              </Section>

              <Section title="⚙️ Motore & Capacità">
                <select value={vehicleForm.fuelType} onChange={(e) => setVehicleForm({ ...vehicleForm, fuelType: e.target.value })} className={inputCls}>
                  <option value="DIESEL">Diesel</option>
                  <option value="GASOLINE">Benzina</option>
                  <option value="LPG">GPL</option>
                  <option value="CNG">Metano</option>
                  <option value="ELECTRIC">Elettrico</option>
                  <option value="HYBRID">Ibrido</option>
                </select>
                <input type="number" placeholder="Cilindrata (cc)" value={vehicleForm.engineDisplacement} onChange={(e) => setVehicleForm({ ...vehicleForm, engineDisplacement: e.target.value })} className={inputCls} min="0" />
                <input type="number" placeholder="Cavalli (CV)" value={vehicleForm.horsePower} onChange={(e) => setVehicleForm({ ...vehicleForm, horsePower: e.target.value })} className={inputCls} min="0" />
                <input type="number" placeholder="Portata Max (kg)" value={vehicleForm.maxPayload} onChange={(e) => setVehicleForm({ ...vehicleForm, maxPayload: e.target.value })} className={inputCls} min="0" step="0.01" />
                <input type="number" placeholder="Volume Cargo (m³)" value={vehicleForm.cargoVolume} onChange={(e) => setVehicleForm({ ...vehicleForm, cargoVolume: e.target.value })} className={inputCls} min="0" step="0.01" />
              </Section>

              <Section title="🛡️ Assicurazione">
                <input placeholder="Compagnia" value={vehicleForm.insuranceCompany} onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceCompany: e.target.value })} className={inputCls} />
                <input placeholder="N. Polizza" value={vehicleForm.insurancePolicy} onChange={(e) => setVehicleForm({ ...vehicleForm, insurancePolicy: e.target.value })} className={inputCls} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Scadenza Assicurazione</label><input type="date" value={vehicleForm.insuranceExpiry} onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })} className={inputCls} /></div>
                <input placeholder="Tipo (es: RCA, Kasko)" value={vehicleForm.insuranceType} onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceType: e.target.value })} className={inputCls} />
              </Section>

              <Section title="🔧 Revisione & Bollo">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Ultima Revisione</label><input type="date" value={vehicleForm.lastRevisionDate} onChange={(e) => setVehicleForm({ ...vehicleForm, lastRevisionDate: e.target.value })} className={inputCls} /></div>
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Prossima Revisione</label><input type="date" value={vehicleForm.nextRevisionDate} onChange={(e) => setVehicleForm({ ...vehicleForm, nextRevisionDate: e.target.value })} className={inputCls} /></div>
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Bollo Pagato Fino A</label><input type="date" value={vehicleForm.taxPaidUntil} onChange={(e) => setVehicleForm({ ...vehicleForm, taxPaidUntil: e.target.value })} className={inputCls} /></div>
              </Section>

              <Section title="💰 Acquisto">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data Acquisto</label><input type="date" value={vehicleForm.purchaseDate} onChange={(e) => setVehicleForm({ ...vehicleForm, purchaseDate: e.target.value })} className={inputCls} /></div>
                <input type="number" placeholder="Prezzo Acquisto (€)" value={vehicleForm.purchasePrice} onChange={(e) => setVehicleForm({ ...vehicleForm, purchasePrice: e.target.value })} className={inputCls} min="0" step="0.01" />
              </Section>

              <Section title="📝 Note">
                <textarea placeholder="Note aggiuntive..." value={vehicleForm.notes} onChange={(e) => setVehicleForm({ ...vehicleForm, notes: e.target.value })} className={inputCls + " col-span-full"} rows={3} />
              </Section>

              <button type="submit" className="w-full bg-orange-600 text-white py-3 rounded hover:bg-orange-700 font-medium mt-2">
                ✅ Aggiungi Veicolo
              </button>
            </form>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3 text-left">ID</th>
                  <th className="p-3 text-left">Targa</th>
                  <th className="p-3 text-left">Marca</th>
                  <th className="p-3 text-left">Modello</th>
                  <th className="p-3 text-left">Tipo</th>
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
                    <td className="p-3">{v.brand || "-"}</td>
                    <td className="p-3">{v.model}</td>
                    <td className="p-3 text-xs">{v.vehicleType || "-"}</td>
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
                    <td className="p-3 text-center space-x-2">
                      <button onClick={() => openEditVehicle(v)} className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 text-sm">✏️ Modifica</button>
                      <button onClick={() => deleteVehicle(v.id)} className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-sm">🗑️ Elimina</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">✏️ Modifica Utente #{editingUser.id}</h3>
            <form onSubmit={handleEditUser} className="space-y-4">
              <input
                placeholder="Nome"
                value={editUserForm.name}
                onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                className="border border-gray-300 p-3 rounded w-full"
                required
              />
              <input
                placeholder="Cognome"
                value={editUserForm.surname}
                onChange={(e) => setEditUserForm({ ...editUserForm, surname: e.target.value })}
                className="border border-gray-300 p-3 rounded w-full"
                required
              />
              <input
                placeholder="Email"
                type="email"
                value={editUserForm.email}
                onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                className="border border-gray-300 p-3 rounded w-full"
                required
              />
              <select
                value={editUserForm.roleId}
                onChange={(e) => setEditUserForm({ ...editUserForm, roleId: parseInt(e.target.value) })}
                className="border border-gray-300 p-3 rounded w-full"
              >
                <option value={1}>Admin</option>
                <option value={2}>Driver</option>
                <option value={3}>Operator</option>
              </select>
              <div className="flex gap-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded hover:bg-blue-700">💾 Salva</button>
                <button type="button" onClick={() => setEditingUser(null)} className="flex-1 bg-gray-300 py-3 rounded hover:bg-gray-400">Annulla</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-3xl mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">✏️ Modifica Dipendente #{editingEmployee.id}</h3>
            <form onSubmit={handleEditEmployee} className="space-y-2">
              <Section title="📋 Dati Base" defaultOpen>
                <input placeholder="Nome" value={editEmployeeForm.name} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, name: e.target.value })} className={inputCls} required />
                <input placeholder="Cognome" value={editEmployeeForm.surname} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, surname: e.target.value })} className={inputCls} required />
                <input placeholder="Email" type="email" value={editEmployeeForm.email} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, email: e.target.value })} className={inputCls} required />
                <input placeholder="Telefono" value={editEmployeeForm.phone} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, phone: e.target.value })} className={inputCls} />
                <select value={editEmployeeForm.roleId} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, roleId: parseInt(e.target.value) })} className={inputCls}>
                  <option value={2}>Driver</option>
                  <option value={3}>Operator</option>
                </select>
              </Section>

              <Section title="🪪 Anagrafica">
                <input placeholder="Codice Fiscale" value={editEmployeeForm.fiscalCode} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, fiscalCode: e.target.value.toUpperCase() })} className={inputCls} maxLength={16} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data di Nascita</label><input type="date" value={editEmployeeForm.birthDate} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, birthDate: e.target.value })} className={inputCls} /></div>
                <input placeholder="Luogo di Nascita" value={editEmployeeForm.birthPlace} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, birthPlace: e.target.value })} className={inputCls} />
                <input placeholder="Nazionalità" value={editEmployeeForm.nationality} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, nationality: e.target.value })} className={inputCls} />
              </Section>

              <Section title="📍 Indirizzo">
                <input placeholder="Indirizzo" value={editEmployeeForm.address} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, address: e.target.value })} className={inputCls + " lg:col-span-2"} />
                <input placeholder="Città" value={editEmployeeForm.city} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, city: e.target.value })} className={inputCls} />
                <input placeholder="Provincia" value={editEmployeeForm.province} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, province: e.target.value.toUpperCase() })} className={inputCls} maxLength={2} />
                <input placeholder="CAP" value={editEmployeeForm.zip} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, zip: e.target.value })} className={inputCls} maxLength={5} />
              </Section>

              <Section title="💼 Dati Lavorativi">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data Assunzione</label><input type="date" value={editEmployeeForm.hireDate} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, hireDate: e.target.value })} className={inputCls} /></div>
                <input placeholder="N. Badge" value={editEmployeeForm.badgeNumber} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, badgeNumber: e.target.value })} className={inputCls} />
                <input placeholder="Reparto" value={editEmployeeForm.department} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, department: e.target.value })} className={inputCls} />
                <input placeholder="Posizione" value={editEmployeeForm.position} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, position: e.target.value })} className={inputCls} />
                <select value={editEmployeeForm.workSchedule} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, workSchedule: e.target.value })} className={inputCls}>
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="SHIFT">Turni</option>
                </select>
              </Section>

              <Section title="🪪 Patente">
                <input placeholder="Tipo Patente" value={editEmployeeForm.licenseType} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, licenseType: e.target.value.toUpperCase() })} className={inputCls} />
                <input placeholder="Numero Patente" value={editEmployeeForm.licenseNumber} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, licenseNumber: e.target.value })} className={inputCls} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Scadenza Patente</label><input type="date" value={editEmployeeForm.licenseExpiry} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, licenseExpiry: e.target.value })} className={inputCls} /></div>
              </Section>

              <Section title="🆘 Emergenza">
                <input placeholder="Contatto Emergenza" value={editEmployeeForm.emergencyContact} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, emergencyContact: e.target.value })} className={inputCls} />
                <input placeholder="Telefono Emergenza" value={editEmployeeForm.emergencyPhone} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, emergencyPhone: e.target.value })} className={inputCls} />
              </Section>

              <Section title="📝 Note">
                <textarea placeholder="Note" value={editEmployeeForm.notes} onChange={(e) => setEditEmployeeForm({ ...editEmployeeForm, notes: e.target.value })} className={inputCls + " col-span-full"} rows={3} />
              </Section>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded hover:bg-blue-700">💾 Salva</button>
                <button type="button" onClick={() => setEditingEmployee(null)} className="flex-1 bg-gray-300 py-3 rounded hover:bg-gray-400">Annulla</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingVehicle && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto py-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-3xl mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">✏️ Modifica Veicolo #{editingVehicle.id}</h3>
            <form onSubmit={handleEditVehicle} className="space-y-2">
              <Section title="🚚 Dati Base" defaultOpen>
                <input placeholder="Targa" value={editVehicleForm.plate} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, plate: e.target.value.toUpperCase() })} className={inputCls} required />
                <input placeholder="Marca" value={editVehicleForm.brand} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, brand: e.target.value })} className={inputCls} />
                <input placeholder="Modello" value={editVehicleForm.model} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, model: e.target.value })} className={inputCls} required />
                <input type="number" placeholder="Anno" value={editVehicleForm.year} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, year: parseInt(e.target.value) })} className={inputCls} min="1900" max={new Date().getFullYear() + 1} required />
                <select value={editVehicleForm.vehicleType || "VAN"} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, vehicleType: e.target.value })} className={inputCls}>
                  <option value="VAN">Furgone</option>
                  <option value="TRUCK">Camion</option>
                  <option value="CAR">Auto</option>
                  <option value="MOTORCYCLE">Moto</option>
                  <option value="TRAILER">Rimorchio</option>
                  <option value="OTHER">Altro</option>
                </select>
                <select value={editVehicleForm.status} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, status: e.target.value })} className={inputCls}>
                  <option value="available">Disponibile</option>
                  <option value="in_use">In uso</option>
                  <option value="maintenance">In manutenzione</option>
                </select>
                <input type="number" placeholder="Totale KM" value={editVehicleForm.total_km} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, total_km: parseInt(e.target.value || 0) })} className={inputCls} min="0" />
                <input placeholder="Colore" value={editVehicleForm.color} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, color: e.target.value })} className={inputCls} />
                <input placeholder="N. Telaio (VIN)" value={editVehicleForm.vin} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, vin: e.target.value.toUpperCase() })} className={inputCls} maxLength={17} />
              </Section>

              <Section title="⚙️ Motore & Capacità">
                <select value={editVehicleForm.fuelType || "DIESEL"} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, fuelType: e.target.value })} className={inputCls}>
                  <option value="DIESEL">Diesel</option>
                  <option value="GASOLINE">Benzina</option>
                  <option value="LPG">GPL</option>
                  <option value="CNG">Metano</option>
                  <option value="ELECTRIC">Elettrico</option>
                  <option value="HYBRID">Ibrido</option>
                </select>
                <input type="number" placeholder="Cilindrata (cc)" value={editVehicleForm.engineDisplacement} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, engineDisplacement: e.target.value })} className={inputCls} min="0" />
                <input type="number" placeholder="Cavalli (CV)" value={editVehicleForm.horsePower} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, horsePower: e.target.value })} className={inputCls} min="0" />
                <input type="number" placeholder="Portata Max (kg)" value={editVehicleForm.maxPayload} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, maxPayload: e.target.value })} className={inputCls} min="0" step="0.01" />
                <input type="number" placeholder="Volume Cargo (m³)" value={editVehicleForm.cargoVolume} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, cargoVolume: e.target.value })} className={inputCls} min="0" step="0.01" />
              </Section>

              <Section title="🛡️ Assicurazione">
                <input placeholder="Compagnia" value={editVehicleForm.insuranceCompany} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, insuranceCompany: e.target.value })} className={inputCls} />
                <input placeholder="N. Polizza" value={editVehicleForm.insurancePolicy} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, insurancePolicy: e.target.value })} className={inputCls} />
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Scadenza Assicurazione</label><input type="date" value={editVehicleForm.insuranceExpiry} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, insuranceExpiry: e.target.value })} className={inputCls} /></div>
                <input placeholder="Tipo (es: RCA, Kasko)" value={editVehicleForm.insuranceType} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, insuranceType: e.target.value })} className={inputCls} />
              </Section>

              <Section title="🔧 Revisione & Bollo">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Ultima Revisione</label><input type="date" value={editVehicleForm.lastRevisionDate} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, lastRevisionDate: e.target.value })} className={inputCls} /></div>
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Prossima Revisione</label><input type="date" value={editVehicleForm.nextRevisionDate} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, nextRevisionDate: e.target.value })} className={inputCls} /></div>
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Bollo Pagato Fino A</label><input type="date" value={editVehicleForm.taxPaidUntil} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, taxPaidUntil: e.target.value })} className={inputCls} /></div>
              </Section>

              <Section title="💰 Acquisto">
                <div className="flex flex-col"><label className="text-xs text-gray-500 mb-1">Data Acquisto</label><input type="date" value={editVehicleForm.purchaseDate} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, purchaseDate: e.target.value })} className={inputCls} /></div>
                <input type="number" placeholder="Prezzo Acquisto (€)" value={editVehicleForm.purchasePrice} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, purchasePrice: e.target.value })} className={inputCls} min="0" step="0.01" />
              </Section>

              <Section title="📝 Note">
                <textarea placeholder="Note" value={editVehicleForm.notes} onChange={(e) => setEditVehicleForm({ ...editVehicleForm, notes: e.target.value })} className={inputCls + " col-span-full"} rows={3} />
              </Section>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded hover:bg-blue-700">💾 Salva</button>
                <button type="button" onClick={() => setEditingVehicle(null)} className="flex-1 bg-gray-300 py-3 rounded hover:bg-gray-400">Annulla</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
