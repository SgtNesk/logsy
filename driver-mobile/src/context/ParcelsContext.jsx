import { storage,upload,order } from '../utils/driver';
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { fetchAPI } from '../utils/api';
import { getSocket, initSocket } from '../utils/socket';

const ParcelsContext = createContext(null);

// Stale-while-revalidate: cached data < 30s is fresh
const STALE_MS = 30_000;

export function ParcelsProvider({ children }) {
  const [parcels, setParcels]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const lastFetch = useRef(0);

  const owner = localStorage.getItem('userId');
  const [pending,setPending] = useState([]);
  const [warning,setWarning] = useState('');
  const [offline,setOffline] = useState(!navigator.onLine);
  const lock = useRef(false);
  const store = (action,key,value) => storage(owner,action,key,value);
  const refreshQueue = async () => {
    const jobs = await store('getAll', IDBKeyRange.bound('proof:', 'proof:~'));
    setPending(jobs.map(({id,error})=>({id,error})));
    return jobs;
  };
  const enqueue = async job => {
    await store('add','proof:'+job.id,job);
    await refreshQueue();
  };
  const sync = async () => {
    if (lock.current || !navigator.onLine) return;
    lock.current = true;
    try {
      for (const job of await refreshQueue()) {
        if (owner !== localStorage.getItem('userId')) break;
        try {
          await upload(job);
          await store('delete','proof:'+job.id);
          await fetchParcels(true);
        } catch (e) {
          await store('put','proof:'+job.id,{...job,error:e.message});
        }
      }
      await refreshQueue();
    } catch { setWarning('Archivio locale non disponibile'); }
    finally { lock.current = false; }
  };
  const discard = async id => {
    if (lock.current || !confirm('Rimuovere la prova locale? Foto e firma andranno perse.')) return;
    await store('delete','proof:'+id);
    await refreshQueue();
  };
  useEffect(()=>{
    const resume = () => { setOffline(false); fetchParcels(true); sync(); };
    const stop = () => setOffline(true);
    refreshQueue().then(sync).catch(()=>setWarning('Archivio locale non disponibile'));
    window.addEventListener('online',resume);
    window.addEventListener('offline',stop);
    return ()=>{window.removeEventListener('online',resume);window.removeEventListener('offline',stop);};
  },[]);
  const fetchParcels = useCallback(async (force = false) => {
    if (!force && Date.now() - lastFetch.current < STALE_MS && parcels.length) return;
    setLoading(true);
    try {
      const r = await fetchAPI('/api/parcels/my-deliveries');
      if (!r.ok) throw new Error();
      const d = await r.json();
      const rows = (d.parcels || []).sort(order);
      setParcels(rows);
      setWarning('');
      const snapshot = rows.map(({id,code,numeroTracking,recipientAddress,recipientCity,recipientName,deliveredAt,recipientPaese,status,routeOrder,waybillId})=>
        ({id,code,numeroTracking,recipientAddress,recipientCity,recipientName,deliveredAt,recipientPaese,status,routeOrder,waybillId}));
      await store('put','route',{time:Date.now(),snapshot}).catch(()=>setWarning('Cache offline non disponibile'));
      lastFetch.current = Date.now();
    } catch {
      const cached = await store('get','route').catch(()=>null);
      if (cached && Date.now()-cached.time < 86400000) {
        setParcels(cached.snapshot);
        setWarning('Dati locali · '+new Date(cached.time).toLocaleTimeString());
      } else setWarning('Lista non aggiornata. Riconnettiti.');
    } finally {
      setLoading(false);
    }
  }, [parcels.length]);

  // Initial load + socket real-time updates
  useEffect(() => {
    fetchParcels(true);
    initSocket();
    const socket = getSocket();
    socket?.on('parcelUpdated', () => fetchParcels(true));
    socket?.on('parcelStatusChanged', () => fetchParcels(true));
    return () => {
      socket?.off('parcelUpdated');
      socket?.off('parcelStatusChanged');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ParcelsContext.Provider value={{ parcels, loading, fetchParcels, pending, enqueue, sync, discard }}>
      {(offline || warning || pending.length>0) && <a href="/summary" className="block bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
        {offline && 'Offline · '}{warning} {pending.length>0 && pending.length+' da sincronizzare →'}
      </a>}
      {children}
    </ParcelsContext.Provider>
  );
}

export function useParcels() {
  const ctx = useContext(ParcelsContext);
  if (!ctx) throw new Error('useParcels must be inside ParcelsProvider');
  return ctx;
}
