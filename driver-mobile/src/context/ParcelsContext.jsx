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

  const fetchParcels = useCallback(async (force = false) => {
    if (!force && Date.now() - lastFetch.current < STALE_MS && parcels.length) return;
    setLoading(true);
    try {
      const r = await fetchAPI('/api/parcels/my-deliveries');
      if (!r.ok) throw new Error();
      const d = await r.json();
      setParcels(d.parcels || []);
      lastFetch.current = Date.now();
    } catch {
      // keep stale data on error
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
    <ParcelsContext.Provider value={{ parcels, loading, fetchParcels }}>
      {children}
    </ParcelsContext.Provider>
  );
}

export function useParcels() {
  const ctx = useContext(ParcelsContext);
  if (!ctx) throw new Error('useParcels must be inside ParcelsProvider');
  return ctx;
}
