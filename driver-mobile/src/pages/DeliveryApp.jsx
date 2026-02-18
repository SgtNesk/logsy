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
  IN_TRANSIT:'bg-blue-400 animate-pulse', DELIVERED:'bg-green-400',
  FAILED:'bg-red-500', RETURNED:'bg-gray-500',
};
const STATUS_PRIORITY = { IN_TRANSIT:0, PICKED_UP:1, ASSIGNED:2, PENDING:3, DELIVERED:4, FAILED:5, RETURNED:6 };

const FILTERS = [
  { key:'all',  label:'Tutte'   },
  { key:'todo', label:'Da fare' },
  { key:'done', label:'Fatte'   },
];

function filterParcels(parcels, filter) {
  const done = ['DELIVERED','RETURNED','FAILED'];
  if (filter === 'todo') return parcels.filter(p => !done.includes(p.status));
  if (filter === 'done') return parcels.filter(p =>  done.includes(p.status));
  return parcels;
}

export default function DeliveryApp() {
  const [parcels, setParcels]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState('todo');
  const [onlineStatus, setOnline] = useState(navigator.onLine);

  // ── QR scanner ──────────────────────────────────────────────────────────
  const [scanMode, setScanMode]   = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState('');
  const scanRef = useRef(null);

  const navigate    = useNavigate();
  const driverName  = localStorage.getItem('userName') || 'Driver';

  const fetchParcels = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetchAPI('/api/parcels/my-deliveries');
      const d = await r.json();
      const list = d.parcels || [];
      list.sort((a, b) => {
        const pa = STATUS_PRIORITY[a.status] ?? 9;
        const pb = STATUS_PRIORITY[b.status] ?? 9;
        if (pa !== pb) return pa - pb;
        return (a.routeOrder ?? 99) - (b.routeOrder ?? 99);
      });
      setParcels(list);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    initSocket();
    fetchParcels();
    const onOnline  = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online',  onOnline);
    window.addEventListener('offline', onOffline);
    const socket = getSocket();
    socket?.on('parcelUpdated', fetchParcels);
    return () => {
      window.removeEventListener('online',  onOnline);
      window.removeEventListener('offline', onOffline);
      socket?.off('parcelUpdated', fetchParcels);
    };
  }, []);

  const handleScanSubmit = (e) => {
    e.preventDefault();
    const code = scanInput.trim().toUpperCase();
    if (!code) return;
    const found = parcels.find(p => p.code === code || p.numeroTracking === code);
    if (found) {
      navigate(`/delivery/${found.id}`);
      setScanMode(false); setScanInput(''); setScanError('');
    } else {
      setScanError('❌ Codice non trovato');
      setScanInput('');
      setTimeout(() => setScanError(''), 2000);
    }
  };

  const visible   = filterParcels(parcels, filter);
  const completed = parcels.filter(p => p.status === 'DELIVERED').length;
  const total     = parcels.length;
  const todoCount = parcels.filter(p => !['DELIVERED','RETURNED','FAILED'].includes(p.status)).length;

  // Prossima fermata attiva
  const nextParcel = parcels.find(p => ['IN_TRANSIT','PICKED_UP','ASSIGNED'].includes(p.status));

  const activeRoute = parcels.find(p => p.waybill?.route)?.waybill?.route || null;

  return (
    <div className="min-h-screen bg-surface-2 pb-safe">

      {/* ── QR Scan overlay ─────────────────────────────────────────── */}
      {scanMode && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur z-50 flex flex-col items-center justify-center px-6 gap-5">
          <div className="text-5xl mb-1">📷</div>
          <p className="text-white text-xl font-bold">Scansiona pacco</p>
          <p className="text-slate-400 text-sm text-center">Digita il codice o scansiona il QR sull'etichetta</p>
          <form onSubmit={handleScanSubmit} className="w-full max-w-sm flex flex-col gap-3">
            <input
              ref={scanRef}
              type="text"
              value={scanInput}
              onChange={e => { setScanInput(e.target.value.toUpperCase()); setScanError(''); }}
              placeholder="PKG-XXXXXX"
              autoFocus
              className="w-full bg-surface border-2 border-primary text-white placeholder-slate-500 rounded-2xl px-4 py-4 text-center font-mono text-2xl tracking-widest focus:outline-none"
            />
            {scanError && <p className="text-center text-red-400 font-semibold animate-fade-in">{scanError}</p>}
            <button type="submit" className="w-full py-4 bg-primary rounded-2xl text-white font-bold text-lg">
              Apri pacco ↗
            </button>
          </form>
          <button onClick={() => { setScanMode(false); setScanInput(''); setScanError(''); }} className="text-slate-400 underline text-sm mt-2">
            Annulla
          </button>
        </div>
      )}

      {/* ── Header ──────────────────────────────────────────────────── */}
      <header className="bg-surface px-4 pt-10 pb-4 shadow-lg">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-slate-400 text-sm">Ciao, {driverName} 👋</p>
            <h1 className="text-xl font-bold text-white mt-0.5">
              {activeRoute?.name || 'Le tue consegne'}
            </h1>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2.5 h-2.5 rounded-full ${onlineStatus ? 'bg-green-400 animate-pulse-slow' : 'bg-red-500'}`} />
            <span className="text-xs text-slate-400">{onlineStatus ? 'Online' : 'Offline'}</span>
          </div>
        </div>

        {/* Stats rapido */}
        <div className="mt-3 flex gap-3">
          <div className="flex-1 bg-surface-3 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-yellow-400">{todoCount}</p>
            <p className="text-[10px] text-slate-400">Da fare</p>
          </div>
          <div className="flex-1 bg-surface-3 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-green-400">{completed}</p>
            <p className="text-[10px] text-slate-400">Completate</p>
          </div>
          <div className="flex-1 bg-surface-3 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-white">{total}</p>
            <p className="text-[10px] text-slate-400">Totali</p>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-3">
          <div className="w-full bg-surface-3 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-500 to-emerald-400 h-full rounded-full transition-all duration-700"
              style={{ width: `${total ? (completed / total) * 100 : 0}%` }}
            />
          </div>
          <p className="text-right text-xs text-slate-500 mt-1">{total ? Math.round((completed / total) * 100) : 0}% completato</p>
        </div>
      </header>

      {/* ── Prossima fermata ────────────────────────────────────────── */}
      {nextParcel && (
        <div
          onClick={() => navigate(`/delivery/${nextParcel.id}`)}
          className="mx-4 mt-4 bg-gradient-to-r from-indigo-900/80 to-blue-900/80 border border-indigo-700 rounded-2xl p-4 cursor-pointer active:scale-[.98] transition-transform"
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            <p className="text-xs text-blue-300 font-semibold uppercase tracking-wider">Prossima fermata</p>
            {nextParcel.routeOrder && <span className="ml-auto text-xs text-slate-400">Stop #{nextParcel.routeOrder}</span>}
          </div>
          <p className="font-bold text-white">{nextParcel.recipientName}</p>
          <p className="text-sm text-slate-300 mt-0.5">📍 {nextParcel.recipientAddress}, {nextParcel.recipientCity}</p>
          <div className="mt-3 flex gap-2">
            <a
              href={`https://www.google.com/maps/search/${encodeURIComponent(`${nextParcel.recipientAddress}, ${nextParcel.recipientCity}`)}`}
              target="_blank" rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-1 text-center py-2 bg-blue-700/50 hover:bg-blue-700 text-blue-200 rounded-xl text-sm font-semibold transition"
            >
              🗺️ Naviga
            </a>
            <button
              onClick={e => { e.stopPropagation(); navigate(`/delivery/${nextParcel.id}`); }}
              className="flex-1 py-2 bg-primary text-white rounded-xl text-sm font-semibold"
            >
              Dettaglio →
            </button>
          </div>
        </div>
      )}

      {/* ── Action bar ──────────────────────────────────────────────── */}
      <div className="px-4 pt-3 flex gap-2">
        <button
          onClick={() => { setScanMode(true); setScanInput(''); setScanError(''); }}
          className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 active:scale-95 text-white py-3 rounded-2xl font-bold text-sm transition-all shadow-lg shadow-primary/30"
        >
          📷 Scansiona pacco
        </button>
        <button onClick={fetchParcels} className="bg-surface-3 hover:bg-slate-600 text-white px-4 py-3 rounded-2xl text-sm">↻</button>
      </div>

      {/* ── Filter tabs ─────────────────────────────────────────────── */}
      <div className="flex gap-2 px-4 py-3">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              filter === f.key ? 'bg-primary text-white shadow-lg shadow-blue-500/30' : 'bg-surface text-slate-400 hover:text-white'
            }`}
          >{f.label}</button>
        ))}
      </div>

      {/* ── Parcel list ─────────────────────────────────────────────── */}
      <div className="px-4 space-y-2.5 pb-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">{filter === 'done' ? '🎉' : '📭'}</p>
            <p className="text-slate-400">
              {filter === 'done' ? 'Nessuna consegna completata ancora' : 'Tutte le consegne completate!'}
            </p>
          </div>
        ) : visible.map((parcel, idx) => {
          const isActive = ['IN_TRANSIT','PICKED_UP'].includes(parcel.status);
          const isDone   = ['DELIVERED','RETURNED','FAILED'].includes(parcel.status);
          return (
            <div
              key={parcel.id}
              onClick={() => navigate(`/delivery/${parcel.id}`)}
              className={`bg-surface rounded-2xl p-4 cursor-pointer transition-all active:scale-[.98] animate-fade-in ${
                isActive ? 'ring-2 ring-primary/60 shadow-lg shadow-primary/20' : ''
              } ${isDone ? 'opacity-50' : ''}`}
              style={{ animationDelay: `${idx * 30}ms` }}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_DOT[parcel.status] || 'bg-gray-500'}`} />
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{parcel.recipientName}</p>
                    <p className="text-xs text-slate-400 truncate">📍 {parcel.recipientAddress}, {parcel.recipientCity}</p>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1 ml-2">
                  <span className="text-xs text-slate-400 bg-surface-3 px-2 py-0.5 rounded-full">{STATUS_LABELS[parcel.status]}</span>
                  {parcel.routeOrder && <span className="text-[10px] text-slate-500">#{parcel.routeOrder}</span>}
                </div>
              </div>
              <p className="text-xs font-mono text-slate-500 mt-2">{parcel.code}</p>
            </div>
          );
        })}
      </div>

      <BottomNav />
    </div>
  );
}
