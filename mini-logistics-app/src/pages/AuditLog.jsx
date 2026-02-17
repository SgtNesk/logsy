import { useState, useEffect } from 'react';
import { getAuthHeaders } from '../utils/api';
import Layout from '../components/Layout';

const ACTION_LABELS = {
  status_change: 'Cambio stato',
  create: 'Creazione',
  update: 'Modifica',
  delete: 'Eliminazione',
};
const ACTION_COLORS = {
  status_change: 'bg-blue-100 text-blue-800',
  create: 'bg-green-100 text-green-800',
  update: 'bg-yellow-100 text-yellow-800',
  delete: 'bg-red-100 text-red-800',
};
const ENTITY_ICONS = {
  parcel: '📦', vehicle: '🚛', user: '👤', route: '🗺️', employee: '👷',
};

export default function AuditLog() {
  const [logs, setLogs]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [loading, setLoading]   = useState(true);
  const [entityType, setEntityType] = useState('');
  const [action, setAction]     = useState('');
  const [offset, setOffset]     = useState(0);
  const LIMIT = 50;

  useEffect(() => { fetchLogs(); }, [entityType, action, offset]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: LIMIT, offset });
      if (entityType) params.set('entityType', entityType);
      if (action) params.set('action', action);

      const r = await fetch(`/api/audit?${params}`, { headers: getAuthHeaders() });
      if (!r.ok) throw new Error('Errore');
      const d = await r.json();
      setLogs(d.logs || []);
      setTotal(d.total || 0);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const formatVal = (v) => {
    if (!v) return '—';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">📋 Audit Log</h1>
            <p className="text-gray-500 text-sm mt-1">Storico completo delle modifiche ({total} voci)</p>
          </div>
          <button onClick={() => { setOffset(0); fetchLogs(); }} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold">
            🔄 Aggiorna
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-6 flex flex-wrap gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Entità</label>
            <select value={entityType} onChange={e => { setEntityType(e.target.value); setOffset(0); }} className="border border-gray-300 rounded px-3 py-1.5 text-sm">
              <option value="">Tutte</option>
              <option value="parcel">📦 Pacchi</option>
              <option value="vehicle">🚛 Veicoli</option>
              <option value="user">👤 Utenti</option>
              <option value="route">🗺️ Rotte</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Azione</label>
            <select value={action} onChange={e => { setAction(e.target.value); setOffset(0); }} className="border border-gray-300 rounded px-3 py-1.5 text-sm">
              <option value="">Tutte</option>
              <option value="status_change">Cambio stato</option>
              <option value="create">Creazione</option>
              <option value="update">Modifica</option>
              <option value="delete">Eliminazione</option>
            </select>
          </div>
        </div>

        {/* Log table */}
        {loading ? (
          <div className="text-center py-12"><div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"/></div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-gray-500">Nessuna voce trovata</div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Data</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Entità</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Azione</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Da → A</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Eseguito da</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {logs.map(log => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('it-IT')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium">{ENTITY_ICONS[log.entityType] || '📌'} {log.entityType} #{log.entityId}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-700'}`}>
                        {ACTION_LABELS[log.action] || log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 max-w-xs">
                      {log.oldValue && <span className="line-through text-red-500 mr-1">{formatVal(log.oldValue?.status || log.oldValue)}</span>}
                      {log.newValue && <span className="text-green-600">{formatVal(log.newValue?.status || log.newValue)}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-gray-700">{log.performedByName}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{log.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="flex justify-between items-center px-4 py-3 border-t bg-gray-50">
              <p className="text-xs text-gray-500">Mostra {offset+1}–{Math.min(offset+LIMIT, total)} di {total}</p>
              <div className="flex gap-2">
                <button onClick={() => setOffset(Math.max(0, offset-LIMIT))} disabled={offset === 0} className="px-3 py-1 text-xs bg-white border rounded disabled:opacity-40">← Precedente</button>
                <button onClick={() => setOffset(offset+LIMIT)} disabled={offset+LIMIT >= total} className="px-3 py-1 text-xs bg-white border rounded disabled:opacity-40">Successivo →</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
