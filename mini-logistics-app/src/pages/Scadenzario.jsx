import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL, getAuthHeaders } from '../utils/api';
import Layout from '../components/Layout';

const TYPE_ICONS = { vehicle: '🚛', employee: '👤' };

export default function Scadenzario() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [total, setTotal]   = useState(0);
  const [days, setDays]     = useState(30);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState('');
  const [notifiedCount, setNotifiedCount] = useState(null);

  useEffect(() => { fetchAlerts(); }, [days]);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/doc-expiry?days=${days}`, { headers: getAuthHeaders() });
      if (!r.ok) throw new Error('Errore');
      const d = await r.json();
      setAlerts(d.alerts || []);
      setTotal(d.total || 0);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const triggerCheck = async () => {
    setChecking(true); setCheckMsg('');
    try {
      const r = await fetch(`${API_URL}/api/doc-expiry/check`, { method: 'POST', headers: getAuthHeaders() });
      const d = await r.json();
      setNotifiedCount(d.notified);
      setCheckMsg(`✅ Notifiche inviate: ${d.notified}`);
      await fetchAlerts();
    } catch { setCheckMsg('❌ Errore invio notifiche'); }
    setChecking(false);
  };

  const urgencyBadge = (daysLeft, expired) => {
    if (expired) return <span className="badge badge-error badge-sm">SCADUTO</span>;
    if (daysLeft <= 7)  return <span className="badge badge-warning badge-sm">⚠️ {daysLeft}g</span>;
    return <span className="badge badge-sm">{daysLeft}g</span>;
  };

  const urgencyAccent = (daysLeft, expired) => {
    if (expired)      return "border-error";
    if (daysLeft <= 7) return "border-warning";
    if (daysLeft <= 15) return "border-orange-300";
    return "border-info";
  };

  return (
    <Layout>
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold">📅 Scadenzario Documenti</h1>
          <p className="text-slate-400 text-sm mt-0.5">Documenti veicoli e dipendenti in scadenza</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={days} onChange={e => setDays(Number(e.target.value))} className="select select-bordered select-sm">
            <option value={7}>Prossimi 7 giorni</option>
            <option value={15}>Prossimi 15 giorni</option>
            <option value={30}>Prossimi 30 giorni</option>
            <option value={60}>Prossimi 60 giorni</option>
            <option value={90}>Prossimi 90 giorni</option>
          </select>
          <button onClick={triggerCheck} disabled={checking} className="btn btn-sm btn-warning">
            {checking ? <span className="loading loading-spinner loading-xs" /> : "🔔"} Invia notifiche
          </button>
        </div>
      </div>

      {checkMsg && (
        <div className={`alert mb-4 text-sm ${checkMsg.startsWith('✅') ? 'alert-success' : 'alert-error'}`}>
          <span>{checkMsg}</span>
          {notifiedCount !== null && notifiedCount > 0 && (
            <button onClick={() => navigate('/notifications')} className="btn btn-xs btn-ghost ml-2">
              Vedi notifiche →
            </button>
          )}
        </div>
      )}

      {/* Quick links to notification system */}
      <div className="flex flex-wrap gap-3 mb-6">
        <button onClick={() => navigate('/notification-rules')} className="btn btn-sm btn-outline gap-1">
          ⚙️ Regole automatiche
        </button>
        <button onClick={() => navigate('/notifications')} className="btn btn-sm btn-outline gap-1">
          🔔 Centro notifiche
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Scaduti',     cls: 'text-error',   count: alerts.filter(a => a.expired).length },
          { label: '≤ 7 giorni',  cls: 'text-warning', count: alerts.filter(a => !a.expired && a.daysLeft <= 7).length },
          { label: '≤ 15 giorni', cls: 'text-orange-400', count: alerts.filter(a => !a.expired && a.daysLeft <= 15 && a.daysLeft > 7).length },
          { label: 'Totali',      cls: 'text-info',    count: total },
        ].map(c => (
          <div key={c.label} className="card bg-base-100 shadow">
            <div className="card-body p-4 text-center">
              <div className={`text-3xl font-extrabold tabular-nums ${c.cls}`}>{c.count}</div>
              <div className="text-xs text-slate-400 mt-1">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-16"><span className="loading loading-spinner loading-lg text-primary" /></div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <div className="text-5xl mb-3">✅</div>
          <p>Nessun documento in scadenza nei prossimi {days} giorni</p>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map(alert => (
            <div key={alert.id} className={`card bg-base-100 shadow border-l-4 ${urgencyAccent(alert.daysLeft, alert.expired)}`}>
              <div className="card-body p-4 flex-row items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-lg">{TYPE_ICONS[alert.type]}</span>
                    <span className="font-semibold text-sm">{alert.entity}</span>
                    {urgencyBadge(alert.daysLeft, alert.expired)}
                  </div>
                  <p className="text-sm"><span className="font-medium">{alert.docType}</span>{alert.description ? ` — ${alert.description}` : ''}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Scadenza: <span className="font-mono">{new Date(alert.expiresAt).toLocaleDateString('it-IT')}</span>
                    {alert.expired ? ` (scaduto da ${Math.abs(alert.daysLeft)}g)` : ` (tra ${alert.daysLeft}g)`}
                  </p>
                </div>
                <span className={`badge badge-sm ${alert.type === 'vehicle' ? 'badge-ghost' : 'badge-secondary'}`}>
                  {alert.type === 'vehicle' ? '🚛 Veicolo' : '👤 Dipendente'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
