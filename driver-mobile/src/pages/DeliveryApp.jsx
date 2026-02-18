import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';
import { initSocket, getSocket } from '../utils/socket';
import BottomNav from '../components/BottomNav';

const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};
const STATUS_DOT = {
  PENDING:'bg-yellow-400', ASSIGNED:'bg-violet-400', PICKED_UP:'bg-orange-400',
  IN_TRANSIT:'bg-blue-400 animate-pulse', DELIVERED:'bg-green-400', FAILED:'bg-red-500', RETURNED:'bg-gray-500',
};
const ACTION_BTN = {
  ASSIGNED:  { label:'📦 Ritiro dal magazzino', color:'bg-violet-600 hover:bg-violet-700' },
  PICKED_UP: { label:'🚗 Inizia trasporto',      color:'bg-orange-600 hover:bg-orange-700' },
  IN_TRANSIT:{ label:'✅ Consegna',              color:'bg-blue-600 hover:bg-blue-700'    },
};

const FILTERS = [
  { key:'all',       label:'Tutte'      },
  { key:'todo',      label:'Da fare'    },
  { key:'done',      label:'Completate' },
];

function filterParcels(parcels, filter) {
  if (filter === 'todo')  return parcels.filter(p => !['DELIVERED','RETURNED','FAILED'].includes(p.status));
  if (filter === 'done')  return parcels.filter(p => ['DELIVERED','RETURNED','FAILED'].includes(p.status));
  return parcels;
}

export default function DeliveryApp() {
  const [parcels, setParcels]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState('all');
  const [onlineStatus, setOnline] = useState(navigator.onLine);

  // ── Work timer ──────────────────────────────────────────────────────────
  const [workStartTime, setWorkStartTime] = useState(() => {
    const saved = localStorage.getItem('workStartTime');
    return saved ? parseInt(saved) : null;
  });
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef(null);

  const startWork = () => {
    const now = Date.now();
    localStorage.setItem('workStartTime', now);
    setWorkStartTime(now);
  };
  const stopWork = () => {
    localStorage.removeItem('workStartTime');
    setWorkStartTime(null);
    setElapsed(0);
  };
  const formatElapsed = (ms) => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  };

  useEffect(() => {
    if (workStartTime) {
      timerRef.current = setInterval(() => setElapsed(Date.now() - workStartTime), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [workStartTime]);

  // ── QR / barcode scanner ────────────────────────────────────────────────
  const [scanMode, setScanMode] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const scanInputRef = useRef(null);

  const handleScanSubmit = (e) => {
    e.preventDefault();
    const code = scanInput.trim().toUpperCase();
    if (!code) return;
    // Cerca il pacco corrispondente
    const found = parcels.find(p => p.code === code);
    if (found) {
      navigate(`/delivery/${found.id}`);
      setScanMode(false);
      setScanInput('');
    } else {
      setScanInput('');
      // Feedback visivo breve
      if (scanInputRef.current) {
        scanInputRef.current.placeholder = '❌ Non trovato. Scansiona di nuovo…';
        setTimeout(() => { if (scanInputRef.current) scanInputRef.current.placeholder = 'Scansiona o digita codice…'; }, 2000);
      }
    }
  };

  const navigate = useNavigate();

  const driverName = localStorage.getItem('userName') || 'Driver';

  const fetchParcels = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetchAPI('/api/parcels/my-deliveries');
      const d = await r.json();
      setParcels(d.parcels || []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    initSocket();
    fetchParcels();
    const handleOnline  = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online',  handleOnline);
    window.addEventListener('offline', handleOffline);

    const socket = getSocket();
    socket?.on('parcelUpdated', fetchParcels);

    return () => {
      window.removeEventListener('online',  handleOnline);
      window.removeEventListener('offline', handleOffline);
      socket?.off('parcelUpdated', fetchParcels);
    };
  }, []);

  const visible   = filterParcels(parcels, filter);
  const completed = parcels.filter(p => p.status === 'DELIVERED').length;
  const total     = parcels.length;

  // Dati rotta corrente (prima rotta con pacchi ASSIGNED o IN_TRANSIT)
  const activeRoute = parcels.find(p => p.waybill?.route)?.waybill?.route || null;
  const routeName = activeRoute?.name || null;

  return (
    <div className="min-h-screen bg-surface-2 pb-safe">
      {/* QR Scan overlay */}
      {scanMode && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur z-50 flex flex-col items-center justify-center px-6 gap-6">
          <p className="text-white text-lg font-bold">📷 Scansiona QR pacco</p>
          <p className="text-slate-400 text-sm text-center">Punta la fotocamera al QR code sull'etichetta, oppure digita il codice</p>
          <form onSubmit={handleScanSubmit} className="w-full max-w-sm flex flex-col gap-3">
            <input
              ref={scanInputRef}
              type="text"
              value={scanInput}
              onChange={e => setScanInput(e.target.value.toUpperCase())}
              placeholder="Scansiona o digita codice…"
              autoFocus
              className="w-full bg-surface border border-surface-3 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-center font-mono text-xl tracking-widest focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <button type="submit" className="w-full py-3 bg-primary rounded-xl text-white font-bold text-base">
              Apri pacco ↗
            </button>
          </form>
          <button onClick={() => { setScanMode(false); setScanInput(''); }} className="text-slate-400 text-sm underline">
            Annulla
          </button>
        </div>
      )}

      {/* Header */}
      <header className="bg-surface px-4 pt-10 pb-4 shadow-lg">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-slate-400 text-sm">Ciao, {driverName} 👋</p>
            <h1 className="text-xl font-bold text-white mt-0.5">Le tue consegne</h1>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2.5 h-2.5 rounded-full ${onlineStatus ? 'bg-green-400 animate-pulse-slow' : 'bg-red-500'}`} />
            <span className="text-xs text-slate-400">{onlineStatus ? 'Online' : 'Offline'}</span>
          </div>
        </div>

        {/* Rotta assegnata */}
        {routeName && (
          <div className="mt-3 bg-indigo-900/50 border border-indigo-700 rounded-xl px-3 py-2 flex items-center gap-2">
            <span className="text-indigo-300 text-lg">🗺️</span>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-indigo-400 font-semibold uppercase tracking-wide">Rotta attiva</p>
              <p className="text-white text-sm font-bold truncate">{routeName}</p>
            </div>
          </div>
        )}

        {/* Work timer */}
        <div className="mt-3 flex items-center gap-3">
          {workStartTime ? (
            <div className="flex items-center gap-3 flex-1 bg-green-900/40 border border-green-700/60 rounded-xl px-3 py-2">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-green-300 text-sm font-mono font-bold flex-1">{formatElapsed(elapsed)}</span>
              <button onClick={stopWork} className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-0.5 rounded border border-red-800 hover:border-red-600 transition">
                Fine turno
              </button>
            </div>
          ) : (
            <button
              onClick={startWork}
              className="flex-1 bg-green-600 hover:bg-green-700 active:scale-95 text-white text-sm font-bold py-2 rounded-xl transition-all"
            >
              ▶ Avvia turno
            </button>
          )}
          <button
            onClick={() => { setScanMode(true); setScanInput(''); }}
            className="bg-surface-3 hover:bg-slate-600 text-white px-4 py-2 rounded-xl text-sm font-bold transition"
            title="Scansiona QR pacco"
          >
            📷 Scan
          </button>
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-400 mb-1.5">
            <span>{completed} consegnate</span>
            <span>{total - completed} rimanenti</span>
          </div>
          <div className="w-full bg-surface-3 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-500 to-emerald-400 h-full rounded-full transition-all duration-700"
              style={{ width: `${total ? (completed / total) * 100 : 0}%` }}
            />
          </div>
          <p className="text-right text-xs text-slate-500 mt-1">{total ? Math.round((completed/total)*100) : 0}% completato</p>
        </div>
      </header>

      {/* Filter tabs */}
      <div className="flex gap-2 px-4 py-3 overflow-x-auto scrollbar-none">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              filter === f.key
                ? 'bg-primary text-white shadow-lg shadow-blue-500/30'
                : 'bg-surface text-slate-400 hover:text-white'
            }`}
          >{f.label}</button>
        ))}
        <button onClick={fetchParcels} className="ml-auto px-3 py-1.5 rounded-full bg-surface text-slate-400 hover:text-white text-sm">
          ↻
        </button>
      </div>

      {/* List */}
      <div className="px-4 space-y-3 pb-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">📭</p>
            <p className="text-slate-400">Nessuna consegna {filter === 'todo' ? 'da fare' : filter === 'done' ? 'completata' : ''}</p>
          </div>
        ) : (
          visible.map((parcel, idx) => {
            const action = ACTION_BTN[parcel.status];
            const done   = ['DELIVERED','RETURNED','FAILED'].includes(parcel.status);
            return (
              <div
                key={parcel.id}
                className={`bg-surface rounded-2xl overflow-hidden shadow-lg transition-all animate-fade-in ${done ? 'opacity-60' : ''}`}
                style={{ animationDelay: `${idx * 40}ms` }}
              >
                <div
                  className="p-4 cursor-pointer"
                  onClick={() => navigate(`/delivery/${parcel.id}`)}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full mt-0.5 ${STATUS_DOT[parcel.status] || 'bg-gray-500'}`} />
                      <span className="font-bold text-white text-sm">#{parcel.code}</span>
                    </div>
                    <span className="text-xs text-slate-400 bg-surface-3 px-2 py-0.5 rounded-full">
                      {STATUS_LABELS[parcel.status]}
                    </span>
                  </div>

                  <p className="font-semibold text-white">{parcel.recipientName}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    📍 {parcel.recipientAddress}, {parcel.recipientCity}
                  </p>
                  {parcel.routeOrder && (
                    <p className="text-xs text-slate-500 mt-0.5">Stop #{parcel.routeOrder}</p>
                  )}
                </div>

                {action && (
                  <button
                    onClick={(e) => { e.stopPropagation(); navigate(`/delivery/${parcel.id}`); }}
                    className={`w-full py-3 text-white text-sm font-bold transition-colors ${action.color} border-t border-black/20`}
                  >
                    {action.label}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {!onlineStatus && (
        <div className="fixed bottom-20 left-4 right-4 bg-orange-500/90 backdrop-blur text-white px-4 py-2 rounded-xl text-center text-sm font-semibold shadow-xl">
          📡 Offline — le modifiche saranno sincronizzate
        </div>
      )}

      <BottomNav />
    </div>
  );
}
