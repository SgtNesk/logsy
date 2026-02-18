import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';
import BottomNav from '../components/BottomNav';

// Leaflet CSS
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

const STATUS_COLOR = {
  PENDING:'#facc15', ASSIGNED:'#a78bfa', PICKED_UP:'#fb923c',
  IN_TRANSIT:'#60a5fa', DELIVERED:'#4ade80', FAILED:'#f87171', RETURNED:'#9ca3af',
};
const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};

function makeIcon(color, number) {
  return L.divIcon({
    className: '',
    iconAnchor: [16, 16],
    html: `<div style="
      width:32px;height:32px;border-radius:50%;
      background:${color};border:3px solid white;
      display:flex;align-items:center;justify-content:center;
      font-weight:bold;font-size:12px;color:#0f172a;
      box-shadow:0 2px 8px rgba(0,0,0,0.5);
    ">${number}</div>`,
  });
}

function driverIcon() {
  return L.divIcon({
    className: '',
    iconAnchor: [20, 20],
    html: `<div style="
      width:40px;height:40px;border-radius:50%;
      background:#3b82f6;border:3px solid white;
      display:flex;align-items:center;justify-content:center;
      font-size:18px;
      box-shadow:0 2px 12px rgba(59,130,246,0.7);
    ">🚗</div>`,
  });
}

export default function MapView() {
  const [parcels, setParcels] = useState([]);
  const [position, setPosition] = useState(null);
  const [selected, setSelected] = useState(null);
  const [geoCoords, setGeoCoords] = useState({}); // parcel.code → [lat, lng]
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);
  const geocodeCache = useRef({}); // address key → [lat, lng]

  // L8: Nominatim geocoding with cache and rate-limiting
  const geocodeAddress = useCallback(async (address, city, province) => {
    const key = `${address},${city}`.toLowerCase();
    if (geocodeCache.current[key]) return geocodeCache.current[key];
    try {
      const q = encodeURIComponent(`${address}, ${city}, ${province || ''}, Italy`);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1`,
        { headers: { 'User-Agent': 'Logsy-Driver-App/1.0 (logistics@logsy.app)' } }
      );
      const data = await res.json();
      if (data && data[0]) {
        const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        geocodeCache.current[key] = coords;
        return coords;
      }
    } catch {
      // silently fall back to null
    }
    return null;
  }, []);

  useEffect(() => {
    fetchAPI('/api/parcels/my-deliveries')
      .then(r => r.json())
      .then(d => setParcels(d.parcels || []));

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        p => setPosition([p.coords.latitude, p.coords.longitude]),
        () => setPosition([41.9028, 12.4964]), // Roma fallback
      );
    } else {
      setPosition([41.9028, 12.4964]);
    }
  }, []);

  // Geocode addresses after parcels are loaded
  useEffect(() => {
    if (!parcels.length) return;
    const delay = (ms) => new Promise(r => setTimeout(r, ms));
    (async () => {
      const results = {};
      for (const p of parcels) {
        if (!p.recipientAddress) continue;
        const coords = await geocodeAddress(p.recipientAddress, p.recipientCity, p.recipientProvince);
        if (coords) results[p.code] = coords;
        await delay(1100); // Nominatim ToS: max 1 request/sec
      }
      setGeoCoords(prev => ({ ...prev, ...results }));
    })();
  }, [parcels, geocodeAddress]);

  useEffect(() => {
    if (!mapRef.current || !position) return;

    if (mapInstance.current) {
      mapInstance.current.remove();
    }

    const map = L.map(mapRef.current, { zoomControl: false }).setView(position, 13);
    mapInstance.current = map;

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap © CARTO',
      subdomains: 'abcd', maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Driver marker
    L.marker(position, { icon: driverIcon() })
      .addTo(map)
      .bindPopup('<b>La tua posizione</b>');

    // Parcel markers — use geocoded coordinates, fall back to jitter
    markersRef.current = [];
    parcels.forEach((p, idx) => {
      if (!p.recipientAddress) return;
      const geocoded = geoCoords[p.code];
      const lat = geocoded ? geocoded[0] : position[0] + (Math.random() - 0.5) * 0.08;
      const lng = geocoded ? geocoded[1] : position[1] + (Math.random() - 0.5) * 0.08;
      const color = STATUS_COLOR[p.status] || '#9ca3af';
      const marker = L.marker([lat, lng], { icon: makeIcon(color, p.routeOrder || idx + 1) })
        .addTo(map)
        .on('click', () => setSelected(p));
      markersRef.current.push({ parcel: p, marker, lat, lng });
    });

    return () => { map.remove(); mapInstance.current = null; };
  }, [position, parcels, geoCoords]);

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col">
      <header className="bg-surface px-4 pt-10 pb-4 shadow-lg flex items-center gap-3">
        <span className="text-2xl">🗺️</span>
        <h1 className="font-bold text-white text-lg">Mappa consegne</h1>
        <span className="ml-auto text-xs text-slate-400">{parcels.length} stop</span>
      </header>

      {/* Map */}
      <div ref={mapRef} className="flex-1" style={{ minHeight: '55vh' }} />

      {/* Selected parcel panel */}
      {selected ? (
        <div className="bg-surface border-t border-surface-3 px-4 py-4 animate-slide-up">
          <div className="flex justify-between items-start mb-2">
            <div>
              <p className="font-bold text-white">#{selected.code}</p>
              <p className="text-sm text-slate-400">{selected.recipientName}</p>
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
              className="flex-1 py-2.5 bg-surface-3 hover:bg-slate-600 text-white text-sm font-bold rounded-xl transition"
            >
              📦 Dettagli
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-surface border-t border-surface-3 px-4 py-3">
          <p className="text-xs text-slate-400 text-center">Tocca un marker per vedere i dettagli</p>
          {/* Legend */}
          <div className="flex gap-3 justify-center mt-2 flex-wrap">
            {[['ASSIGNED','Assegnato'],['IN_TRANSIT','In transito'],['DELIVERED','Consegnato']].map(([s, l]) => (
              <div key={s} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full" style={{ background: STATUS_COLOR[s] }} />
                <span className="text-xs text-slate-500">{l}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
