import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode.react";

const CORRIERI = ["LOGSY","AMAZON","DHL","GLS","BRT","SDA","POSTE_ITALIANE","FEDEX","UPS","TNT","BARTOLINI"];
const UNITA_PESO = ["KG","G","LB","OZ"];
const STATI = [
  { v:"PENDING",    l:"⏳ In attesa"   },
  { v:"ASSIGNED",   l:"📌 Assegnato"   },
  { v:"PICKED_UP",  l:"📦 Ritirato"    },
  { v:"IN_TRANSIT", l:"🚚 In transito" },
  { v:"DELIVERED",  l:"✅ Consegnato"  },
  { v:"FAILED",     l:"❌ Fallito"     },
  { v:"RETURNED",   l:"↩️ Reso"        },
];

const REQUIRED = [
  "description","senderName","senderPhone","senderAddress","senderCity","senderProvince","senderZip",
  "recipientName","recipientPhone","recipientAddress","recipientCity","recipientProvince","recipientZip",
];
const LABELS = {
  description:"Descrizione", senderName:"Nome mittente", senderPhone:"Telefono mittente",
  senderAddress:"Indirizzo mittente", senderCity:"Città mittente", senderProvince:"Provincia mittente",
  senderZip:"CAP mittente", recipientName:"Nome destinatario", recipientPhone:"Telefono destinatario",
  recipientAddress:"Indirizzo destinatario", recipientCity:"Città destinatario",
  recipientProvince:"Provincia destinatario", recipientZip:"CAP destinatario",
};

function Field({ label, children, required }) {
  return (
    <div>
      <label className="label py-0.5"><span className="label-text text-xs font-medium">{label}{required && " *"}</span></label>
      {children}
    </div>
  );
}

export default function ParcelModal({ mode, parcel, onClose, onSubmit }) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState(() => ({
    status: "PENDING", corriere: "LOGSY", unitaPeso: "KG",
    quantity: 1, weight: "", firmaRichiesta: false, assicurazione: false,
    etichettaResoPrepagata: false, carrierPickup: false, senderPaese: "IT", recipientPaese: "IT",
    ...(parcel || {}),
  }));
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const qrRef = useRef();
  const [tab, setTab] = useState("base"); // base | mittente | destinatario | extra

  useEffect(() => { if (parcel) setForm(prev => ({ ...prev, ...parcel })); }, [parcel]);

  const set = (k, v) => { setForm(p => ({ ...p, [k]: v })); setErrors(p => ({ ...p, [k]: undefined })); };
  const onChange = e => set(e.target.name, e.target.type === "checkbox" ? e.target.checked : e.target.value);

  const validate = () => {
    const errs = {};
    REQUIRED.forEach(k => { if (!form[k]?.toString().trim()) errs[k] = true; });
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await onSubmit({
        ...form,
        weight: parseFloat(form.weight) || 0,
        quantity: parseInt(form.quantity) || 1,
        routeOrder: form.routeOrder ? parseInt(form.routeOrder) : null,
        valoreDichiarato: form.valoreDichiarato ? parseFloat(form.valoreDichiarato) : 0,
      });
      onClose();
    } catch (err) {
      setErrors({ _global: err.message || "Errore durante il salvataggio" });
    } finally { setLoading(false); }
  };

  const qrData = JSON.stringify({ parcelId: form.id || "N/A", indirizzo: form.recipientAddress || "N/A", sequenza: form.routeOrder || "1" });

  const inp = (name, placeholder, type = "text", extra = {}) => (
    <input
      type={type} name={name} placeholder={placeholder}
      value={form[name] ?? ""} onChange={onChange}
      className={`input input-bordered input-sm w-full ${errors[name] ? "input-error" : ""}`}
      {...extra}
    />
  );

  const TABS = [
    { k:"base",         l:"📦 Pacco"       },
    { k:"mittente",     l:"📤 Mittente"    },
    { k:"destinatario", l:"📬 Destinatario"},
    { k:"extra",        l:"⚙️ Extra"       },
  ];

  const portalTarget = document.getElementById("modals") || document.body;

  return createPortal(
    <div className="modal modal-open" style={{ zIndex: 1000 }}>
      <div className="modal-box max-w-2xl w-full max-h-[90dvh] flex flex-col !p-0 overflow-hidden">

        {/* Header */}
        <div className="modal-header">
          <div>
            <h3 className="font-bold text-lg">{isEdit ? "✏️ Modifica Pacco" : "➕ Nuovo Pacco"}</h3>
            {form.code && <p className="text-xs text-slate-400 font-mono mt-0.5">{form.code}</p>}
          </div>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
        </div>

        {/* Body — scrollable */}
        <div className="px-6 py-5 overflow-y-auto flex-1">

        {errors._global && <div className="alert alert-error text-sm py-2 mb-3">{errors._global}</div>}

        {/* Tab nav */}
        <div className="tabs tabs-boxed tabs-sm mb-4">
          {TABS.map(t => (
            <button key={t.k} onClick={() => setTab(t.k)} className={`tab ${tab === t.k ? "tab-active" : ""}`}>{t.l}</button>
          ))}
        </div>

        <div className="rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5 shadow-sm">

        {/* ── TAB: BASE ─────────────────────────────────────────────────── */}
        {tab === "base" && (
          <div className="space-y-3">
            <Field label="Descrizione" required>
              {inp("description", "Es: Elettronica, Abbigliamento…")}
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Peso" required>
                <div className="join w-full">
                  {inp("weight", "0.00", "number", { step:"0.01", min:"0", className:"input input-bordered input-sm join-item flex-1 w-full" })}
                  <select name="unitaPeso" value={form.unitaPeso || "KG"} onChange={onChange} className="select select-bordered select-sm join-item">
                    {UNITA_PESO.map(u => <option key={u}>{u}</option>)}
                  </select>
                </div>
              </Field>
              <Field label="Quantità" required>
                {inp("quantity", "1", "number", { min:"1" })}
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Dimensioni">
                {inp("dimensions", "Es: 30×20×10 cm")}
              </Field>
              <Field label="Tipo contenuto">
                {inp("tipoContenuto", "Es: Abbigliamento")}
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Corriere">
                <select name="corriere" value={form.corriere || "LOGSY"} onChange={onChange} className="select select-bordered select-sm w-full">
                  {CORRIERI.map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Servizio">
                {inp("servizioSpedizione", "STANDARD / EXPRESS")}
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Numero tracking">
                {inp("numeroTracking", "IT0040000000040IT")}
              </Field>
              <Field label="ID ordine esterno">
                {inp("ordineId", "ORD-0000001")}
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Stato">
                <select name="status" value={form.status || "PENDING"} onChange={onChange} className="select select-bordered select-sm w-full">
                  {STATI.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
                </select>
              </Field>
              <Field label="Ordine rotta">
                {inp("routeOrder", "1", "number", { min:"1" })}
              </Field>
            </div>

            <Field label="Note tracking">
              <textarea name="trackingNotes" value={form.trackingNotes || ""} onChange={onChange} rows={2} className="textarea textarea-bordered textarea-sm w-full" placeholder="Note interne di tracking…" />
            </Field>

            {/* QR — opens as overlay modal */}
            {isEdit && (
              <button type="button" onClick={() => setShowQR(true)}
                className="btn btn-outline btn-sm btn-secondary w-full">
                📲 Mostra QR etichetta
              </button>
            )}
          </div>
        )}

        {/* ── TAB: MITTENTE ─────────────────────────────────────────────── */}
        {tab === "mittente" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nome mittente" required>{inp("senderName", "Mario Rossi")}</Field>
              <Field label="Telefono mittente" required>{inp("senderPhone", "+39 333 …")}</Field>
            </div>
            <Field label="Email mittente">{inp("senderEmail", "mittente@email.com", "email")}</Field>
            <Field label="Indirizzo mittente" required>{inp("senderAddress", "Via Roma 1")}</Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Città *">{inp("senderCity", "Milano")}</Field>
              <Field label="Prov. *">{inp("senderProvince", "MI")}</Field>
              <Field label="CAP *">{inp("senderZip", "20100")}</Field>
            </div>
            <Field label="Paese">
              {inp("senderPaese", "IT")}
            </Field>
          </div>
        )}

        {/* ── TAB: DESTINATARIO ─────────────────────────────────────────── */}
        {tab === "destinatario" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nome destinatario" required>{inp("recipientName", "Anna Verdi")}</Field>
              <Field label="Telefono destinatario" required>{inp("recipientPhone", "+39 333 …")}</Field>
            </div>
            <Field label="Email destinatario">{inp("recipientEmail", "destinatario@email.com", "email")}</Field>
            <Field label="Indirizzo destinatario" required>{inp("recipientAddress", "Via Garibaldi 5")}</Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Città *">{inp("recipientCity", "Roma")}</Field>
              <Field label="Prov. *">{inp("recipientProvince", "RM")}</Field>
              <Field label="CAP *">{inp("recipientZip", "00100")}</Field>
            </div>
            <Field label="Paese">{inp("recipientPaese", "IT")}</Field>
            <Field label="Istruzioni speciali">
              <textarea name="istruzioniSpeciali" value={form.istruzioniSpeciali || ""} onChange={onChange} rows={2} className="textarea textarea-bordered textarea-sm w-full" placeholder="Es. Suonare al campanello, piano 3…" />
            </Field>
          </div>
        )}

        {/* ── TAB: EXTRA ────────────────────────────────────────────────── */}
        {tab === "extra" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Valore dichiarato (€)">
                {inp("valoreDichiarato", "0.00", "number", { step:"0.01", min:"0" })}
              </Field>
              <Field label="Data ritiro prevista">
                {inp("dataRitiroPrevista", "", "date")}
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data consegna stimata">
                {inp("dataConsegnaStimata", "", "date")}
              </Field>
              <Field label="Delivery experience">
                {inp("deliveryExperience", "SIGNATURE / CONFIRMATION")}
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-base-300 hover:bg-base-200">
                <input type="checkbox" name="firmaRichiesta" checked={!!form.firmaRichiesta} onChange={onChange} className="checkbox checkbox-sm checkbox-primary" />
                <span className="text-sm">✍️ Firma richiesta</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-base-300 hover:bg-base-200">
                <input type="checkbox" name="assicurazione" checked={!!form.assicurazione} onChange={onChange} className="checkbox checkbox-sm checkbox-primary" />
                <span className="text-sm">🛡️ Assicurazione</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-base-300 hover:bg-base-200">
                <input type="checkbox" name="etichettaResoPrepagata" checked={!!form.etichettaResoPrepagata} onChange={onChange} className="checkbox checkbox-sm checkbox-primary" />
                <span className="text-sm">↩️ Etichetta reso</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-base-300 hover:bg-base-200">
                <input type="checkbox" name="carrierPickup" checked={!!form.carrierPickup} onChange={onChange} className="checkbox checkbox-sm checkbox-primary" />
                <span className="text-sm">🚐 Carrier pickup</span>
              </label>
            </div>

            <Field label="QR payload (sola lettura)">
              <textarea value={form.qrPayload || ""} readOnly rows={2} className="textarea textarea-bordered textarea-sm w-full opacity-60" />
            </Field>
          </div>
        )}

        </div>{/* end card */}
        </div>{/* end body */}

        {/* Footer */}
        <div className="modal-footer flex items-center gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400 flex-1">
            {Object.keys(errors).filter(k => k !== "_global").length > 0 &&
              <span className="text-error">⚠️ Compila i campi obbligatori (*)</span>
            }
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} disabled={loading}>Annulla</button>
          <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={loading}>
            {loading ? <span className="loading loading-spinner loading-xs" /> : isEdit ? "💾 Salva" : "➕ Crea pacco"}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />

      {/* QR sub-modal */}
      {showQR && (
        <div className="modal modal-open" style={{ zIndex: 1100 }}>
          <div className="modal-box max-w-xs max-h-[90dvh] overflow-y-auto flex flex-col items-center gap-4">
            <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" onClick={() => setShowQR(false)}>✕</button>
            <h3 className="font-bold text-base">📲 QR Etichetta</h3>
            <div ref={qrRef} className="bg-white p-4 rounded-xl border border-slate-200">
              <QRCode value={qrData} size={160} level="H" includeMargin />
            </div>
            <div className="text-center">
              <p className="font-mono text-xs font-bold text-slate-700">{form.code || "—"}</p>
              <p className="text-xs text-slate-400 mt-0.5">{form.recipientName}</p>
              {form.numeroTracking && <p className="font-mono text-[10px] text-slate-400 mt-0.5">{form.numeroTracking}</p>}
            </div>
            <div className="flex gap-2 w-full">
              <button onClick={() => {
                const canvas = qrRef.current?.querySelector("canvas");
                if (canvas) { const a = document.createElement("a"); a.href = canvas.toDataURL("image/png"); a.download = `qr-${form.code || "pacco"}.png`; a.click(); }
              }} className="btn btn-sm btn-outline flex-1">💾 PNG</button>
              <button onClick={() => setShowQR(false)} className="btn btn-sm flex-1">Chiudi</button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setShowQR(false)} />
        </div>
      )}
    </div>
  , portalTarget);
}
