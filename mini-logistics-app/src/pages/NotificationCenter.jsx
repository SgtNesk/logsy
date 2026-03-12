import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { API_URL, getAuthHeaders } from '../utils/api';

const TYPE_ICON = {
  info: '💬', success: '✅', warning: '⚠️', error: '❌', alert: '🚨',
};
const TYPE_BG = {
  info: 'bg-blue-50 border-blue-200',
  success: 'bg-green-50 border-green-200',
  warning: 'bg-amber-50 border-amber-200',
  error: 'bg-red-50 border-red-200',
  alert: 'bg-purple-50 border-purple-200',
};

export default function NotificationCenter() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, unread, read
  const [typeFilter, setTypeFilter] = useState('');

  const fetchNotifications = async () => {
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.append('type', typeFilter);
      if (filter === 'unread') params.append('read', 'false');
      if (filter === 'read') params.append('read', 'true');

      const res = await fetch(`${API_URL}/api/notifications?${params}`, {
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setNotifications(data);
    } catch {
      console.error('Errore caricamento notifiche');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchNotifications();
  }, [filter, typeFilter]);

  const markRead = async (id) => {
    try {
      await fetch(`${API_URL}/api/notifications/${id}/read`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const markAllRead = async () => {
    try {
      await fetch(`${API_URL}/api/notifications/read/all`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const dismiss = async (id) => {
    try {
      await fetch(`${API_URL}/api/notifications/${id}/dismiss`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotif = async (id) => {
    try {
      await fetch(`${API_URL}/api/notifications/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const formatDate = (d) => {
    if (!d) return '';
    const date = new Date(d);
    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Ora';
    if (diffMin < 60) return `${diffMin} min fa`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `${diffH}h fa`;
    return date.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-4xl font-bold text-slate-900">🔔 Centro Notifiche</h1>
            <p className="text-slate-600 mt-2">
              {unreadCount > 0 ? `${unreadCount} non lette` : 'Tutte le notifiche lette'}
            </p>
          </div>
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="btn-primary text-sm">
              ✓ Segna tutte lette
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="card p-4 border border-slate-200 mb-6">
          <div className="flex flex-wrap gap-3">
            <div className="flex rounded-lg overflow-hidden border border-slate-300">
              {[
                { key: 'all', label: 'Tutte' },
                { key: 'unread', label: 'Non lette' },
                { key: 'read', label: 'Lette' },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-4 py-2 text-sm font-medium transition ${filter === f.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="">Tutti i tipi</option>
              {Object.keys(TYPE_ICON).map((t) => (
                <option key={t} value={t}>{TYPE_ICON[t]} {t}</option>
              ))}
            </select>
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <p className="text-slate-600">⏳ Caricamento...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-5xl mb-4">🔕</p>
            <p className="text-slate-500">Nessuna notifica</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`card p-4 border transition ${!n.read ? TYPE_BG[n.type] || 'bg-white border-slate-200' : 'bg-white border-slate-200 opacity-70'}`}
              >
                <div className="flex items-start gap-3">
                  <div className="text-2xl shrink-0 mt-0.5">{TYPE_ICON[n.type] || '📌'}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className={`font-bold truncate ${!n.read ? 'text-slate-900' : 'text-slate-600'}`}>{n.title}</h3>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />}
                    </div>
                    <p className="text-sm text-slate-600">{n.message}</p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-slate-400">{formatDate(n.createdAt)}</span>
                      {n.actionUrl && (
                        <a href={n.actionUrl} className="text-xs text-blue-600 font-semibold hover:underline">
                          {n.actionLabel || 'Vedi dettaglio →'}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.read && (
                      <button onClick={() => markRead(n.id)} className="px-2 py-1 text-xs bg-blue-50 text-blue-600 rounded hover:bg-blue-100" title="Segna come letta">
                        ✓
                      </button>
                    )}
                    <button onClick={() => dismiss(n.id)} className="px-2 py-1 text-xs bg-slate-100 text-slate-500 rounded hover:bg-slate-200" title="Nascondi">
                      ✕
                    </button>
                    <button onClick={() => deleteNotif(n.id)} className="px-2 py-1 text-xs bg-red-50 text-red-500 rounded hover:bg-red-100" title="Elimina">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
