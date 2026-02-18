import { useState, useEffect, useRef } from 'react';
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
  const navigate = useNavigate();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef([]);

  useEffect(() => {
    fetchAPI('/api/parcels/my-deliveries')
      .then(r => r.json())
      .then(d => setParcels(d.parcels || []));

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        p => setPosition([p.coords.latitude, p.coords.longitude]),
        () => setPosition([41.9028, 12.4964]), // Roma fallback
      );
    }
  }, []);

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

    // Parcel markers
    markersRef.current = [];
    parcels.forEach((p, idx) => {
      if (!p.recipientAddress) return;
      // Jitter position since we don't have geocoded coordinates
      const lat = position[0] + (Math.random() - 0.5) * 0.08;
      const lng = position[1] + (Math.random() - 0.5) * 0.08;
      const color = STATUS_COLOR[p.status] || '#9ca3af';
      const marker = L.marker([lat, lng], { icon: makeIcon(color, p.routeOrder || idx + 1) })
        .addTo(map)
        .on('click', () => setSelected(p));
      markersRef.current.push({ parcel: p, marker, lat, lng });
    });

    return () => { map.remove(); mapInstance.current = null; };
  }, [position, parcels]);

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
