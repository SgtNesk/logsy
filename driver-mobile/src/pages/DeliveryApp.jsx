import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParcels } from '../context/ParcelsContext';
import { fetchAPI } from '../utils/api';
import QrScanner from '../components/QrScanner';

const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Da rendere', RETURNED:'Reso',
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
  { key:'done', label:'Chiuse'   },
];

function filterParcels(parcels, filter) {
  const done = ['DELIVERED','RETURNED','ARCHIVED'];
  if (filter === 'todo') return parcels.filter(p => !done.includes(p.status));
  if (filter === 'done') return parcels.filter(p =>  done.includes(p.status));
  return parcels;
}

export default function DeliveryApp() {
  const { parcels: rawParcels, loadError, loading: ctxLoading, fetchParcels: ctxFetch } = useParcels();
  const [filter, setFilter]       = useState('todo');
  const [onlineStatus, setOnline] = useState(navigator.onLine);

  // Sort parcels by status priority then route order
  const parcels = [...rawParcels].sort((a, b) => {
    const pa = STATUS_PRIORITY[a.status] ?? 9;
    const pb = STATUS_PRIORITY[b.status] ?? 9;
    if (pa !== pb) return pa - pb;
    return (a.routeOrder ?? 99) - (b.routeOrder ?? 99);
  });
  const loading = ctxLoading;

  // ── QR scanner ──────────────────────────────────────────────────────────
  const [scanMode, setScanMode]   = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState('');
  const scanRef = useRef(null);

  // ── Vehicle QR scanner ─────────────────────────────────────────────────
  const [vehicleScanMode, setVehicleScanMode] = useState(false);
  const [vehiclePlateInput, setVehiclePlateInput] = useState('');
  const [vehicleScanError, setVehicleScanError]   = useState('');
  const [vehicleScanSuccess, setVehicleScanSuccess] = useState('');
  const [vehicleAssigning, setVehicleAssigning] = useState(false);
  const vehicleScanRef = useRef(null);

  const navigate    = useNavigate();
  const driverName  = localStorage.getItem('userName') || 'Driver';

  const fetchParcels = useCallback(() => ctxFetch(true), [ctxFetch]);

  useEffect(() => {
    const onOnline  = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online',  onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online',  onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleScanResult = (code) => {
    const found = parcels.find(p => p.code === code.toUpperCase() || p.numeroTracking === code.toUpperCase());
    if (found) {
      navigate(`/delivery/${found.id}`);
      setScanMode(false);
    } else {
      // If not found, keep scanner open with error
      setScanError('❌ Codice non trovato');
      setTimeout(() => setScanError(''), 2000);
    }
  };

  const handleVehicleScanResult = async (plate) => {
    plate = plate.trim().toUpperCase();
    if (!plate || !activeRoute) return;
    setVehicleAssigning(true); setVehicleScanError(''); setVehicleScanSuccess('');
    try {
      const r = await fetchAPI(`/api/routes/${activeRoute.id}/assign-vehicle`, {
        method: 'POST',
        body: JSON.stringify({ vehiclePlate: plate }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Errore assegnazione veicolo');
      setVehicleScanSuccess(`✅ Veicolo ${data.vehicle?.plate || plate} preso in carico!`);
      setTimeout(() => {
        setVehicleScanMode(false); setVehicleScanSuccess('');
        fetchParcels();
      }, 1500);
    } catch (err) {
      setVehicleScanError(`❌ ${err.message}`);
      setTimeout(() => setVehicleScanError(''), 3000);
    } finally {
      setVehicleAssigning(false);
    }
  };

  const visible   = filterParcels(parcels, filter);
  const completed = filterParcels(parcels, 'done').length;
  const total     = parcels.length;
  const todoCount = parcels.filter(p => !['DELIVERED','RETURNED','ARCHIVED'].includes(p.status)).length;

  // Prossima fermata attiva
  const nextParcel = parcels.find(p => ['IN_TRANSIT','PICKED_UP','ASSIGNED'].includes(p.status));

  const activeRoute = nextParcel?.waybill?.route || null;
  const needsVehicleScan = activeRoute && !activeRoute.vehicleId;

  if (loadError) return (
    <main className="min-h-screen bg-slate-50 px-5 pt-24">
      <h1 className="text-2xl font-bold text-slate-900">Le tue consegne</h1>
      <div role="alert" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
        <h2 className="font-bold">Elenco non aggiornato</h2>
        <p className="mt-2 text-sm leading-6">Non è stato possibile verificare le tue consegne. Controlla la connessione e riprova prima di chiudere il giro.</p>
      </div>
      <button type="button" disabled={loading} onClick={fetchParcels}
        className="mt-5 w-full rounded-xl bg-blue-700 py-3.5 font-semibold text-white disabled:opacity-60">
        {loading ? 'Aggiornamento…' : 'Riprova'}
      </button>
    </main>
  );

  return (
    <div className="min-h-screen bg-surface-2 pb-safe">

      {/* ── QR Scan overlay (real camera) ──────────────────────────── */}
      {scanMode && (
        <QrScanner
          title="Scansiona pacco"
          subtitle="Inquadra il QR sull'etichetta o inserisci il codice"
          placeholder="PKG-XXXXXX"
          accentColor="bg-primary"
          onResult={handleScanResult}
          onClose={() => setScanMode(false)}
        />
      )}

      {/* ── Vehicle QR Scan overlay (real camera) ───────────────────── */}
      {vehicleScanMode && (
        <QrScanner
          title="Scansiona veicolo"
          subtitle="Inquadra il QR sulla targa o inserisci la targa del furgone"
          placeholder="AB 123 CD"
          accentColor="bg-amber-500"
          onResult={handleVehicleScanResult}
          onClose={() => setVehicleScanMode(false)}
        />
      )}

      {/* ── Header ──────────────────────────────────────────────────── */}
      <header className="bg-white px-4 pt-16 pb-4 shadow-sm border-b border-slate-200">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-slate-500 text-sm">Ciao, {driverName} 👋</p>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              {activeRoute?.name || 'Le tue consegne'}
            </h1>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2.5 h-2.5 rounded-full ${onlineStatus ? 'bg-green-400 animate-pulse-slow' : 'bg-red-500'}`} />
            <span className="text-xs text-slate-500">{onlineStatus ? 'Online' : 'Offline'}</span>
          </div>
        </div>

        {/* Stats rapido */}
        <div className="mt-3 flex gap-3">
          <div className="flex-1 bg-slate-100 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-amber-700">{todoCount}</p>
            <p className="text-[10px] text-slate-500">Da fare</p>
          </div>
          <div className="flex-1 bg-slate-100 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-emerald-700">{completed}</p>
            <p className="text-[10px] text-slate-500">Chiuse</p>
          </div>
          <div className="flex-1 bg-slate-100 rounded-xl px-3 py-2 text-center">
            <p className="text-lg font-bold text-slate-900">{total}</p>
            <p className="text-[10px] text-slate-500">Totali</p>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-3">
          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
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
          className="mx-4 mt-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4 cursor-pointer active:scale-[.98] transition-transform"
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            <p className="text-xs text-blue-700 font-semibold uppercase tracking-wider">Prossima fermata</p>
            {nextParcel.routeOrder && <span className="ml-auto text-xs text-slate-500">Stop #{nextParcel.routeOrder}</span>}
          </div>
          <p className="font-bold text-slate-900">{nextParcel.recipientName}</p>
          <p className="text-sm text-slate-600 mt-0.5">📍 {nextParcel.recipientAddress}, {nextParcel.recipientCity}</p>
          <div className="mt-3 flex gap-2">
            <a
              href={`https://www.google.com/maps/search/${encodeURIComponent(`${nextParcel.recipientAddress}, ${nextParcel.recipientCity}`)}`}
              target="_blank" rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-1 text-center py-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-xl text-sm font-semibold transition"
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

      {/* ── Vehicle assignment banner ─────────────────────────────── */}
      {needsVehicleScan && (
        <div className="mx-4 mt-4 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-300 rounded-2xl p-4 animate-fade-in">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <p className="text-xs text-amber-700 font-semibold uppercase tracking-wider">Veicolo richiesto</p>
          </div>
          <p className="font-bold text-slate-900 text-sm">Scansiona il QR del furgone prima di iniziare</p>
          <p className="text-xs text-slate-600 mt-1">Prendi in carico un veicolo per poter avviare la rotta</p>
          <button
            onClick={() => { setVehicleScanMode(true); setVehiclePlateInput(''); setVehicleScanError(''); }}
            className="mt-3 w-full py-3 bg-amber-500 hover:bg-amber-600 active:scale-[.98] text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-amber-500/30"
          >
            🚐 Scansiona veicolo
          </button>
        </div>
      )}

      {/* Vehicle assigned info */}
      {activeRoute?.vehicle && (
        <div className="mx-4 mt-3 bg-green-50 border border-green-200 rounded-xl px-4 py-2.5 flex items-center gap-3 animate-fade-in">
          <span className="text-lg">🚐</span>
          <div>
            <p className="text-xs text-green-700 font-semibold">{activeRoute.vehicle.model}</p>
            <p className="text-xs text-green-600 font-mono">{activeRoute.vehicle.plate}</p>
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
        <button aria-label="Aggiorna elenco" onClick={fetchParcels} className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-3 rounded-2xl text-sm">↻</button>
      </div>

      {/* ── Filter tabs ─────────────────────────────────────────────── */}
      <div className="flex gap-2 px-4 py-3">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              filter === f.key ? 'bg-primary text-white shadow-lg shadow-blue-500/30' : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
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
              {!total ? 'Nessuna consegna assegnata' : filter === 'done' ? 'Nessuna consegna chiusa' : 'Non ci sono altre consegne da gestire'}
            </p>
          </div>
        ) : visible.map((parcel, idx) => {
          const isActive = ['IN_TRANSIT','PICKED_UP'].includes(parcel.status);
          const isDone   = ['DELIVERED','RETURNED','ARCHIVED'].includes(parcel.status);
          return (
            <div
              key={parcel.id}
              onClick={() => navigate(`/delivery/${parcel.id}`)}
              className={`bg-white border border-slate-200 rounded-2xl p-4 cursor-pointer transition-all active:scale-[.98] animate-fade-in ${
                isActive ? 'ring-2 ring-primary/60 shadow-lg shadow-primary/20' : ''
              } ${isDone ? 'opacity-50' : ''}`}
              style={{ animationDelay: `${idx * 30}ms` }}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_DOT[parcel.status] || 'bg-gray-500'}`} />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{parcel.recipientName}</p>
                    <p className="text-xs text-slate-500 truncate">📍 {parcel.recipientAddress}, {parcel.recipientCity}</p>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1 ml-2">
                  <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">{STATUS_LABELS[parcel.status]}</span>
                  {parcel.routeOrder && <span className="text-[10px] text-slate-500">#{parcel.routeOrder}</span>}
                </div>
              </div>
              <p className="text-xs font-mono text-slate-500 mt-2">{parcel.code}</p>
            </div>
          );
        })}
      </div>

    </div>
  );
}
