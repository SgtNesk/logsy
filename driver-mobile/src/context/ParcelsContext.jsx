import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { fetchAPI } from '../utils/api';
import { closeSocket, initSocket } from '../utils/socket';

const ParcelsContext = createContext(null);

// Stale-while-revalidate: cached data < 30s is fresh
const STALE_MS = 30_000;

export function ParcelsProvider({ children }) {
  const [parcels, setParcels]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const lastFetch = useRef(0);
  const request = useRef(0);
  const [loadError, setLoadError] = useState(false);

  const fetchParcels = useCallback(async (force = false) => {
    if (!force && Date.now() - lastFetch.current < STALE_MS && parcels.length) return;
    const seq = ++request.current;
    setLoading(true);
    try {
      const r = await fetchAPI('/api/parcels/my-deliveries');
      if (!r.ok) throw new Error();
      const d = await r.json();
      if (seq !== request.current) return;
      if (!Array.isArray(d.parcels)) throw new Error('Dati incompleti');
      setLoadError(false);
      setParcels(d.parcels);
      lastFetch.current = Date.now();
    } catch {
      if (seq === request.current) setLoadError(true);
    } finally {
      if (seq === request.current) setLoading(false);
    }
  }, [parcels.length]);

  // Initial load + socket real-time updates
  useEffect(() => {
    fetchParcels(true);
    const socket = initSocket();
    const refresh = () => fetchParcels(true);
    socket.on('parcelUpdated', refresh);
    socket.on('parcelStatusChanged', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      request.current++;
      socket.off('parcelUpdated', refresh);
      socket.off('parcelStatusChanged', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
      closeSocket();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ParcelsContext.Provider value={{ parcels, loading, loadError, fetchParcels }}>
      {children}
    </ParcelsContext.Provider>
  );
}

export function useParcels() {
  const ctx = useContext(ParcelsContext);
  if (!ctx) throw new Error('useParcels must be inside ParcelsProvider');
  return ctx;
}
