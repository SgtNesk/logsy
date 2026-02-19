import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

const STATUS_CONFIG = {
  PENDING:    { label: "In attesa",          badge: "badge-warning",  icon: "⏳" },
  ASSIGNED:   { label: "Assegnato",          badge: "badge-info",     icon: "📋" },
  PICKED_UP:  { label: "Ritirato",           badge: "badge-info",     icon: "📦" },
  IN_TRANSIT: { label: "In transito",        badge: "badge-primary",  icon: "🚚" },
  DELIVERED:  { label: "Consegnato",         badge: "badge-success",  icon: "✅" },
  FAILED:     { label: "Tentativo fallito",  badge: "badge-error",    icon: "❌" },
  RETURNED:   { label: "Reso",              badge: "badge-ghost",    icon: "↩️" },
};

const CORRIERI = ["LOGSY","AMAZON","DHL","GLS","BRT","SDA","POSTE_ITALIANE","FEDEX","UPS","TNT","BARTOLINI"];

export default function Shipments() {
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [corriereFilter, setCorriereFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showQR, setShowQR] = useState(null); // parcel obj
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const importRef = useRef();
  const LIMIT = 20;

  const token = localStorage.getItem("token");
  const authH = { Authorization: `Bearer ${token}` };

  const fetchShipments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: LIMIT });
      if (search) params.append("q", search);
      if (statusFilter) params.append("status", statusFilter);
      if (corriereFilter) params.append("corriere", corriereFilter);
      const res = await fetch(`${API_URL}/api/shipments?${params}`, { headers: authH });
      const data = await res.json();
      setShipments(data.data || []);
      setTotal(data.total || 0);
    } catch (e) {
      setError("Errore caricamento spedizioni");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchShipments, 300);
    return () => clearTimeout(t);
  }, [search, statusFilter, corriereFilter, page]);

  const handleExport = () => {
    window.open(`${API_URL}/api/shipments/export/csv?token=${token}`, "_blank");
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const res = await fetch(`${API_URL}/api/shipments/import/csv`, {
        method: "POST",
        headers: { ...authH, "Content-Type": "text/csv" },
        body: text,
      });
      const data = await res.json();
      setImportResult(data);
      if (data.imported > 0) fetchShipments();
    } catch (e) {
      setError("Errore import CSV");
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = "";
    }
  };

  const openLabel = (s) => {
    window.open(`${API_URL}/api/shipments/${s.code}/label?token=${token}`, "_blank");
  };

  const openQR = (s) => setShowQR(s);

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">📦 Spedizioni</h1>
            <p className="text-slate-500 text-sm mt-0.5">{total} spedizioni totali</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setShowForm(true)} className="btn btn-primary btn-sm">+ Nuova spedizione</button>
            <button onClick={handleExport} className="btn btn-outline btn-sm">⬇️ Esporta CSV</button>
            <label className="btn btn-outline btn-sm cursor-pointer">
              {importing ? "⏳ Import..." : "⬆️ Importa CSV"}
              <input ref={importRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
            </label>
          </div>
        </div>

        {/* Messaggi */}
        {success && <div className="alert alert-success mb-4 text-sm py-2">✅ {success}</div>}
        {error && <div className="alert alert-error mb-4 text-sm py-2">⚠️ {error}</div>}

        {/* Import result */}
        {importResult && (
          <div className={`alert ${importResult.errors?.length > 0 ? "alert-warning" : "alert-success"} mb-4 text-sm`}>
            <div>
              <strong>{importResult.message}</strong>
              {importResult.errors?.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs">
                  {importResult.errors.slice(0, 5).map((e, i) => (
                    <li key={i}>Riga {e.riga}: {e.errori.join(", ")}</li>
                  ))}
                  {importResult.errors.length > 5 && <li>...e altri {importResult.errors.length - 5}</li>}
                </ul>
              )}
            </div>
            <button className="btn btn-xs btn-ghost" onClick={() => setImportResult(null)}>✕</button>
          </div>
        )}

        {/* Filtri */}
        <div className="flex flex-wrap gap-2 mb-4">
          <input
            type="text"
            placeholder="Cerca codice, tracking, destinatario..."
            className="input input-bordered input-sm flex-1 min-w-48"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <select className="select select-bordered select-sm" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Tutti gli stati</option>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
          </select>
          <select className="select select-bordered select-sm" value={corriereFilter} onChange={(e) => { setCorriereFilter(e.target.value); setPage(1); }}>
            <option value="">Tutti i corrieri</option>
            {CORRIERI.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Tabella */}
        {loading ? (
          <div className="flex justify-center py-12"><span className="loading loading-spinner loading-lg"></span></div>
        ) : shipments.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            <p className="text-4xl mb-2">📭</p>
            <p>Nessuna spedizione trovata</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="table table-sm w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th>Codice / Tracking</th>
                  <th>Destinatario</th>
                  <th>Corriere</th>
                  <th>Stato</th>
                  <th>Consegna stimata</th>
                  <th>Peso</th>
                  <th className="text-right">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => {
                  const st = STATUS_CONFIG[s.status] || { label: s.status, badge: "badge-ghost", icon: "📦" };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition">
                      <td>
                        <div className="font-mono text-xs font-bold text-slate-800">{s.code}</div>
                        {s.numeroTracking && <div className="font-mono text-xs text-slate-400">{s.numeroTracking}</div>}
                        {s.ordineId && <div className="text-xs text-slate-400">{s.ordineId}</div>}
                      </td>
                      <td>
                        <div className="font-medium text-sm">{s.recipientName}</div>
                        <div className="text-xs text-slate-400">{s.recipientCity} ({s.recipientProvince})</div>
                      </td>
                      <td>
                        <span className="badge badge-outline badge-sm">{s.corriere}</span>
                        {s.servizioSpedizione && <div className="text-xs text-slate-400">{s.servizioSpedizione}</div>}
                      </td>
                      <td><span className={`badge badge-sm ${st.badge}`}>{st.icon} {st.label}</span></td>
                      <td className="text-sm text-slate-600">
                        {s.dataConsegnaStimata
                          ? new Date(s.dataConsegnaStimata).toLocaleDateString("it-IT")
                          : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="text-sm font-mono">{s.weight} {s.unitaPeso}</td>
                      <td>
                        <div className="flex gap-1 justify-end">
                          <button title="Etichetta PDF" onClick={() => openLabel(s)} className="btn btn-xs btn-ghost">🖨️</button>
                          <button title="QR Code" onClick={() => openQR(s)} className="btn btn-xs btn-ghost">📱</button>
                          <a href={`/tracking/${s.numeroTracking || s.code}`} target="_blank" rel="noreferrer" title="Tracking pubblico" className="btn btn-xs btn-ghost">🔗</a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginazione */}
        {total > LIMIT && (
          <div className="flex justify-center gap-2 mt-4">
            <button className="btn btn-sm btn-outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Precedente</button>
            <span className="btn btn-sm btn-disabled">Pag. {page} / {Math.ceil(total / LIMIT)}</span>
            <button className="btn btn-sm btn-outline" disabled={page >= Math.ceil(total / LIMIT)} onClick={() => setPage(p => p + 1)}>Successiva →</button>
          </div>
        )}
      </div>

      {/* Modal form nuova spedizione */}
      {showForm && <ShipmentFormModal onClose={() => setShowForm(false)} onCreated={(s) => { setSuccess(`Spedizione ${s.code} creata`); setTimeout(() => setSuccess(""), 4000); fetchShipments(); setShowForm(false); }} />}

      {/* Modal QR viewer */}
      {showQR && <QRViewerModal parcel={showQR} onClose={() => setShowQR(null)} />}
    </Layout>
  );
}

// ─── ShipmentFormModal ──────────────────────────────────────────────────────
function ShipmentFormModal({ onClose, onCreated }) {
  const token = localStorage.getItem("token");
  const portalTarget = document.getElementById("modals") || document.body;
  const [form, setForm] = useState({
    description: "", weight: "", quantity: 1, unitaPeso: "KG", unitaDimensioni: "CM",
    dimensions: "", tipoContenuto: "", valoreDichiarato: 0,
    corriere: "LOGSY", servizioSpedizione: "", deliveryExperience: "",
    carrierPickup: false, firmaRichiesta: false, assicurazione: false, etichettaResoPrepagata: false,
    istruzioniSpeciali: "",
    dataRitiroPrevista: "", dataConsegnaStimata: "",
    senderName: "", senderEmail: "", senderPhone: "", senderAddress: "", senderCity: "", senderProvince: "", senderZip: "", senderPaese: "IT",
    recipientName: "", recipientEmail: "", recipientPhone: "", recipientAddress: "", recipientCity: "", recipientProvince: "", recipientZip: "", recipientPaese: "IT",
  });
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("pacco");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setLoading(true);
    try {
      const csrfRes = await fetch(`${API_URL}/api/auth/csrf-token`, { headers: { Authorization: `Bearer ${token}` } });
      const { csrfToken } = await csrfRes.json();
      const res = await fetch(`${API_URL}/api/shipments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { setErrors(data.errors || [data.error]); return; }
      onCreated(data);
    } catch (e) {
      setErrors(["Errore di rete"]);
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: "pacco", label: "📦 Pacco" },
    { id: "mittente", label: "🟢 Mittente" },
    { id: "destinatario", label: "🔵 Destinatario" },
    { id: "servizio", label: "🚚 Servizio" },
    { id: "opzioni", label: "⚙️ Opzioni" },
  ];

  const inp = "input input-bordered input-sm w-full";
  const sel = "select select-bordered select-sm w-full";
  const lbl = "label-text text-xs font-medium text-slate-600";

  return createPortal(
    <div className="modal modal-open">
      <div className="modal-box max-w-2xl max-h-[90vh] flex flex-col !p-0 overflow-hidden">

        {/* Header */}
        <div className="modal-header">
          <h2 className="text-xl font-bold">📦 Nuova Spedizione</h2>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
        </div>

        {/* Body — scrollable */}
        <div className="px-6 py-5 overflow-y-auto flex-1">

        {errors.length > 0 && (
          <div className="alert alert-error mb-4 text-sm py-2">
            <ul className="list-disc pl-4">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
        )}

        {/* Tab navigation */}
        <div className="tabs tabs-bordered mb-4 flex-wrap">
          {tabs.map((t) => (
            <button key={t.id} className={`tab tab-sm ${tab === t.id ? "tab-active" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5 shadow-sm">
          {/* ── Pacco ── */}
          {tab === "pacco" && (
            <div className="space-y-3">
              <div>
                <label className="label"><span className={lbl}>Descrizione *</span></label>
                <input className={inp} required value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Es. Elettronica, Abbigliamento..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label"><span className={lbl}>Peso *</span></label>
                  <div className="flex gap-1">
                    <input className={inp} type="number" step="0.01" min="0.01" required value={form.weight} onChange={(e) => set("weight", e.target.value)} placeholder="0.00" />
                    <select className={`${sel} w-24`} value={form.unitaPeso} onChange={(e) => set("unitaPeso", e.target.value)}>
                      {["KG","G","LB","OZ"].map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label"><span className={lbl}>Quantità</span></label>
                  <input className={inp} type="number" min="1" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label"><span className={lbl}>Dimensioni (LxLxA)</span></label>
                  <div className="flex gap-1">
                    <input className={inp} value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} placeholder="Es. 40x30x20" />
                    <select className={`${sel} w-20`} value={form.unitaDimensioni} onChange={(e) => set("unitaDimensioni", e.target.value)}>
                      {["CM","IN"].map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label"><span className={lbl}>Tipo contenuto</span></label>
                  <input className={inp} value={form.tipoContenuto} onChange={(e) => set("tipoContenuto", e.target.value)} placeholder="Es. Fragile, Alimentare..." />
                </div>
              </div>
              <div>
                <label className="label"><span className={lbl}>Valore dichiarato (€)</span></label>
                <input className={inp} type="number" step="0.01" min="0" value={form.valoreDichiarato} onChange={(e) => set("valoreDichiarato", e.target.value)} />
              </div>
            </div>
          )}

          {/* ── Mittente ── */}
          {tab === "mittente" && (
            <div className="space-y-3">
              {[["senderName","Nome *","text",true],["senderEmail","Email","email",false],["senderPhone","Telefono *","tel",true]].map(([k,l,t,req]) => (
                <div key={k}>
                  <label className="label"><span className={lbl}>{l}</span></label>
                  <input className={inp} type={t} required={req} value={form[k]} onChange={(e) => set(k, e.target.value)} />
                </div>
              ))}
              <div>
                <label className="label"><span className={lbl}>Indirizzo *</span></label>
                <input className={inp} required value={form.senderAddress} onChange={(e) => set("senderAddress", e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="label"><span className={lbl}>Città *</span></label>
                  <input className={inp} required value={form.senderCity} onChange={(e) => set("senderCity", e.target.value)} />
                </div>
                <div>
                  <label className="label"><span className={lbl}>Prov.</span></label>
                  <input className={inp} maxLength={2} value={form.senderProvince} onChange={(e) => set("senderProvince", e.target.value.toUpperCase())} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label"><span className={lbl}>CAP *</span></label>
                  <input className={inp} required value={form.senderZip} onChange={(e) => set("senderZip", e.target.value)} />
                </div>
                <div>
                  <label className="label"><span className={lbl}>Paese (ISO)</span></label>
                  <input className={inp} maxLength={2} value={form.senderPaese} onChange={(e) => set("senderPaese", e.target.value.toUpperCase())} placeholder="IT" />
                </div>
              </div>
            </div>
          )}

          {/* ── Destinatario ── */}
          {tab === "destinatario" && (
            <div className="space-y-3">
              {[["recipientName","Nome *","text",true],["recipientEmail","Email","email",false],["recipientPhone","Telefono *","tel",true]].map(([k,l,t,req]) => (
                <div key={k}>
                  <label className="label"><span className={lbl}>{l}</span></label>
                  <input className={inp} type={t} required={req} value={form[k]} onChange={(e) => set(k, e.target.value)} />
                </div>
              ))}
              <div>
                <label className="label"><span className={lbl}>Indirizzo *</span></label>
                <input className={inp} required value={form.recipientAddress} onChange={(e) => set("recipientAddress", e.target.value)} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="label"><span className={lbl}>Città *</span></label>
                  <input className={inp} required value={form.recipientCity} onChange={(e) => set("recipientCity", e.target.value)} />
                </div>
                <div>
                  <label className="label"><span className={lbl}>Prov.</span></label>
                  <input className={inp} maxLength={2} value={form.recipientProvince} onChange={(e) => set("recipientProvince", e.target.value.toUpperCase())} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label"><span className={lbl}>CAP *</span></label>
                  <input className={inp} required value={form.recipientZip} onChange={(e) => set("recipientZip", e.target.value)} />
                </div>
                <div>
                  <label className="label"><span className={lbl}>Paese (ISO)</span></label>
                  <input className={inp} maxLength={2} value={form.recipientPaese} onChange={(e) => set("recipientPaese", e.target.value.toUpperCase())} placeholder="IT" />
                </div>
              </div>
            </div>
          )}

          {/* ── Servizio ── */}
          {tab === "servizio" && (
            <div className="space-y-3">
              <div>
                <label className="label"><span className={lbl}>Corriere</span></label>
                <select className={sel} value={form.corriere} onChange={(e) => set("corriere", e.target.value)}>
                  {CORRIERI.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label"><span className={lbl}>Servizio spedizione</span></label>
                <input className={inp} value={form.servizioSpedizione} onChange={(e) => set("servizioSpedizione", e.target.value)} placeholder="Es. EXPRESS, STANDARD, ECONOMY" />
              </div>
              <div>
                <label className="label"><span className={lbl}>Delivery Experience (Amazon SP-API)</span></label>
                <select className={sel} value={form.deliveryExperience} onChange={(e) => set("deliveryExperience", e.target.value)}>
                  <option value="">Non specificato</option>
                  <option value="DELIVERY_CONFIRMATION">DELIVERY_CONFIRMATION</option>
                  <option value="SIGNATURE">SIGNATURE</option>
                  <option value="ADULT_SIGNATURE">ADULT_SIGNATURE</option>
                  <option value="NO_TRACKING">NO_TRACKING</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label"><span className={lbl}>Data ritiro prevista</span></label>
                  <input className={inp} type="date" value={form.dataRitiroPrevista} onChange={(e) => set("dataRitiroPrevista", e.target.value)} />
                </div>
                <div>
                  <label className="label"><span className={lbl}>Data consegna stimata</span></label>
                  <input className={inp} type="date" value={form.dataConsegnaStimata} onChange={(e) => set("dataConsegnaStimata", e.target.value)} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" className="checkbox checkbox-sm" checked={form.carrierPickup} onChange={(e) => set("carrierPickup", e.target.checked)} id="carrierPickup" />
                <label htmlFor="carrierPickup" className="text-sm cursor-pointer">Ritiro da parte del corriere</label>
              </div>
            </div>
          )}

          {/* ── Opzioni ── */}
          {tab === "opzioni" && (
            <div className="space-y-3">
              {[
                ["firmaRichiesta", "✍️ Firma richiesta alla consegna"],
                ["assicurazione", "🛡️ Assicurazione pacchi"],
                ["etichettaResoPrepagata", "↩️ Etichetta reso prepagata"],
              ].map(([k, l]) => (
                <div key={k} className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={form[k]} onChange={(e) => set(k, e.target.checked)} id={k} />
                  <label htmlFor={k} className="text-sm cursor-pointer font-medium">{l}</label>
                </div>
              ))}
              <div>
                <label className="label"><span className={lbl}>Istruzioni speciali</span></label>
                <textarea
                  className="textarea textarea-bordered textarea-sm w-full"
                  rows={3}
                  value={form.istruzioniSpeciali}
                  onChange={(e) => set("istruzioniSpeciali", e.target.value)}
                  placeholder="Es. Fragile, non capovolgere, tenere al fresco..."
                />
              </div>
            </div>
          )}

          <div className="modal-action mt-6 flex gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Annulla</button>
            <div className="flex-1" />
            {tab !== "pacco" && <button type="button" className="btn btn-outline btn-sm" onClick={() => { const i = tabs.findIndex(t => t.id === tab); setTab(tabs[i-1].id); }}>← Indietro</button>}
            {tab !== "opzioni"
              ? <button type="button" className="btn btn-primary btn-sm" onClick={() => { const i = tabs.findIndex(t => t.id === tab); setTab(tabs[i+1].id); }}>Avanti →</button>
              : <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>{loading ? <span className="loading loading-spinner loading-xs" /> : "Crea spedizione"}</button>
            }
          </div>
        </form>
        </div>{/* end body */}
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>,
    portalTarget
  );
}

// ─── QRViewerModal ─────────────────────────────────────────────────────────
function QRViewerModal({ parcel, onClose }) {
  const token = localStorage.getItem("token");
  const portalTarget = document.getElementById("modals") || document.body;
  const [showPayload, setShowPayload] = useState(false);
  const qrUrl = `${API_URL}/api/shipments/${parcel.code}/qr?token=${token}`;

  return createPortal(
    <div className="modal modal-open">
      <div className="modal-box max-w-sm !p-0 overflow-hidden">

        {/* Header */}
        <div className="modal-header">
          <h3 className="font-bold text-lg">📱 QR Code — {parcel.code}</h3>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
        </div>

        {/* Body */}
        <div className="px-6 py-5">
        <div className="flex justify-center mb-4">
          <img src={qrUrl} alt="QR Code" className="rounded-lg border border-slate-200" width={200} height={200} />
        </div>

        <div className="space-y-2 text-sm text-slate-600">
          <div className="flex justify-between"><span className="font-medium">Tracking:</span><span className="font-mono text-xs">{parcel.numeroTracking || parcel.code}</span></div>
          {parcel.ordineId && <div className="flex justify-between"><span className="font-medium">Ordine:</span><span className="font-mono text-xs">{parcel.ordineId}</span></div>}
        </div>

        {parcel.qrPayload && (
          <div className="mt-3">
            <button className="btn btn-xs btn-ghost w-full" onClick={() => setShowPayload(!showPayload)}>
              {showPayload ? "👁 Nascondi payload" : "👁 Mostra payload QR"}
            </button>
            {showPayload && (
              <pre className="mt-2 text-xs bg-slate-50 border border-slate-200 rounded p-3 overflow-auto max-h-40 whitespace-pre-wrap">
                {JSON.stringify(JSON.parse(parcel.qrPayload), null, 2)}
              </pre>
            )}
          </div>
        )}
        </div>{/* end body */}

        {/* Footer */}
        <div className="modal-footer flex items-center gap-2">
          <a href={qrUrl} download={`qr-${parcel.code}.png`} className="btn btn-outline btn-sm">⬇️ PNG</a>
          <a href={`${API_URL}/api/shipments/${parcel.code}/qr?format=svg&token=${token}`} download={`qr-${parcel.code}.svg`} className="btn btn-outline btn-sm">⬇️ SVG</a>
          <div className="flex-1" />
          <button className="btn btn-primary btn-sm" onClick={() => { window.open(`${API_URL}/api/shipments/${parcel.code}/label?token=${token}`, "_blank"); }}>🖨️ PDF</button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>,
    portalTarget
  );
}
