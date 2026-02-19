import { useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { bulkCreateParcels } from "../utils/parcel";

const CSV_HEADERS = [
  "description","weight","unitaPeso","quantity","dimensions",
  "senderName","senderPhone","senderEmail","senderAddress","senderCity","senderProvince","senderZip",
  "recipientName","recipientPhone","recipientEmail","recipientAddress","recipientCity","recipientProvince","recipientZip",
  "corriere","servizioSpedizione","numeroTracking","ordineId","tipoContenuto","valoreDichiarato",
  "istruzioniSpeciali","routeOrder",
];

const REQUIRED_FIELDS = [
  "description",
  "weight",
  "senderName",
  "senderPhone",
  "senderAddress",
  "senderCity",
  "senderProvince",
  "senderZip",
  "recipientName",
  "recipientPhone",
  "recipientAddress",
  "recipientCity",
  "recipientProvince",
  "recipientZip",
];

function parseCsvLine(line) {
  const vals = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { inQ = !inQ; }
    else if (c === "," && !inQ) { vals.push(cur.trim()); cur = ""; }
    else { cur += c; }
  }
  vals.push(cur.trim());
  return vals;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/^"|"$/g, ""));
  const rows = lines.slice(1).map(line => {
    const vals = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
    return obj;
  });
  return { headers, rows };
}

function downloadTemplate() {
  const example = [
    "Scarpe da calcio,1.5,KG,1,30x20x10,Mario Rossi,+393401234567,mario@mail.it,Via Roma 1,Milano,MI,20100,Luigi Verdi,+393290000000,luigi@mail.it,Via Napoli 22,Roma,RM,00100,LOGSY,standard,,,abbigliamento,,",
  ];
  const csv = [CSV_HEADERS.join(","), ...example].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "template-importazione-pacchi.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function CSVImportModal({ onClose, onImport }) {
  const fileRef = useRef();
  const [step, setStep] = useState("upload");
  const [csvData, setCsvData] = useState(null);
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, errors: [] });

  const processFile = useCallback((file) => {
    if (!file) return;
    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      setFileError("Seleziona un file .csv valido");
      return;
    }
    setFileError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const parsed = parseCsv(e.target.result);
      if (!parsed.rows.length) {
        setFileError("Il file è vuoto o il formato non è corretto");
        return;
      }
      const missing = REQUIRED_FIELDS.filter(f => !parsed.headers.includes(f.toLowerCase()));
      if (missing.length > 0) {
        setFileError(`Colonne obbligatorie mancanti: ${missing.join(", ")}`);
        return;
      }
      setCsvData(parsed);
      setStep("preview");
    };
    reader.readAsText(file, "utf-8");
  }, []);

  const handleFileChange = (e) => processFile(e.target.files[0]);
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    processFile(e.dataTransfer.files[0]);
  }, [processFile]);

  const runImport = async () => {
    if (!csvData) return;
    setStep("importing");
    const total = csvData.rows.length;
    const errors = [];
    let done = 0;
    setProgress({ done: 0, total, errors: [] });

    const rows = csvData.rows;
    const payloads = rows.map((row) => {
      const body = {};
      CSV_HEADERS.forEach(h => { if (row[h] !== undefined && row[h] !== "") body[h] = row[h]; });
      if (body.weight)           body.weight = parseFloat(body.weight) || 0;
      if (body.quantity)         body.quantity = parseInt(body.quantity) || 1;
      if (body.routeOrder)       body.routeOrder = parseInt(body.routeOrder) || null;
      if (body.valoreDichiarato) body.valoreDichiarato = parseFloat(body.valoreDichiarato) || 0;
      return body;
    });

    const CHUNK_SIZE = 100;
    const PAUSE_MS = 300;

    for (let i = 0; i < payloads.length; i += CHUNK_SIZE) {
      const chunk = payloads.slice(i, i + CHUNK_SIZE);
      try {
        const result = await bulkCreateParcels(chunk);
        if (Array.isArray(result.errors) && result.errors.length > 0) {
          result.errors.forEach((e) => {
            const rowIndex = i + (e.index ?? 0);
            const label = rows[rowIndex]?.description || `Riga ${rowIndex + 1}`;
            errors.push({ row: label, msg: e.message || "Errore import" });
          });
        }
      } catch (err) {
        errors.push({ row: `Chunk ${Math.floor(i / CHUNK_SIZE) + 1}`, msg: err.message });
      }

      done += chunk.length;
      setProgress({ done, total, errors: [...errors] });

      if (i + CHUNK_SIZE < payloads.length) {
        await new Promise(r => setTimeout(r, PAUSE_MS));
      }
    }

    setStep("done");
    if (typeof onImport === "function") onImport();
  };

  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const previewRows = csvData?.rows.slice(0, 3) ?? [];

  const portalTarget = document.getElementById("modals") || document.body;

  return createPortal(
    <div className="modal modal-open" style={{ zIndex: 1000 }}>
      <div className="modal-box max-w-2xl w-full max-h-[90vh] flex flex-col !p-0 overflow-hidden">

        {/* Header */}
        <div className="modal-header">
          <h3 className="font-bold text-lg">📥 Importa pacchi da CSV</h3>
          <button className="btn btn-sm btn-circle btn-ghost" onClick={onClose}>✕</button>
        </div>

        {/* Body — scrollable */}
        <div className="px-6 py-5 flex-1 overflow-y-auto flex flex-col gap-4">

        {/* Step: upload */}
        {step === "upload" && (
          <div className="flex flex-col gap-4 flex-1">
            <div
              className={`border-2 border-dashed rounded-xl p-10 flex flex-col items-center gap-3 cursor-pointer transition-colors ${
                dragging ? "border-primary bg-primary/5" : "border-base-300 hover:border-primary/50"
              }`}
              onDrop={handleDrop}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onClick={() => fileRef.current?.click()}
            >
              <span className="text-4xl">📂</span>
              <p className="font-medium">Trascina il file CSV qui</p>
              <p className="text-sm text-slate-400">o clicca per selezionare</p>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
            </div>
            {fileError && (
              <div className="alert alert-error gap-2 py-2 text-sm"><span>⚠️</span>{fileError}</div>
            )}
            <div className="bg-base-200 rounded-xl p-4 text-sm">
              <p className="font-semibold mb-1 text-xs uppercase tracking-widest text-slate-400">Formato richiesto</p>
              <p className="text-xs text-slate-400 mb-2">
                Prima riga = intestazioni. Campi obbligatori: <strong>description, weight, recipientName, recipientAddress, recipientCity</strong>.
              </p>
              <button onClick={downloadTemplate} className="btn btn-xs btn-outline">⬇️ Scarica template CSV</button>
            </div>
          </div>
        )}

        {/* Step: preview */}
        {step === "preview" && csvData && (
          <div className="flex flex-col gap-3 flex-1 overflow-hidden">
            <div className="flex items-center gap-2 text-sm">
              <span className="badge badge-success badge-outline">{csvData.rows.length} righe trovate</span>
              <span className="text-slate-400">— anteprima prime {Math.min(3, csvData.rows.length)}</span>
            </div>
            <div className="overflow-auto flex-1 rounded-xl border border-base-300">
              <table className="table table-xs table-pin-rows">
                <thead>
                  <tr>
                    {csvData.headers.slice(0, 8).map(h => (
                      <th key={h} className="bg-base-200 normal-case font-mono text-xs">{h}</th>
                    ))}
                    {csvData.headers.length > 8 && <th className="bg-base-200 text-slate-400">…+{csvData.headers.length - 8}</th>}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, i) => (
                    <tr key={i}>
                      {csvData.headers.slice(0, 8).map(h => (
                        <td key={h} className="max-w-[120px] truncate text-xs">{row[h] || <span className="text-slate-500">—</span>}</td>
                      ))}
                      {csvData.headers.length > 8 && <td className="text-slate-500 text-xs">…</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Step: importing */}
        {step === "importing" && (
          <div className="flex flex-col gap-4 items-center py-8 flex-1">
            <span className="loading loading-spinner loading-lg text-primary" />
            <p className="font-medium">Importazione in corso…</p>
            <p className="text-sm text-slate-400">{progress.done} / {progress.total} pacchi elaborati</p>
            <progress className="progress progress-primary w-full max-w-xs" value={pct} max="100" />
            {progress.errors.length > 0 && (
              <div className="w-full bg-base-200 rounded-xl p-3 max-h-32 overflow-y-auto">
                {progress.errors.map((e, i) => <p key={i} className="text-xs text-error">⚠️ {e.row}: {e.msg}</p>)}
              </div>
            )}
          </div>
        )}

        {/* Step: done */}
        {step === "done" && (
          <div className="flex flex-col gap-4 items-center py-6 flex-1">
            {progress.errors.length === 0 ? (
              <>
                <span className="text-5xl">🎉</span>
                <p className="font-bold text-lg">Importazione completata!</p>
                <p className="text-sm text-slate-400">{progress.total} pacchi importati con successo</p>
              </>
            ) : (
              <>
                <span className="text-5xl">⚠️</span>
                <p className="font-bold text-lg">Importazione parziale</p>
                <div className="flex gap-4 text-sm">
                  <span className="badge badge-success">{progress.total - progress.errors.length} ok</span>
                  <span className="badge badge-error">{progress.errors.length} errori</span>
                </div>
                <div className="w-full bg-base-200 rounded-xl p-3 max-h-40 overflow-y-auto text-left">
                  {progress.errors.map((e, i) => <p key={i} className="text-xs text-error">⚠️ {e.row}: {e.msg}</p>)}
                </div>
              </>
            )}
          </div>
        )}
        </div>{/* end body */}

        {/* Footer — context-aware */}
        {(step === "preview" || step === "done" || step === "upload") && (
          <div className="modal-footer flex items-center gap-2">
            {step === "upload" && (
              <button className="btn btn-ghost btn-sm" onClick={onClose}>Annulla</button>
            )}
            {step === "preview" && (
              <>
                <button className="btn btn-ghost btn-sm" onClick={() => { setStep("upload"); setCsvData(null); }}>← Cambia file</button>
                <div className="flex-1" />
                <button className="btn btn-primary btn-sm" onClick={runImport}>✅ Importa {csvData?.rows.length} pacchi</button>
              </>
            )}
            {step === "done" && (
              <>
                <div className="flex-1" />
                <button className="btn btn-primary btn-sm" onClick={onClose}>Chiudi</button>
              </>
            )}
          </div>
        )}
      </div>
      <div className="modal-backdrop" onClick={step === "importing" ? undefined : onClose} />
    </div>
  , portalTarget);
}
