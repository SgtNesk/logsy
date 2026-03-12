import { useState, useEffect } from 'react';
import { getAuthHeaders, API_URL } from '../utils/api';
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

  // Backup state
  const [backups, setBackups]       = useState([]);
  const [backupLoading, setBackupLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => { fetchLogs(); fetchBackups(); }, [entityType, action, offset]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: LIMIT, offset });
      if (entityType) params.set('entityType', entityType);
      if (action) params.set('action', action);

      const r = await fetch(`${API_URL}/api/audit?${params}`, { headers: getAuthHeaders() });
      if (!r.ok) throw new Error('Errore');
      const d = await r.json();
      setLogs(d.logs || []);
      setTotal(d.total || 0);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const fetchBackups = async () => {
    setBackupLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/audit/backups`, { headers: getAuthHeaders() });
      if (r.ok) setBackups(await r.json());
    } catch (e) { console.error(e); }
    setBackupLoading(false);
  };

  const generateBackup = async () => {
    setGenerating(true);
    try {
      const r = await fetch(`${API_URL}/api/audit/backups/generate`, { method: 'POST', headers: getAuthHeaders() });
      if (r.ok) fetchBackups();
    } catch (e) { console.error(e); }
    setGenerating(false);
  };

  const downloadBackup = (filename) => {
    window.open(`${API_URL}/api/audit/backups/${encodeURIComponent(filename)}`, '_blank');
  };

  const formatSize = (bytes) => {
    if (!bytes) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const formatVal = (v) => {
    if (!v) return '—';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };

  return (
    <Layout>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold">📋 Audit Log</h1>
          <p className="text-slate-400 text-sm mt-0.5">Storico completo delle modifiche · {total} voci</p>
        </div>
        <button onClick={() => { setOffset(0); fetchLogs(); }} className="btn btn-sm btn-outline">
          🔄 Aggiorna
        </button>
      </div>

      {/* Filters */}
      <div className="card bg-base-100 shadow mb-4">
        <div className="card-body p-4 flex flex-wrap gap-4 flex-row items-end">
          <div>
            <label className="label label-text text-xs font-semibold pb-1">Entità</label>
            <select value={entityType} onChange={e => { setEntityType(e.target.value); setOffset(0); }} className="select select-bordered select-sm">
              <option value="">Tutte</option>
              <option value="parcel">📦 Pacchi</option>
              <option value="vehicle">🚛 Veicoli</option>
              <option value="user">👤 Utenti</option>
              <option value="route">🗺️ Rotte</option>
            </select>
          </div>
          <div>
            <label className="label label-text text-xs font-semibold pb-1">Azione</label>
            <select value={action} onChange={e => { setAction(e.target.value); setOffset(0); }} className="select select-bordered select-sm">
              <option value="">Tutte</option>
              <option value="status_change">Cambio stato</option>
              <option value="create">Creazione</option>
              <option value="update">Modifica</option>
              <option value="delete">Eliminazione</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16"><span className="loading loading-spinner loading-lg text-primary" /></div>
      ) : logs.length === 0 ? (
        <div className="text-center py-16 text-slate-400"><div className="text-4xl mb-2">📭</div>Nessuna voce</div>
      ) : (
        <div className="card bg-base-100 shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Data</th><th>Entità</th><th>Azione</th><th>Da → A</th><th>Eseguito da</th><th>Note</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => {
                  const actionBadge = { status_change: "badge-info", create: "badge-success", update: "badge-warning", delete: "badge-error" };
                  return (
                    <tr key={log.id} className="hover">
                      <td className="text-xs text-slate-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString('it-IT')}</td>
                      <td className="text-sm font-medium">{ENTITY_ICONS[log.entityType] || '📌'} {log.entityType} <span className="font-mono text-xs text-slate-400">#{log.entityId}</span></td>
                      <td><span className={`badge badge-sm ${actionBadge[log.action] || "badge-ghost"}`}>{ACTION_LABELS[log.action] || log.action}</span></td>
                      <td className="text-xs max-w-[160px]">
                        {log.oldValue && <span className="line-through text-error mr-1">{formatVal(log.oldValue?.status || log.oldValue)}</span>}
                        {log.newValue && <span className="text-success">{formatVal(log.newValue?.status || log.newValue)}</span>}
                      </td>
                      <td className="text-xs font-medium">{log.performedByName}</td>
                      <td className="text-xs text-slate-400">{log.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          <div className="flex justify-between items-center px-4 py-3 border-t border-base-200 bg-base-50">
            <p className="text-xs text-slate-400">Mostra {offset+1}–{Math.min(offset+LIMIT, total)} di {total}</p>
            <div className="join">
              <button onClick={() => setOffset(Math.max(0, offset-LIMIT))} disabled={offset === 0} className="join-item btn btn-xs">←</button>
              <button onClick={() => setOffset(offset+LIMIT)} disabled={offset+LIMIT >= total} className="join-item btn btn-xs">→</button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Backup Files */}
      <div className="card bg-base-100 shadow border border-slate-200 mt-8">
        <div className="card-body p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold">🗄️ Backup Audit Log</h2>
              <p className="text-xs text-slate-400">Export giornaliero JSON · Auto-pulizia dopo 30 giorni</p>
            </div>
            <button onClick={generateBackup} disabled={generating} className="btn btn-sm btn-primary gap-1">
              {generating ? <span className="loading loading-spinner loading-xs" /> : '⚡'} Genera ora
            </button>
          </div>

          {backupLoading ? (
            <div className="flex justify-center py-8"><span className="loading loading-spinner loading-md text-primary" /></div>
          ) : backups.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <div className="text-3xl mb-2">📂</div>
              <p className="text-sm">Nessun backup disponibile</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>File</th><th>Data</th><th>Dimensione</th><th className="text-right">Azione</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map(b => (
                    <tr key={b.filename} className="hover">
                      <td className="font-mono text-sm">{b.filename}</td>
                      <td className="text-sm text-slate-500">{b.date ? new Date(b.date).toLocaleDateString('it-IT') : '—'}</td>
                      <td className="text-sm text-slate-500">{formatSize(b.size)}</td>
                      <td className="text-right">
                        <button onClick={() => downloadBackup(b.filename)} className="btn btn-xs btn-ghost gap-1">
                          ⬇️ Scarica
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
