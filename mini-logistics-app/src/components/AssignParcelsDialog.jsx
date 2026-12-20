import { useEffect, useRef, useState } from 'react';
import { fetchWithAuth } from '../utils/api';

export default function AssignParcelsDialog({ route, onClose, onSaved }) {
  const dialog = useRef(null);
  const list = useRef(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [selection, setSelection] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const limit = 10;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setLoadError('');
    const handle = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ available: 'true', page, limit, q: query.trim() });
        const response = await fetchWithAuth('/api/parcels?' + qs, { signal });
        if (!response.ok) throw new Error();
        const json = await response.json();
        if (!Array.isArray(json.data) || !Number.isInteger(json.total)) throw new Error();
        if (signal.aborted) return;
        setItems(json.data);
        setTotal(json.total);
        if (list.current) list.current.scrollTop = 0;
      } catch {
        if (!signal.aborted) setLoadError('Elenco non disponibile. Controlla la connessione e riprova.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, query ? 220 : 0);
    return () => { controller.abort(); clearTimeout(handle); };
  }, [page, query, refresh]);

  const add = async () => {
    if (saving || loading || loadError || !selection.length) return;
    setSaving(true);
    setSaveError('');
    try {
      const response = await fetchWithAuth('/api/routes/' + route.id + '/parcels', {
        method: 'POST', body: JSON.stringify({ parcelIds: selection })
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 409) {
        setSelection([]);
        setPage(1);
        setRefresh(n => n + 1);
      }
      if (!response.ok) throw new Error(json.error || json.message || 'Assegnazione non riuscita.');
      if (json.assigned !== selection.length) throw new Error('Verifica la rotta prima di riprovare.');
      onSaved(json.assigned);
    } catch (e) {
      setSaveError(e instanceof TypeError ? 'Risposta non ricevuta. Verifica la rotta prima di riprovare.' : e.message);
      setSaving(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="parcel-title" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }} className="m-auto w-[94vw] max-w-xl rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <div className="flex max-h-[85dvh] flex-col">
        <header className="border-b border-slate-200 px-5 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-semibold tracking-wider text-blue-700">ROTTA {route.id} · {route.name}</p>
              <h2 id="parcel-title" className="text-xl font-bold">Aggiungi pacchi alla rotta</h2>
            </div>
            <button type="button" aria-label="Chiudi" disabled={saving} onClick={onClose}
              className="rounded-lg px-3 py-1 text-2xl text-slate-600 hover:bg-slate-100">×</button>
          </div>
          <input type="search" autoFocus aria-label="Cerca pacchi disponibili" value={query} disabled={saving}
            onChange={event => { setQuery(event.target.value); setPage(1); }}
            className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-600"
            placeholder="Codice, destinatario, città o indirizzo" />
          <p role="status" className="mt-3 text-sm text-slate-600">
            {loading ? 'Ricerca in corso…' : loadError ? 'Ricerca interrotta' :
              total + (query ? (total === 1 ? ' risultato' : ' risultati') : (total === 1 ? ' pacco disponibile' : ' pacchi disponibili')) + ' · Solo pacchi in attesa, senza rotta'}
          </p>
        </header>
        <div ref={list} className="min-h-0 flex-1 overflow-y-auto px-3" aria-busy={loading}>
          {loadError ? (
            <div role="alert" className="p-5 text-sm text-red-800">
              {loadError}
              <button onClick={() => setRefresh(n => n + 1)} className="ml-2 font-semibold underline">Riprova</button>
            </div>
          ) : !loading && items.length === 0 ? (
            <p className="py-9 text-center text-sm text-slate-600">
              {query ? 'Nessun risultato. Prova con un altro codice o indirizzo.' : 'Nessun pacco in attesa disponibile.'}
            </p>
          ) : !loading && items.map(p => (
            <label key={p.id} className={'flex cursor-pointer items-center gap-3 rounded-lg border-b border-slate-100 px-3 py-3 ' +
              (selection.includes(p.id) ? 'bg-blue-50' : 'hover:bg-slate-50')}>
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-blue-700" checked={selection.includes(p.id)}
                disabled={saving} onChange={() => setSelection(ids=>ids.includes(p.id) ? ids.filter(i=>i!==p.id) : [...ids,p.id])} />
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm font-bold">{p.code}</span>
                <span className="block truncate text-sm text-slate-600">{p.recipientName} · {p.recipientCity}</span>
              </span>
              <span className="text-xs text-slate-600">{p.weight} {p.unitaPeso?.toLowerCase()}</span>
            </label>
          ))}
        </div>
        {!!saveError && <p role="alert" className="bg-red-50 px-5 py-3 text-sm text-red-800">{saveError}</p>}
        {!loadError && total > limit && (
          <nav aria-label="Pagine pacchi" className="flex items-center justify-between border-t px-5 py-2 text-sm">
            <button className="p-1 text-blue-800 disabled:text-slate-400" disabled={page <= 1 || loading || saving}
              onClick={() => setPage(n => n - 1)}>Precedente</button>
            <span>{page} di {Math.ceil(total / limit)}</span>
            <button className="p-1 text-blue-800 disabled:text-slate-400" disabled={page * limit >= total || loading || saving}
              onClick={() => setPage(n => n + 1)}>Successiva</button>
          </nav>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-slate-50 px-5 py-4">
          <span className="text-sm font-semibold" aria-live="polite">{selection.length} {selection.length === 1 ? 'selezionato' : 'selezionati'}</span>
          <div className="flex gap-2">
            <button disabled={saving} onClick={onClose} className="rounded-lg px-3 py-2 text-sm hover:bg-slate-200">Annulla</button>
            <button onClick={add} disabled={saving || loading || !!loadError || !selection.length}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:bg-slate-400">
              {saving ? 'Salvataggio…' : 'Aggiungi'}
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
