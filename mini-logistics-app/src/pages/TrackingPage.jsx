import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { API_URL } from "../utils/api";

const STATUS_CONFIG = {
  PENDING:    { label: "In attesa",          bg: "bg-yellow-100 text-yellow-800", icon: "⏳" },
  ASSIGNED:   { label: "Assegnato",          bg: "bg-blue-100 text-blue-800",     icon: "📋" },
  PICKED_UP:  { label: "Ritirato",           bg: "bg-cyan-100 text-cyan-800",     icon: "📦" },
  IN_TRANSIT: { label: "In transito",        bg: "bg-indigo-100 text-indigo-800", icon: "🚚" },
  DELIVERED:  { label: "Consegnato",         bg: "bg-green-100 text-green-800",   icon: "✅" },
  FAILED:     { label: "Tentativo fallito",  bg: "bg-red-100 text-red-800",       icon: "❌" },
  RETURNED:   { label: "Reso",              bg: "bg-gray-100 text-gray-700",     icon: "↩️" },
};

export default function TrackingPage() {
  const { tracking } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!tracking) return;
    fetch(`${API_URL}/tracking/${encodeURIComponent(tracking)}`, {
      headers: { Accept: "application/json" },
    })
      .then(async (res) => {
        if (res.status === 404) { setNotFound(true); return; }
        const json = await res.json();
        setData(json);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [tracking]);

  const st = data ? (STATUS_CONFIG[data.status] || { label: data.status, bg: "bg-gray-100 text-gray-700", icon: "📦" }) : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-slate-900 text-white py-4 px-6 flex items-center gap-3">
        <span className="text-2xl">📦</span>
        <div>
          <h1 className="font-bold text-lg leading-tight">Logsy — Tracking</h1>
          <p className="text-slate-400 text-xs">Traccia la tua spedizione</p>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        {loading && (
          <div className="flex justify-center mt-20">
            <div className="w-10 h-10 border-4 border-slate-300 border-t-slate-700 rounded-full animate-spin" />
          </div>
        )}

        {notFound && !loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center mt-8">
            <p className="text-5xl mb-4">🔍</p>
            <h2 className="text-xl font-bold text-slate-800 mb-2">Spedizione non trovata</h2>
            <p className="text-slate-500 text-sm">Il codice <span className="font-mono font-bold">{tracking}</span> non corrisponde a nessuna spedizione.</p>
            <Link to="/" className="mt-6 inline-block text-sm text-indigo-600 hover:underline">← Torna alla home</Link>
          </div>
        )}

        {data && !loading && (
          <div className="space-y-4">
            {/* Status card */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">Codice spedizione</p>
                  <p className="font-mono font-bold text-slate-900 text-lg">{data.code}</p>
                  {data.numeroTracking && <p className="font-mono text-sm text-slate-500">{data.numeroTracking}</p>}
                  {data.ordineId && <p className="text-xs text-slate-400">{data.ordineId}</p>}
                </div>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ${st.bg}`}>
                  {st.icon} {st.label}
                </span>
              </div>

              {data.dataConsegnaStimata && (
                <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
                  <span>📅</span>
                  <span>Consegna stimata: <strong>{new Date(data.dataConsegnaStimata).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}</strong></span>
                </div>
              )}
            </div>

            {/* Destinatario */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-3">📍 Destinatario</h2>
              <p className="font-medium text-slate-900">{data.recipientName}</p>
              <p className="text-slate-600 text-sm">{data.recipientAddress}</p>
              <p className="text-slate-600 text-sm">{data.recipientZip} {data.recipientCity} ({data.recipientProvince})</p>
            </div>

            {/* Dettagli spedizione */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-3">📦 Dettagli pacco</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {data.corriere && <div><span className="text-slate-500">Corriere</span><p className="font-medium">{data.corriere}</p></div>}
                {data.servizioSpedizione && <div><span className="text-slate-500">Servizio</span><p className="font-medium">{data.servizioSpedizione}</p></div>}
                {data.weight && <div><span className="text-slate-500">Peso</span><p className="font-medium">{data.weight} {data.unitaPeso}</p></div>}
                {data.description && <div className="col-span-2"><span className="text-slate-500">Contenuto</span><p className="font-medium">{data.description}</p></div>}
                {data.istruzioniSpeciali && <div className="col-span-2"><span className="text-slate-500">Istruzioni</span><p className="font-medium text-amber-700">{data.istruzioniSpeciali}</p></div>}
              </div>
              {(data.firmaRichiesta || data.assicurazione || data.etichettaResoPrepagata) && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {data.firmaRichiesta && <span className="inline-flex items-center gap-1 bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-medium">✍️ Firma richiesta</span>}
                  {data.assicurazione && <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs font-medium">🛡️ Assicurato</span>}
                  {data.etichettaResoPrepagata && <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-xs font-medium">↩️ Reso prepagato</span>}
                </div>
              )}
            </div>

            {/* Storico movimenti */}
            {data.auditLogs && data.auditLogs.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-4">🕐 Storico movimenti</h2>
                <ol className="relative border-l-2 border-slate-200 ml-2 space-y-4">
                  {data.auditLogs.map((log, idx) => {
                    const logSt = STATUS_CONFIG[log.newStatus] || { icon: "📝", bg: "bg-slate-100 text-slate-700" };
                    return (
                      <li key={idx} className="ml-4">
                        <div className={`absolute -left-2 flex items-center justify-center w-4 h-4 rounded-full ${idx === 0 ? "bg-slate-800" : "bg-slate-300"}`} />
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${logSt.bg}`}>{logSt.icon} {logSt.label || log.newStatus}</span>
                            {log.note && <p className="text-xs text-slate-500 mt-0.5">{log.note}</p>}
                          </div>
                          <time className="text-xs text-slate-400 whitespace-nowrap">
                            {new Date(log.changedAt).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          </time>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        Powered by <strong className="text-slate-600">Logsy</strong> — Sistema di gestione spedizioni
      </footer>
    </div>
  );
}
