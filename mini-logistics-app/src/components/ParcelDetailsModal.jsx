import { useRef } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode.react";

const STATUS_BADGE = {
  PENDING:    "badge-warning",
  ASSIGNED:   "badge-info",
  PICKED_UP:  "badge-info",
  IN_TRANSIT: "badge-primary",
  DELIVERED:  "badge-success",
  FAILED:     "badge-error",
  RETURNED:   "badge-ghost",
};
const STATUS_LABEL = {
  PENDING:"In attesa", ASSIGNED:"Assegnato", PICKED_UP:"Ritirato",
  IN_TRANSIT:"In transito", DELIVERED:"Consegnato", FAILED:"Fallito", RETURNED:"Reso",
};

function Row({ label, value, mono }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-base-200 last:border-0">
      <span className="text-slate-400 text-xs shrink-0 w-32">{label}</span>
      <span className={`text-sm text-right flex-1 ${mono ? "font-mono text-xs" : "font-medium"}`}>{value}</span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="mb-4">
      <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">{title}</p>
      <div className="bg-base-200 rounded-xl px-4 py-1">{children}</div>
    </div>
  );
}

export default function ParcelDetailsModal({ parcel, onClose }) {
  const qrRef = useRef();

  const downloadQR = () => {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `qr-${parcel.code}.png`;
    a.click();
  };

  const handlePrint = () => window.print();

  const qrData = JSON.stringify({
    parcelId: parcel.id,
    indirizzo: parcel.recipientAddress,
    sequenza: parcel.routeOrder || "1",
  });

  const portalTarget = document.getElementById("modals") || document.body;

  return createPortal(
    <div className="modal modal-open" style={{ zIndex: 1000 }}>
      <div className="modal-box max-w-2xl w-full max-h-[92vh] flex flex-col !p-0 overflow-hidden print:shadow-none print:max-w-full print:rounded-none">

        {/* Header */}
        <div className="modal-header print:hidden">
          <div>
            <h3 className="font-bold text-xl">📄 Lettera di Vettura</h3>
            <p className="text-xs font-mono text-slate-400 mt-0.5">{parcel.code}</p>
          </div>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
        </div>

        {/* Print header */}
        <div className="hidden print:block mb-4 border-b pb-4">
          <h2 className="text-2xl font-bold">Logsy — Lettera di Vettura</h2>
          <p className="font-mono text-sm mt-1">{parcel.code}</p>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-6 py-5">

          {/* Status + date */}
          <div className="flex items-center gap-3 mb-4">
            <span className={`badge badge-lg ${STATUS_BADGE[parcel.status] || "badge-ghost"}`}>
              {STATUS_LABEL[parcel.status] || parcel.status}
            </span>
            {parcel.corriere && parcel.corriere !== "LOGSY" && (
              <span className="badge badge-outline badge-sm">{parcel.corriere}</span>
            )}
            <span className="text-xs text-slate-400 ml-auto">
              Creato {new Date(parcel.createdAt).toLocaleDateString("it-IT", { day:"2-digit", month:"short", year:"numeric" })}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Left column */}
            <div>
              <Section title="Dettagli pacco">
                <Row label="Descrizione"       value={parcel.description} />
                <Row label="Peso"              value={`${parcel.weight} ${parcel.unitaPeso || "KG"}`} />
                <Row label="Quantità"          value={parcel.quantity} />
                <Row label="Dimensioni"        value={parcel.dimensions} />
                <Row label="Tipo contenuto"    value={parcel.tipoContenuto} />
                <Row label="Valore dichiarato" value={parcel.valoreDichiarato ? `€ ${parcel.valoreDichiarato}` : null} />
              </Section>

              <Section title="Spedizione">
                <Row label="Corriere"          value={parcel.corriere} />
                <Row label="Servizio"          value={parcel.servizioSpedizione} />
                <Row label="N° Tracking"       value={parcel.numeroTracking}    mono />
                <Row label="ID Ordine"         value={parcel.ordineId}          mono />
                <Row label="Ordine rotta"      value={parcel.routeOrder} />
                <Row label="Data ritiro prev." value={parcel.dataRitiroPrevista ? new Date(parcel.dataRitiroPrevista).toLocaleDateString("it-IT") : null} />
                <Row label="Consegna stimata"  value={parcel.dataConsegnaStimata ? new Date(parcel.dataConsegnaStimata).toLocaleDateString("it-IT") : null} />
                <Row label="Consegnato il"     value={parcel.deliveredAt ? new Date(parcel.deliveredAt).toLocaleString("it-IT") : null} />
              </Section>

              <Section title="Opzioni">
                {parcel.firmaRichiesta        && <Row label="Firma richiesta"     value="✅ Sì" />}
                {parcel.assicurazione         && <Row label="Assicurazione"        value="✅ Sì" />}
                {parcel.etichettaResoPrepagata && <Row label="Etichetta reso"      value="✅ Sì" />}
                {parcel.carrierPickup         && <Row label="Carrier pickup"       value="✅ Sì" />}
                {parcel.istruzioniSpeciali    && <Row label="Istruzioni speciali"  value={parcel.istruzioniSpeciali} />}
                {parcel.trackingNotes         && <Row label="Note tracking"        value={parcel.trackingNotes} />}
              </Section>
            </div>

            {/* Right column */}
            <div>
              <Section title="📤 Mittente">
                <Row label="Nome"      value={parcel.senderName} />
                <Row label="Telefono"  value={parcel.senderPhone} />
                <Row label="Email"     value={parcel.senderEmail} />
                <Row label="Indirizzo" value={parcel.senderAddress} />
                <Row label="Città"     value={`${parcel.senderCity} (${parcel.senderProvince}) ${parcel.senderZip}`} />
                <Row label="Paese"     value={parcel.senderPaese !== "IT" ? parcel.senderPaese : null} />
              </Section>

              <Section title="📬 Destinatario">
                <Row label="Nome"      value={parcel.recipientName} />
                <Row label="Telefono"  value={parcel.recipientPhone} mono={false} />
                <Row label="Email"     value={parcel.recipientEmail} />
                <Row label="Indirizzo" value={parcel.recipientAddress} />
                <Row label="Città"     value={`${parcel.recipientCity} (${parcel.recipientProvince}) ${parcel.recipientZip}`} />
                <Row label="Paese"     value={parcel.recipientPaese !== "IT" ? parcel.recipientPaese : null} />
              </Section>

              {/* QR */}
              <div className="bg-base-200 rounded-xl p-4 flex flex-col items-center gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">QR Etichetta</p>
                <div ref={qrRef} className="bg-white p-3 rounded-lg">
                  <QRCode value={qrData} size={120} level="H" includeMargin />
                </div>
                <p className="font-mono text-xs text-slate-400 text-center">{parcel.code}</p>
                <button onClick={downloadQR} className="btn btn-xs btn-outline w-full">💾 Scarica PNG</button>
              </div>
            </div>
          </div>

          {/* Proof of delivery */}
          {(parcel.proofPhotoUrl || parcel.signatureUrl) && (
            <div className="mt-3">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">Prova di consegna</p>
              <div className="grid grid-cols-2 gap-3">
                {parcel.proofPhotoUrl && (
                  <div className="bg-base-200 rounded-xl p-2">
                    <p className="text-xs text-slate-400 mb-1">📸 Foto</p>
                    <img src={parcel.proofPhotoUrl} alt="Foto consegna" className="w-full max-h-36 object-cover rounded-lg" />
                  </div>
                )}
                {parcel.signatureUrl && (
                  <div className="bg-base-200 rounded-xl p-2">
                    <p className="text-xs text-slate-400 mb-1">✍️ Firma</p>
                    <img src={parcel.signatureUrl} alt="Firma" className="w-full max-h-36 object-contain rounded-lg bg-slate-800" />
                  </div>
                )}
              </div>
              {parcel.deliveryLocation && (
                <div className="mt-2 bg-base-200 rounded-xl px-4 py-2 text-xs text-slate-400 flex items-center gap-2">
                  <span>📍</span>
                  <span className="font-mono">
                    {parcel.deliveryLocation.latitude?.toFixed(5)}, {parcel.deliveryLocation.longitude?.toFixed(5)}
                  </span>
                  {parcel.deliveryLocation.accuracy && <span className="text-slate-500">±{Math.round(parcel.deliveryLocation.accuracy)}m</span>}
                </div>
              )}
            </div>
          )}

          {/* Audit trail */}
          {parcel.auditLogs?.length > 0 && (
            <div className="mt-3 print:hidden">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">📋 Storico modifiche</p>
              <div className="bg-base-200 rounded-xl px-4 py-2 space-y-2 max-h-40 overflow-y-auto">
                {parcel.auditLogs.map((log, i) => (
                  <div key={log.id || i} className="flex gap-2 text-xs">
                    <span className="text-slate-500 whitespace-nowrap shrink-0">{new Date(log.createdAt).toLocaleString("it-IT")}</span>
                    <span className="text-slate-400">—</span>
                    <span className="text-slate-300">
                      <strong>{log.performedByName}</strong>:{" "}
                      {log.action === "status_change"
                        ? `${log.oldValue?.status || "?"} → ${log.newValue?.status || "?"}`
                        : log.action}
                      {log.note ? ` (${log.note})` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer flex items-center gap-2 print:hidden">
          <button onClick={handlePrint} className="btn btn-outline btn-sm">🖨️ Stampa</button>
          <div className="flex-1" />
          <button onClick={onClose} className="btn btn-sm">Chiudi</button>
        </div>
      </div>
      <div className="modal-backdrop print:hidden" onClick={onClose} />
    </div>
  , portalTarget);
}
