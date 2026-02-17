import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchAPI, getAuthHeaders } from '../utils/api';
import { emitParcelUpdate } from '../utils/socket';

const STATUS_FLOW = ['PENDING','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED'];
const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};
const STATUS_NEXT = {
  ASSIGNED:'PICKED_UP', PICKED_UP:'IN_TRANSIT', IN_TRANSIT:'DELIVERED',
};

export default function DeliveryStatus() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [parcel, setParcel]       = useState(null);
  const [location, setLocation]   = useState(null);
  const [photo, setPhoto]         = useState(null);     // base64 preview
  const [photoFile, setPhotoFile] = useState(null);     // File object
  const [notes, setNotes]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [step, setStep]           = useState('detail'); // detail | confirm | done

  // Canvas signature
  const canvasRef     = useRef(null);
  const isDrawing     = useRef(false);
  const [hasSig, setHasSig] = useState(false);

  useEffect(() => { fetchParcel(); getLocation(); }, [id]);

  const fetchParcel = async () => {
    try {
      const r = await fetchAPI(`/api/parcels/${id}`);
      if (!r.ok) throw new Error('Not found');
      setParcel(await r.json());
    } catch { setError('Impossibile caricare il pacco.'); }
  };

  const getLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        p => setLocation({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
        () => {}
      );
    }
  };

  // ── Intermediate status advance (ASSIGNED→PICKED_UP, PICKED_UP→IN_TRANSIT) ─
  const advanceStatus = async (newStatus) => {
    setLoading(true); setError('');
    try {
      const csrfR = await fetchAPI('/api/auth/csrf-token');
      const { csrfToken } = await csrfR.json();
      const r = await fetchAPI(`/api/parcels/${id}/status`, {
        method: 'PATCH',
        headers: { ...getAuthHeaders(), 'Content-Type':'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.error||'Errore'); }
      await fetchParcel();
      emitParcelUpdate(id, newStatus, location);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ── Canvas signature ──────────────────────────────────────────────────────
  const initCanvas = useCallback((node) => {
    if (!node) return;
    canvasRef.current = node;
    const ctx = node.getContext('2d');
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src  = e.touches ? e.touches[0] : e;
    return { x: src.clientX - rect.left, y: src.clientY - rect.top };
  };

  const startDraw = (e) => {
    e.preventDefault();
    isDrawing.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const {x,y} = getPos(e, canvasRef.current);
    ctx.beginPath(); ctx.moveTo(x,y);
  };
  const draw = (e) => {
    if (!isDrawing.current) return;
    e.preventDefault();
    const ctx = canvasRef.current.getContext('2d');
    const {x,y} = getPos(e, canvasRef.current);
    ctx.lineTo(x,y); ctx.stroke();
    setHasSig(true);
  };
  const endDraw = () => { isDrawing.current = false; };

  const clearSig = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setHasSig(false);
  };

  // ── Photo capture ─────────────────────────────────────────────────────────
  const capturePhoto = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onload = ev => setPhoto(ev.target.result);
      reader.readAsDataURL(file);
    };
    input.click();
  };

  // ── Submit mark-delivered ─────────────────────────────────────────────────
  const submitDelivery = async () => {
    if (!hasSig || !photo) { setError('Firma e foto obbligatorie.'); return; }
    setLoading(true); setError('');
    try {
      // Convert canvas signature to Blob
      const sigBlob = await new Promise(resolve =>
        canvasRef.current.toBlob(resolve, 'image/png')
      );

      const form = new FormData();
      form.append('photo', photoFile, photoFile.name);
      form.append('signature', sigBlob, 'signature.png');
      if (notes) form.append('notes', notes);
      if (location) form.append('location', JSON.stringify(location));

      const token = localStorage.getItem('token');
      const r = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/parcels/${id}/mark-delivered`,
        { method:'PUT', headers:{ Authorization:`Bearer ${token}` }, body: form }
      );

      if (!r.ok) { const d = await r.json(); throw new Error(d.error||'Errore'); }

      emitParcelUpdate(id, 'DELIVERED', location);
      setStep('done');
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ─────────────────────────────────────────────────────────────────────────
  if (error && !parcel) return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-600 font-semibold">❌ {error}</p>
        <button onClick={() => navigate('/')} className="mt-4 text-blue-600 underline">← Torna indietro</button>
      </div>
    </div>
  );

  if (!parcel) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full"/>
    </div>
  );

  if (step === 'done') return (
    <div className="min-h-screen flex items-center justify-center bg-green-50">
      <div className="text-center p-8">
        <div className="text-6xl mb-4">✅</div>
        <h2 className="text-2xl font-bold text-green-800 mb-2">Consegna Confermata!</h2>
        <p className="text-green-700 mb-6">Pacco {parcel.code} consegnato con successo.</p>
        <button onClick={() => navigate('/')} className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold">
          ← Torna alle consegne
        </button>
      </div>
    </div>
  );

  const nextStatus = STATUS_NEXT[parcel.status];

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      {/* Header */}
      <header className="bg-gradient-to-r from-slate-900 to-slate-800 text-white sticky top-0 z-50 shadow-lg">
        <div className="px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-2xl">←</button>
          <div className="flex-1">
            <h1 className="font-bold">Pacco #{parcel.code}</h1>
            <p className="text-xs text-slate-300">{parcel.recipientName}</p>
          </div>
          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
            parcel.status === 'DELIVERED' ? 'bg-green-500 text-white' :
            parcel.status === 'IN_TRANSIT' ? 'bg-blue-500 text-white' :
            'bg-yellow-500 text-white'
          }`}>{STATUS_LABELS[parcel.status] || parcel.status}</span>
        </div>
      </header>

      <div className="px-4 py-6 space-y-5">
        {/* Error banner */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">{error}</div>
        )}

        {/* Status timeline */}
        <div className="bg-white rounded-lg shadow p-4">
          <h3 className="font-bold text-gray-800 mb-3 text-sm uppercase tracking-wide">Stato avanzamento</h3>
          <div className="flex items-center gap-1">
            {STATUS_FLOW.map((s, i) => (
              <div key={s} className="flex items-center flex-1">
                <div className={`w-full h-1.5 rounded-full ${
                  STATUS_FLOW.indexOf(parcel.status) >= i ? 'bg-blue-500' : 'bg-gray-200'
                }`}/>
                {i < STATUS_FLOW.length - 1 && null}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1">
            {STATUS_FLOW.map(s => (
              <span key={s} className={`text-xs ${parcel.status === s ? 'text-blue-600 font-bold' : 'text-gray-400'}`}>
                {STATUS_LABELS[s]?.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>

        {/* Parcel details */}
        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="font-bold text-gray-800 mb-3">📦 Dettagli consegna</h2>
          <div className="space-y-2 text-sm text-gray-700">
            <p><span className="font-medium">Destinatario:</span> {parcel.recipientName}</p>
            <p><span className="font-medium">Indirizzo:</span> {parcel.recipientAddress}, {parcel.recipientCity}</p>
            <p><span className="font-medium">Telefono:</span> <a href={`tel:${parcel.recipientPhone}`} className="text-blue-600">{parcel.recipientPhone}</a></p>
            <p><span className="font-medium">Descrizione:</span> {parcel.description}</p>
            <p><span className="font-medium">Peso:</span> {parcel.weight} kg</p>
          </div>
        </div>

        {/* Location */}
        {location && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
            <p className="font-semibold text-blue-800">📍 Posizione attuale</p>
            <p className="text-blue-700 font-mono text-xs mt-1">
              {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)} (±{location.accuracy?.toFixed(0)}m)
            </p>
          </div>
        )}

        {/* Intermediate status advance */}
        {nextStatus && parcel.status !== 'IN_TRANSIT' && (
          <button
            onClick={() => advanceStatus(nextStatus)}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-lg transition"
          >
            {loading ? '⏳ Aggiornando...' : `▶ Avanza a "${STATUS_LABELS[nextStatus]}"`}
          </button>
        )}

        {/* Delivery confirmation (only when IN_TRANSIT) */}
        {parcel.status === 'IN_TRANSIT' && (
          <>
            {/* Photo */}
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-bold text-gray-800 mb-3">📸 Foto prova consegna</h3>
              {photo ? (
                <div>
                  <img src={photo} alt="prova" className="w-full rounded-lg mb-3 max-h-48 object-cover border"/>
                  <button onClick={capturePhoto} className="w-full text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded transition">
                    🔄 Rifai foto
                  </button>
                </div>
              ) : (
                <button onClick={capturePhoto} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold">
                  📸 Scatta foto
                </button>
              )}
            </div>

            {/* Signature pad */}
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-800">✍️ Firma digitale</h3>
                <button onClick={clearSig} className="text-xs text-red-500 hover:text-red-700">Cancella</button>
              </div>
              <p className="text-xs text-gray-500 mb-2">Firma con il dito nell'area sottostante</p>
              <canvas
                ref={initCanvas}
                width={340} height={120}
                className="w-full border-2 border-dashed border-gray-300 rounded-lg bg-gray-50 touch-none"
                onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
                onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
              />
              {hasSig && <p className="text-xs text-green-600 mt-1 text-center">✅ Firma acquisita</p>}
              {!hasSig && <p className="text-xs text-gray-400 mt-1 text-center">⬆ Firma nell'area</p>}
            </div>

            {/* Notes */}
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-bold text-gray-800 mb-2">📝 Note (opzionale)</h3>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Es. Lasciato al portiere, consegna al vicino, ecc."
                className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 text-sm"
                rows="3"
              />
            </div>

            {/* Submit */}
            <button
              onClick={submitDelivery}
              disabled={loading || !hasSig || !photo}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-lg transition text-lg"
            >
              {loading ? '⏳ Invio in corso...' : '✅ Conferma consegna'}
            </button>

            {(!hasSig || !photo) && (
              <p className="text-xs text-center text-gray-500">
                {!photo && '📸 Foto richiesta · '}{!hasSig && '✍️ Firma richiesta'}
              </p>
            )}
          </>
        )}

        {/* Already delivered */}
        {parcel.status === 'DELIVERED' && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
            <div className="text-4xl mb-2">✅</div>
            <p className="font-bold text-green-800">Pacco già consegnato</p>
            {parcel.deliveredAt && (
              <p className="text-sm text-green-700 mt-1">
                {new Date(parcel.deliveredAt).toLocaleString('it-IT')}
              </p>
            )}
            {parcel.proofPhotoUrl && (
              <img src={parcel.proofPhotoUrl} alt="prova" className="w-full rounded-lg mt-3 max-h-32 object-cover"/>
            )}
          </div>
        )}

        {/* Failed / Returned */}
        {['FAILED','RETURNED'].includes(parcel.status) && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
            <p className="font-bold text-red-800">⚠️ Consegna {STATUS_LABELS[parcel.status]}</p>
          </div>
        )}

      </div>
    </div>
  );
}
