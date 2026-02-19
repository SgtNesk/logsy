// L7: Public parcel tracking page — no authentication required
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { API_URL } from "../utils/api";

const STATUS_LABELS = {
  PENDING: "In attesa",
  ASSIGNED: "Assegnato",
  PICKED_UP: "Ritirato",
  IN_TRANSIT: "In transito",
  DELIVERED: "Consegnato",
  FAILED: "Non consegnato",
  RETURNED: "Reso",
};

const STATUS_COLOR = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  ASSIGNED: "bg-blue-100 text-blue-800 border-blue-200",
  PICKED_UP: "bg-cyan-100 text-cyan-800 border-cyan-200",
  IN_TRANSIT: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-green-100 text-green-800 border-green-200",
  FAILED: "bg-red-100 text-red-800 border-red-200",
  RETURNED: "bg-gray-100 text-gray-800 border-gray-200",
};

const STEPS = ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED"];

function StepBar({ status }) {
  const idx = STEPS.indexOf(status);
  const failed = status === "FAILED" || status === "RETURNED";
  return (
    <div className="flex items-center gap-0 mb-6">
      {STEPS.map((s, i) => {
        const done = !failed && i <= idx;
        const active = !failed && i === idx;
        return (
          <div key={s} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${
                  done
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "bg-white border-gray-300 text-gray-400"
                } ${active ? "ring-4 ring-indigo-200" : ""}`}
              >
                {done ? "✓" : i + 1}
              </div>
              <span
                className={`text-xs mt-1 whitespace-nowrap ${
                  done ? "text-indigo-700 font-medium" : "text-gray-400"
                }`}
              >
                {STATUS_LABELS[s]}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1 transition-all ${
                  !failed && i < idx ? "bg-indigo-500" : "bg-gray-200"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Tracking() {
  const { code: codeParam } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeParam || "");
  const [parcel, setParcel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async (searchCode) => {
    const q = (searchCode || code).trim().toUpperCase();
    if (!q) return;
    setLoading(true);
    setError("");
    setParcel(null);
    try {
      const res = await fetch(`${API_URL ?? ""}/tracking/${encodeURIComponent(q)}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.status === 404) {
        setError("Nessun pacco trovato con questo codice.");
        return;
      }
      if (!res.ok) throw new Error("Errore del server");
      const data = await res.json();
      setParcel(data);
      navigate(`/tracking/${q}`, { replace: true });
    } catch {
      setError("Impossibile raggiungere il server. Riprova tra poco.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (codeParam) search(codeParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 to-blue-100 flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm py-4 px-6 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">
          L
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900 leading-none">Logsy</h1>
          <p className="text-xs text-gray-500">Tracciamento spedizioni</p>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-start py-10 px-4">
        {/* Search box */}
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg p-6 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-1">
            Traccia il tuo pacco
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            Inserisci il codice di tracking (es. PKG-001)
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PKG-001"
              className="flex-1 border border-gray-300 rounded-lg px-4 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button
              type="submit"
              disabled={loading || !code.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors"
            >
              {loading ? "…" : "Cerca"}
            </button>
          </form>
          {error && (
            <p className="mt-3 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {/* Result */}
        {parcel && (
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg p-6 space-y-5">
            {/* Code & status badge */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wide">Codice spedizione</p>
                <p className="text-2xl font-bold font-mono text-gray-900">{parcel.code}</p>
              </div>
              <span
                className={`mt-1 text-sm font-semibold px-3 py-1 rounded-full border ${
                  STATUS_COLOR[parcel.status] || "bg-gray-100 text-gray-700 border-gray-200"
                }`}
              >
                {STATUS_LABELS[parcel.status] || parcel.status}
              </span>
            </div>

            {/* Progress steps */}
            {parcel.status !== "RETURNED" && <StepBar status={parcel.status} />}

            {/* Tracking notes */}
            {parcel.trackingNotes && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-3 text-sm text-indigo-800">
                <span className="font-semibold">Aggiornamento: </span>
                {parcel.trackingNotes}
              </div>
            )}

            {/* Info grid */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <InfoRow label="Destinatario" value={parcel.recipientName} />
              <InfoRow
                label="Destinazione"
                value={`${parcel.recipientCity} (${parcel.recipientProvince})`}
              />
              <InfoRow label="Origine" value={parcel.senderCity} />
              <InfoRow label="Peso" value={`${parcel.weight} kg`} />
              <InfoRow label="Descrizione" value={parcel.description} span />
              {parcel.route && (
                <>
                  {parcel.route.origin && (
                    <InfoRow label="Partenza" value={parcel.route.origin} />
                  )}
                  {parcel.route.destination && (
                    <InfoRow label="Destino rotta" value={parcel.route.destination} />
                  )}
                  {parcel.route.driver && (
                    <InfoRow label="Autista" value={parcel.route.driver} />
                  )}
                </>
              )}
            </div>

            {/* Timestamps */}
            <div className="text-xs text-gray-400 border-t pt-3 space-y-0.5">
              <p>
                Creato il:{" "}
                {new Date(parcel.createdAt).toLocaleString("it-IT")}
              </p>
              <p>
                Ultimo aggiornamento:{" "}
                {new Date(parcel.updatedAt).toLocaleString("it-IT")}
              </p>
            </div>
          </div>
        )}
      </main>

      <footer className="text-center py-4 text-xs text-gray-400">
        © {new Date().getFullYear()} Logsy — Piattaforma logistica
      </footer>
    </div>
  );
}

function InfoRow({ label, value, span }) {
  return (
    <div className={span ? "col-span-2" : ""}>
      <p className="text-gray-400 text-xs uppercase tracking-wide mb-0.5">{label}</p>
      <p className="font-medium text-gray-800">{value || "—"}</p>
    </div>
  );
}
