import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { Dialog, Button, Badge } from '../components/UI';
import { API_URL, getAuthHeaders } from '../utils/api';

const TRIGGERS = [
  { value: 'DOCUMENT_EXPIRY', label: 'Scadenza documento veicolo' },
  { value: 'MAINTENANCE_DUE', label: 'Manutenzione programmata' },
  { value: 'CONTRACT_EXPIRY', label: 'Scadenza contratto dipendente' },
  { value: 'PARCEL_DELAYED', label: 'Pacco in ritardo' },
  { value: 'VEHICLE_KM_THRESHOLD', label: 'Soglia km veicolo' },
  { value: 'FINE_UNPAID', label: 'Multa non pagata' },
];

const NOTIFY_TYPES = ['info', 'success', 'warning', 'error', 'alert'];
const ROLE_OPTIONS = ['ADMIN', 'DRIVER', 'DISPATCHER'];

const EMPTY_RULE = {
  name: '', description: '', trigger: 'DOCUMENT_EXPIRY', active: true,
  daysBeforeExpiry: 30, kmThreshold: '', delayHours: '',
  notifyRoles: ['ADMIN'], notifyType: 'warning', cronExpression: '0 8 * * *',
};

export default function NotificationRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editRule, setEditRule] = useState(null);
  const [form, setForm] = useState(EMPTY_RULE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [runningId, setRunningId] = useState(null);

  const fetchRules = async () => {
    try {
      const res = await fetch(`${API_URL}/api/notifications/rules`, {
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRules(data);
    } catch {
      console.error('Errore caricamento regole');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRules(); }, []);

  const openCreate = () => {
    setEditRule(null);
    setForm(EMPTY_RULE);
    setError('');
    setFormOpen(true);
  };

  const openEdit = (rule) => {
    setEditRule(rule);
    setForm({
      name: rule.name || '',
      description: rule.description || '',
      trigger: rule.trigger || 'DOCUMENT_EXPIRY',
      active: rule.active ?? true,
      daysBeforeExpiry: rule.daysBeforeExpiry ?? '',
      kmThreshold: rule.kmThreshold ?? '',
      delayHours: rule.delayHours ?? '',
      notifyRoles: rule.notifyRoles || ['ADMIN'],
      notifyType: rule.notifyType || 'warning',
      cronExpression: rule.cronExpression || '0 8 * * *',
    });
    setError('');
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.trigger) {
      setError('Nome e trigger sono obbligatori');
      return;
    }
    setSaving(true); setError('');
    try {
      const url = editRule
        ? `${API_URL}/api/notifications/rules/${editRule.id}`
        : `${API_URL}/api/notifications/rules`;
      const method = editRule ? 'PATCH' : 'POST';

      const body = { ...form };
      if (body.daysBeforeExpiry === '') body.daysBeforeExpiry = null;
      if (body.kmThreshold === '') body.kmThreshold = null;
      if (body.delayHours === '') body.delayHours = null;

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || `Errore ${res.status}`);
      }
      setFormOpen(false);
      fetchRules();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Eliminare questa regola?')) return;
    try {
      await fetch(`${API_URL}/api/notifications/rules/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      fetchRules();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggle = async (rule) => {
    try {
      await fetch(`${API_URL}/api/notifications/rules/${rule.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ active: !rule.active }),
      });
      fetchRules();
    } catch (err) {
      console.error(err);
    }
  };

  const handleExecute = async (id) => {
    setRunningId(id);
    try {
      const res = await fetch(`${API_URL}/api/notifications/rules/${id}/execute`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = await res.json();
      alert(`Eseguita! Notifiche inviate: ${data.notificationsSent || 0}`);
    } catch (err) {
      alert('Errore esecuzione: ' + err.message);
    } finally {
      setRunningId(null);
    }
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggleRole = (role) => {
    setForm((f) => {
      const roles = f.notifyRoles.includes(role)
        ? f.notifyRoles.filter((r) => r !== role)
        : [...f.notifyRoles, role];
      return { ...f, notifyRoles: roles.length ? roles : ['ADMIN'] };
    });
  };

  const inputCls = 'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900';

  const triggerLabel = (t) => TRIGGERS.find((tr) => tr.value === t)?.label || t;

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">🔔 Regole Notifiche</h1>
            <p className="text-slate-600 mt-2">Gestisci le regole di notifica automatica</p>
          </div>
          <button onClick={openCreate} className="btn-primary">➕ Nuova Regola</button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <p className="text-slate-600">⏳ Caricamento...</p>
          </div>
        ) : rules.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-5xl mb-4">📭</p>
            <p className="text-slate-500">Nessuna regola configurata</p>
            <button onClick={openCreate} className="mt-4 btn-primary">Crea la prima regola</button>
          </div>
        ) : (
          <div className="space-y-4">
            {rules.map((rule) => (
              <div key={rule.id} className="card p-6 border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-bold text-slate-900 truncate">{rule.name}</h3>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${rule.active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                        {rule.active ? '● Attiva' : '○ Disattivata'}
                      </span>
                    </div>
                    {rule.description && <p className="text-sm text-slate-600 mb-2">{rule.description}</p>}
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded">🎯 {triggerLabel(rule.trigger)}</span>
                      <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded">⏰ {rule.cronExpression}</span>
                      <span className="bg-purple-50 text-purple-700 px-2 py-1 rounded">👥 {(rule.notifyRoles || []).join(', ')}</span>
                      {rule.daysBeforeExpiry && <span className="bg-amber-50 text-amber-700 px-2 py-1 rounded">📅 {rule.daysBeforeExpiry}gg prima</span>}
                      {rule.kmThreshold && <span className="bg-orange-50 text-orange-700 px-2 py-1 rounded">🛣️ {rule.kmThreshold} km</span>}
                      {rule._count?.notifications > 0 && <span className="bg-green-50 text-green-700 px-2 py-1 rounded">📊 {rule._count.notifications} inviate</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleExecute(rule.id)}
                      disabled={!rule.active || runningId === rule.id}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-100 disabled:opacity-40"
                      title="Esegui ora"
                    >
                      {runningId === rule.id ? '⏳' : '▶️'}
                    </button>
                    <button
                      onClick={() => handleToggle(rule)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium ${rule.active ? 'bg-amber-50 text-amber-700 hover:bg-amber-100' : 'bg-green-50 text-green-700 hover:bg-green-100'}`}
                    >
                      {rule.active ? '⏸️ Pausa' : '▶️ Attiva'}
                    </button>
                    <button onClick={() => openEdit(rule)} className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(rule.id)} className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Create/Edit Dialog ────────────────────────────────── */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editRule ? '✏️ Modifica Regola' : '➕ Nuova Regola'}
        size="lg"
        actions={
          <>
            <Button onClick={() => setFormOpen(false)} variant="secondary">Annulla</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Salvataggio...' : 'Salva'}
            </Button>
          </>
        }
      >
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Nome regola *</label>
            <input value={form.name} onChange={set('name')} placeholder="Es. Scadenza assicurazione 30gg" className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Descrizione</label>
            <textarea value={form.description} onChange={set('description')} rows={2} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Trigger *</label>
            <select value={form.trigger} onChange={set('trigger')} className={inputCls}>
              {TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo notifica</label>
            <select value={form.notifyType} onChange={set('notifyType')} className={inputCls}>
              {NOTIFY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Giorni prima (scadenza)</label>
            <input type="number" value={form.daysBeforeExpiry} onChange={set('daysBeforeExpiry')} placeholder="30" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Soglia km</label>
            <input type="number" value={form.kmThreshold} onChange={set('kmThreshold')} placeholder="100000" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Ritardo ore (pacco)</label>
            <input type="number" value={form.delayHours} onChange={set('delayHours')} placeholder="48" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Cron expression</label>
            <input value={form.cronExpression} onChange={set('cronExpression')} placeholder="0 8 * * *" className={inputCls} />
            <p className="text-xs text-slate-400 mt-1">Es. "0 8 * * *" = ogni giorno alle 08:00</p>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Notifica a ruoli</label>
            <div className="flex gap-3 mt-1">
              {ROLE_OPTIONS.map((role) => (
                <label key={role} className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.notifyRoles.includes(role)}
                    onChange={() => toggleRole(role)}
                    className="rounded border-slate-300"
                  />
                  {role}
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                className="rounded border-slate-300"
              />
              <span className="text-sm font-medium text-slate-700">Regola attiva</span>
            </label>
          </div>
        </div>
      </Dialog>
    </Layout>
  );
}
