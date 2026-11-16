import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL, getCSRFToken } from "../utils/api";
import { useI18n } from "../i18n/I18nProvider";

const TABS = [
  { id: "company", label: "Azienda", icon: "🏢" },
  { id: "users", label: "Gestione Utenti", icon: "👥" },
  { id: "fleet", label: "Flotta", icon: "🚛" },
  { id: "notifications", label: "Notifiche", icon: "🔔" },
];

const defaultCompany = {
  companyName: "",
  vatNumber: "",
  fiscalCode: "",
  address: "",
  city: "",
  province: "",
  zip: "",
  phone: "",
  email: "",
  pec: "",
};

export default function Settings() {
  const { t } = useI18n();
  const token = localStorage.getItem("token");
  const [activeTab, setActiveTab] = useState("company");
  const [company, setCompany] = useState(defaultCompany);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  // Load initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };

        // Load settings from backend
        const settingsRes = await fetch(`${API_URL}/api/settings`, { headers });
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          if (data.company) setCompany((prev) => ({ ...prev, ...data.company }));
        }

        // Load users for user management tab
        const usersRes = await fetch(`${API_URL}/api/employees?limit=200`, { headers });
        if (usersRes.ok) {
          const data = await usersRes.json();
          setUsers(data.data || data);
        }
      } catch (err) {
        console.error("Settings fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Save company info to backend
  const handleSaveCompany = async () => {
    setSaving(true);
    try {
      const csrf = await getCSRFToken();
      const res = await fetch(`${API_URL}/api/settings`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-csrf-token": csrf,
        },
        credentials: "include",
        body: JSON.stringify({ company }),
      });
      if (!res.ok) throw new Error("Errore salvataggio");
      setSuccess("Dati aziendali salvati.");
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.message);
      setTimeout(() => setError(""), 4000);
    } finally {
      setSaving(false);
    }
  };

  const showFeedback = (msg, isError = false) => {
    if (isError) { setError(msg); setTimeout(() => setError(""), 4000); }
    else { setSuccess(msg); setTimeout(() => setSuccess(""), 4000); }
  };

  const handleToggleUserStatus = async (userId, currentStatus) => {
    const newStatus = currentStatus === "attivo" ? "inattivo" : "attivo";
    try {
      const csrf = await getCSRFToken();
      const res = await fetch(`${API_URL}/api/employees/${userId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "x-csrf-token": csrf,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Errore aggiornamento stato");
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, status: newStatus } : u)));
      showFeedback(`Utente ${newStatus === "attivo" ? "attivato" : "disattivato"}.`);
    } catch (err) {
      showFeedback(err.message, true);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">⚙️ Impostazioni</h1>
          <p className="text-slate-500 mt-1">Configura la piattaforma Logsy</p>
        </div>

        {/* Feedback */}
        {success && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 rounded-lg text-sm">
            ✅ {success}
          </div>
        )}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm">
            ❌ {error}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-slate-100 p-1 rounded-xl overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <span>{tab.icon}</span> {t(tab.label)}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === "company" && (
          <div className="card p-6 border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">🏢 Dati Aziendali</h2>
            <p className="text-sm text-slate-500 mb-6">
              Queste informazioni verranno utilizzate nei DDT, nelle fatture e nelle comunicazioni.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { key: "companyName", label: "Ragione Sociale", placeholder: "Es. Logsy S.r.l." },
                { key: "vatNumber", label: "Partita IVA", placeholder: "Es. IT01234567890" },
                { key: "fiscalCode", label: "Codice Fiscale", placeholder: "Es. 01234567890" },
                { key: "phone", label: "Telefono", placeholder: "Es. +39 02 1234567" },
                { key: "email", label: "Email", placeholder: "Es. info@logsy.it" },
                { key: "pec", label: "PEC", placeholder: "Es. logsy@pec.it" },
                { key: "address", label: "Indirizzo", placeholder: "Es. Via Roma 1" },
                { key: "city", label: "Città", placeholder: "Es. Milano" },
                { key: "province", label: "Provincia", placeholder: "Es. MI" },
                { key: "zip", label: "CAP", placeholder: "Es. 20100" },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
                  <input
                    type="text"
                    value={company[key]}
                    onChange={(e) => setCompany((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleSaveCompany}
                disabled={saving}
                className="px-6 py-2.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors text-sm font-medium disabled:opacity-50"
              >
                {saving ? "Salvataggio..." : "💾 Salva"}
              </button>
            </div>
          </div>
        )}

        {activeTab === "users" && (
          <div className="card p-6 border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">👥 Gestione Utenti</h2>
            <p className="text-sm text-slate-500 mb-6">
              Attiva o disattiva gli utenti della piattaforma. Per creare nuovi utenti, usa la sezione Dipendenti.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="p-3 font-medium">Utente</th>
                    <th className="p-3 font-medium">Email</th>
                    <th className="p-3 font-medium">Ruolo</th>
                    <th className="p-3 font-medium">Stato</th>
                    <th className="p-3 font-medium">Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-medium text-slate-900">
                        {u.name} {u.surname || ""}
                      </td>
                      <td className="p-3 text-slate-600">{u.email}</td>
                      <td className="p-3">
                        <span className={`badge text-xs ${
                          u.role?.name === "Admin" ? "badge-error" :
                          u.role?.name === "Dispatcher" ? "badge-warning" : "badge-info"
                        }`}>
                          {u.role?.name || "N/A"}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`badge text-xs ${
                          (u.status || "attivo") === "attivo" ? "badge-success" : "badge-ghost"
                        }`}>
                          {(u.status || "attivo") === "attivo" ? "✅ Attivo" : "⏸️ Inattivo"}
                        </span>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() => handleToggleUserStatus(u.id, u.status || "attivo")}
                          className={`px-3 py-1 rounded text-xs font-medium transition ${
                            (u.status || "attivo") === "attivo"
                              ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                              : "bg-green-100 text-green-800 hover:bg-green-200"
                          }`}
                        >
                          {(u.status || "attivo") === "attivo" ? "Disattiva" : "Riattiva"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "fleet" && (
          <div className="card p-6 border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">🚛 Impostazioni Flotta</h2>
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-lg">
                <h3 className="font-medium text-slate-900 mb-1">Soglia chilometraggio manutenzione</h3>
                <p className="text-sm text-slate-500 mb-3">
                  Verrà inviata una notifica quando un veicolo supera questa soglia dall'ultima manutenzione.
                </p>
                <input
                  type="number"
                  defaultValue={15000}
                  className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="km"
                />
                <span className="ml-2 text-sm text-slate-500">km</span>
              </div>
              <div className="p-4 bg-slate-50 rounded-lg">
                <h3 className="font-medium text-slate-900 mb-1">Preavviso scadenza documenti</h3>
                <p className="text-sm text-slate-500 mb-3">
                  Giorni di anticipo per la notifica di documenti in scadenza (assicurazione, revisione, bollo).
                </p>
                <input
                  type="number"
                  defaultValue={30}
                  className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="giorni"
                />
                <span className="ml-2 text-sm text-slate-500">giorni</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === "notifications" && (
          <div className="card p-6 border border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">🔔 Preferenze Notifiche</h2>
            <div className="space-y-4">
              {[
                { label: "Notifiche documenti in scadenza", desc: "Ricevi un avviso quando assicurazioni, revisioni o bolli stanno per scadere." },
                { label: "Notifiche manutenzione programmata", desc: "Avviso quando un veicolo raggiunge la soglia chilometrica." },
                { label: "Notifiche nuovi pacchi", desc: "Ricevi una notifica quando vengono inseriti nuovi pacchi nel sistema." },
                { label: "Report settimanali via email", desc: "Invia un riepilogo settimanale via email all'indirizzo dell'admin." },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-4 p-4 bg-slate-50 rounded-lg">
                  <input
                    type="checkbox"
                    defaultChecked={i < 3}
                    className="mt-1 checkbox checkbox-sm"
                  />
                  <div>
                    <h3 className="font-medium text-slate-900">{item.label}</h3>
                    <p className="text-sm text-slate-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
