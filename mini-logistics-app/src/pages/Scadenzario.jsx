import { useState, useEffect } from 'react';
import { getAuthHeaders } from '../utils/api';
import Layout from '../components/Layout';

const TYPE_ICONS = { vehicle: '🚛', employee: '👤' };

export default function Scadenzario() {
  const [alerts, setAlerts] = useState([]);
  const [total, setTotal]   = useState(0);
  const [days, setDays]     = useState(30);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState('');

  useEffect(() => { fetchAlerts(); }, [days]);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/doc-expiry?days=${days}`, { headers: getAuthHeaders() });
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
      const r = await fetch('/api/doc-expiry/check', { method: 'POST', headers: getAuthHeaders() });
      const d = await r.json();
      setCheckMsg(`✅ Notifiche inviate: ${d.notified}`);
      await fetchAlerts();
    } catch { setCheckMsg('❌ Errore invio notifiche'); }
    setChecking(false);
  };

  const urgencyColor = (daysLeft, expired) => {
    if (expired) return 'border-red-500 bg-red-50';
    if (daysLeft <= 7) return 'border-orange-400 bg-orange-50';
    if (daysLeft <= 15) return 'border-yellow-400 bg-yellow-50';
    return 'border-blue-300 bg-blue-50';
  };

  const urgencyBadge = (daysLeft, expired) => {
    if (expired) return <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">SCADUTO</span>;
    if (daysLeft <= 7) return <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold">⚠️ {daysLeft}g</span>;
    return <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 font-semibold">{daysLeft}g</span>;
  };

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap justify-between items-start mb-6 gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">📅 Scadenzario Documenti</h1>
            <p className="text-gray-500 text-sm mt-1">Documenti veicoli e dipendenti in scadenza</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={days}
              onChange={e => setDays(Number(e.target.value))}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value={7}>Prossimi 7 giorni</option>
              <option value={15}>Prossimi 15 giorni</option>
              <option value={30}>Prossimi 30 giorni</option>
              <option value={60}>Prossimi 60 giorni</option>
              <option value={90}>Prossimi 90 giorni</option>
            </select>
            <button
              onClick={triggerCheck}
              disabled={checking}
              className="bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-semibold"
            >
              {checking ? '⏳ Invio...' : '🔔 Invia notifiche'}
            </button>
          </div>
        </div>

        {checkMsg && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">{checkMsg}</div>
        )}

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Scaduti', color: 'text-red-600', count: alerts.filter(a => a.expired).length },
            { label: '≤ 7 giorni', color: 'text-orange-600', count: alerts.filter(a => !a.expired && a.daysLeft <= 7).length },
            { label: '≤ 15 giorni', color: 'text-yellow-600', count: alerts.filter(a => !a.expired && a.daysLeft <= 15 && a.daysLeft > 7).length },
            { label: 'Totali', color: 'text-blue-600', count: total },
          ].map(c => (
            <div key={c.label} className="bg-white rounded-lg shadow p-4 text-center">
              <div className={`text-2xl font-bold ${c.color}`}>{c.count}</div>
              <div className="text-xs text-gray-500 mt-1">{c.label}</div>
            </div>
          ))}
        </div>

        {/* Alerts list */}
        {loading ? (
          <div className="text-center py-12"><div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"/></div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-5xl mb-3">✅</div>
            <p className="text-gray-500">Nessun documento in scadenza nei prossimi {days} giorni</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map(alert => (
              <div key={alert.id} className={`border-l-4 rounded-lg p-4 flex justify-between items-start ${urgencyColor(alert.daysLeft, alert.expired)}`}>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{TYPE_ICONS[alert.type]}</span>
                    <span className="font-semibold text-gray-800">{alert.entity}</span>
                    {urgencyBadge(alert.daysLeft, alert.expired)}
                  </div>
                  <p className="text-sm text-gray-700"><span className="font-medium">{alert.docType}</span>{alert.description ? ` — ${alert.description}` : ''}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Scadenza: <span className="font-mono">{new Date(alert.expiresAt).toLocaleDateString('it-IT')}</span>
                    {alert.expired
                      ? ` (scaduto da ${Math.abs(alert.daysLeft)} giorni)`
                      : ` (tra ${alert.daysLeft} giorni)`}
                  </p>
                </div>
                <span className={`text-xs px-2 py-1 rounded font-medium ${alert.type === 'vehicle' ? 'bg-slate-100 text-slate-600' : 'bg-purple-100 text-purple-600'}`}>
                  {alert.type === 'vehicle' ? 'Veicolo' : 'Dipendente'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
