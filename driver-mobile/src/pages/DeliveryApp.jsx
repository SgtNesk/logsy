import { useState, useEffect, useCallback } from 'react';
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

  return (
    <div className="min-h-screen bg-surface-2 pb-safe">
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
