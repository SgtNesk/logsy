import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParcels } from '../context/ParcelsContext';

function StatCard({ value, label, colorClass }) {
  return (
    <div className="bg-white rounded-2xl p-4 flex-1 text-center border border-slate-200">
      <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
      <p className="text-xs text-slate-600 mt-1">{label}</p>
    </div>
  );
}

export default function Profile() {
  const { parcels, loading } = useParcels();
  const navigate = useNavigate();

  const name    = localStorage.getItem('userName') || '';
  const surname = localStorage.getItem('userSurname') || '';
  const role    = localStorage.getItem('userRole') || 'Driver';
  const initial = (name[0] || role[0] || 'D').toUpperCase();

  // ── Work timer ────────────────────────────────────────────────────────
  const [workStartTime, setWorkStartTime] = useState(() => {
    const s = localStorage.getItem('workStartTime');
    return s ? parseInt(s) : null;
  });
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (workStartTime) {
      setElapsed(Date.now() - workStartTime);
      timerRef.current = setInterval(() => setElapsed(Date.now() - workStartTime), 1000);
    } else {
      clearInterval(timerRef.current);
      setElapsed(0);
    }
    return () => clearInterval(timerRef.current);
  }, [workStartTime]);

  const startWork = () => {
    const now = Date.now();
    localStorage.setItem('workStartTime', now);
    setWorkStartTime(now);
  };
  const stopWork = () => {
    localStorage.removeItem('workStartTime');
    setWorkStartTime(null);
  };
  const formatElapsed = (ms) => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  };

  const total      = parcels.length;
  const delivered  = parcels.filter(p => p.status === 'DELIVERED').length;
  const inProgress = parcels.filter(p => ['IN_TRANSIT','PICKED_UP'].includes(p.status)).length;
  const pending    = parcels.filter(p => ['PENDING','ASSIGNED'].includes(p.status)).length;
  const failed     = parcels.filter(p => ['FAILED','RETURNED'].includes(p.status)).length;
  const pct        = total ? Math.round((delivered / total) * 100) : 0;

  const handleLogout = () => {
    ['token','userId','userRole','userName','userSurname','workStartTime'].forEach(k => localStorage.removeItem(k));
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-safe">
      <header className="bg-white px-4 pt-10 pb-6 shadow-sm border-b border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-2xl font-bold text-white shadow-lg">
            {initial}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {name && surname ? `${name} ${surname}` : name || 'Driver'}
            </h1>
            <p className="text-sm text-slate-600 capitalize">{role}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <div className={`w-2 h-2 rounded-full ${workStartTime ? 'bg-green-400 animate-pulse' : 'bg-slate-500'}`} />
              <span className={`text-xs ${workStartTime ? 'text-green-600' : 'text-slate-500'}`}>
                {workStartTime ? 'Turno attivo' : 'Fuori turno'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="px-4 py-5 space-y-4">

        {/* ── Work timer card ───────────────────────────────────────── */}
        <div className={`rounded-2xl p-5 border transition-all ${
          workStartTime
            ? 'bg-green-50 border-green-200'
            : 'bg-white border-slate-200'
        }`}>
          <h2 className="font-bold text-slate-900 mb-3">⏱️ Turno di lavoro</h2>
          {workStartTime ? (
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-3xl font-mono font-bold text-green-700 tracking-widest">
                  {formatElapsed(elapsed)}
                </p>
                <p className="text-xs text-green-700/70 mt-1">
                  Iniziato alle {new Date(workStartTime).toLocaleTimeString('it-IT', { hour:'2-digit', minute:'2-digit' })}
                </p>
              </div>
              <button
                onClick={stopWork}
                className="px-4 py-2 bg-red-700 hover:bg-red-800 active:scale-95 text-white font-bold rounded-xl transition-all text-sm"
              >
                ⏹ Fine turno
              </button>
            </div>
          ) : (
            <div>
              <p className="text-slate-600 text-sm mb-3">Registra l'inizio del tuo turno per tracciare le ore lavorate.</p>
              <button
                onClick={startWork}
                className="w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 active:scale-95 text-white font-bold text-lg rounded-2xl transition-all shadow-lg shadow-green-900/40"
              >
                ▶ Avvia turno
              </button>
            </div>
          )}
        </div>

        {/* ── Progress ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200">
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-bold text-slate-900">Progresso</h2>
            <span className="text-2xl font-bold text-primary">{pct}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-primary to-accent h-full rounded-full transition-all duration-1000"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-xs text-slate-600 mt-2">{delivered} di {total} consegne completate</p>
        </div>

        {/* ── Stats ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard value={delivered}  label="Consegnate"   colorClass="text-green-400" />
          <StatCard value={inProgress} label="In corso"     colorClass="text-blue-400" />
          <StatCard value={pending}    label="Da fare"      colorClass="text-yellow-400" />
          <StatCard value={failed}     label="Fallite/Rese" colorClass="text-red-400" />
        </div>

        {/* ── Ultime consegne ──────────────────────────────────────── */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <h2 className="font-bold text-slate-900 mb-3">Ultime consegne</h2>
          {loading ? (
            <div className="flex justify-center py-4">
              <div className="w-6 h-6 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              {parcels.filter(p => p.status === 'DELIVERED').slice(0, 5).map(p => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-green-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-900 truncate">{p.recipientName}</p>
                    <p className="text-xs text-slate-600 truncate">{p.recipientCity}</p>
                  </div>
                  <span className="text-xs text-green-600 shrink-0">✓</span>
                </div>
              ))}
              {delivered === 0 && <p className="text-slate-600 text-sm text-center py-2">Nessuna consegna completata</p>}
            </div>
          )}
        </div>

        {/* ── App info ─────────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl p-4 text-center border border-slate-200">
          <p className="text-slate-600 text-xs">Logsy Driver App v1.0</p>
          <p className="text-slate-600 text-xs mt-0.5">© 2026 Logsy Logistics</p>
        </div>

        <button
          onClick={handleLogout}
          className="w-full py-3.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-semibold rounded-2xl transition"
        >
          Logout
        </button>
      </div>
    </div>
  );
}
