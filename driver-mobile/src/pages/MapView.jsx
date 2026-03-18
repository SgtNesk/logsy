import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParcels } from '../context/ParcelsContext';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN || '';

const STATUS_COLOR = {
  PENDING:'#facc15', ASSIGNED:'#a78bfa', PICKED_UP:'#fb923c',
  IN_TRANSIT:'#60a5fa', DELIVERED:'#4ade80', FAILED:'#f87171', RETURNED:'#9ca3af',
};

function geocodeMapbox(address, city, province) {
  const q = encodeURIComponent(`${address}, ${city}, ${province || ''}, Italy`);
  return fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${q}.json?access_token=${MAPBOX_TOKEN}&limit=1&country=it`)
    .then(r => r.json())
    .then(j => {
      if (j.features && j.features[0]) {
        const [lng, lat] = j.features[0].center;
        return [lat, lng];
      }
      return null;
    })
    .catch(() => null);
}

export default function MapView() {
  const { parcels } = useParcels();
  const [position, setPosition] = useState(null);
  const [selected, setSelected] = useState(null);
  const [geoCoords, setGeoCoords] = useState({});
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);
  const geocodeCache = useRef({});

  const geocodeAddress = useCallback(async (address, city, province) => {
    const key = `${address},${city}`.toLowerCase();
    if (geocodeCache.current[key]) return geocodeCache.current[key];

    let coords = null;
    if (MAPBOX_TOKEN) {
      coords = await geocodeMapbox(address, city, province);
    } else {
      // Nominatim fallback
      try {
        const q = encodeURIComponent(`${address}, ${city}, ${province || ''}, Italy`);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1`,
          { headers: { 'User-Agent': 'Logsy-Driver-App/1.0' } }
        );
        const data = await res.json();
        if (data && data[0]) coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      } catch { /* ignore */ }
    }

    if (coords) geocodeCache.current[key] = coords;
    return coords;
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        p => setPosition([p.coords.latitude, p.coords.longitude]),
        () => setPosition([41.9028, 12.4964]),
      );
    } else {
      setPosition([41.9028, 12.4964]);
    }
  }, []);

  useEffect(() => {
    if (!parcels.length) return;
    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    (async () => {
      const results = {};
      for (const p of parcels) {
        if (!p.recipientAddress) continue;
        const coords = await geocodeAddress(p.recipientAddress, p.recipientCity, p.recipientProvince);
        if (coords) results[p.code] = coords;
        if (!MAPBOX_TOKEN) await delay(1100); // Nominatim rate limit
      }
      setGeoCoords(prev => ({ ...prev, ...results }));
    })();
  }, [parcels, geocodeAddress]);

  useEffect(() => {
    if (!mapRef.current || !position) return;
    if (!MAPBOX_TOKEN) return; // Will render no-token message

    if (mapInstance.current) {
      markersRef.current.forEach(m => m.marker.remove());
      markersRef.current = [];
      mapInstance.current.remove();
      mapInstance.current = null;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;
    const map = new mapboxgl.Map({
      container: mapRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [position[1], position[0]],
      zoom: 13,
    });
    mapInstance.current = map;

    map.addControl(new mapboxgl.NavigationControl(), 'bottom-right');

    // Driver marker
    const driverEl = document.createElement('div');
    driverEl.innerHTML = `<div style="width:40px;height:40px;border-radius:50%;background:#3b82f6;border:3px solid white;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 12px rgba(59,130,246,0.7)">🚗</div>`;
    new mapboxgl.Marker({ element: driverEl })
      .setLngLat([position[1], position[0]])
      .setPopup(new mapboxgl.Popup().setHTML('<b>La tua posizione</b>'))
      .addTo(map);

    // Parcel markers
    parcels.forEach((p, idx) => {
      if (!p.recipientAddress) return;
      const geocoded = geoCoords[p.code];
      const lat = geocoded ? geocoded[0] : position[0] + (Math.random() - 0.5) * 0.08;
      const lng = geocoded ? geocoded[1] : position[1] + (Math.random() - 0.5) * 0.08;
      const color = STATUS_COLOR[p.status] || '#9ca3af';
      const num = p.routeOrder || idx + 1;

      const el = document.createElement('div');
      el.innerHTML = `<div style="width:32px;height:32px;border-radius:50%;background:${color};border:3px solid white;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;color:#0f172a;box-shadow:0 2px 8px rgba(0,0,0,0.5);cursor:pointer">${num}</div>`;
      el.addEventListener('click', () => setSelected(p));

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(map);

      markersRef.current.push({ parcel: p, marker, lat, lng });
    });

    return () => {
      markersRef.current.forEach(m => m.marker.remove());
      markersRef.current = [];
      map.remove();
      mapInstance.current = null;
    };
  }, [position, parcels, geoCoords]);

  if (!MAPBOX_TOKEN) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="text-center max-w-sm">
          <div className="text-5xl mb-4">🗺️</div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">Mappa non configurata</h2>
          <p className="text-sm text-slate-500">
            Imposta la variabile <code className="bg-slate-100 px-1 rounded">VITE_MAPBOX_TOKEN</code> per abilitare la mappa Mapbox.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col">
      <header className="bg-white px-4 pt-10 pb-4 shadow-sm border-b border-slate-200 flex items-center gap-3">
        <span className="text-2xl">🗺️</span>
        <h1 className="font-bold text-slate-900 text-lg">Mappa consegne</h1>
        <span className="ml-auto text-xs text-slate-500">{parcels.length} stop</span>
      </header>

      <div ref={mapRef} className="flex-1" style={{ minHeight: '55vh' }} />

      {selected ? (
        <div className="bg-white border-t border-slate-200 px-4 py-4 animate-slide-up">
          <div className="flex justify-between items-start mb-2">
            <div>
              <p className="font-bold text-slate-900">#{selected.code}</p>
              <p className="text-sm text-slate-600">{selected.recipientName}</p>
              <p className="text-xs text-slate-500 mt-0.5">📍 {selected.recipientAddress}, {selected.recipientCity}</p>
            </div>
            <button onClick={() => setSelected(null)} className="text-slate-500 text-xl">✕</button>
          </div>
          <div className="flex gap-2 mt-3">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selected.recipientAddress + ', ' + selected.recipientCity)}`}
              target="_blank" rel="noopener noreferrer"
              className="flex-1 py-2.5 bg-primary hover:bg-blue-700 text-white text-sm font-bold rounded-xl text-center transition"
            >
              🧭 Naviga
            </a>
            <button
              onClick={() => navigate(`/delivery/${selected.id}`)}
              className="flex-1 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-bold rounded-xl transition"
            >
              📦 Dettagli
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border-t border-slate-200 px-4 py-3">
          <p className="text-xs text-slate-500 text-center">Tocca un marker per vedere i dettagli</p>
          <div className="flex gap-3 justify-center mt-2 flex-wrap">
            {[['ASSIGNED','Assegnato'],['IN_TRANSIT','In transito'],['DELIVERED','Consegnato']].map(([s, l]) => (
              <div key={s} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full" style={{ background: STATUS_COLOR[s] }} />
                <span className="text-xs text-slate-600">{l}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
