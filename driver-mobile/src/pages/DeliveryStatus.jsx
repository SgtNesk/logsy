import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchAPI, getAuthHeaders, API_URL } from '../utils/api';
import { emitParcelUpdate } from '../utils/socket';

const STATUS_FLOW   = ['PENDING','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED'];
const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};
const STATUS_NEXT = {
  ASSIGNED:'PICKED_UP', PICKED_UP:'IN_TRANSIT',
};
const ACTION_CONFIG = {
  ASSIGNED:  { label:'📦 Ritiro pacco dal magazzino', color:'from-violet-600 to-violet-700', confirm: false },
  PICKED_UP: { label:'🚗 Inizia consegna',            color:'from-orange-500 to-orange-600', confirm: false },
  IN_TRANSIT:{ label:'✅ Conferma consegna',          color:'from-blue-600 to-blue-700',     confirm: true  },
};

export default function DeliveryStatus() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [parcel, setParcel]       = useState(null);
  const [location, setLocation]   = useState(null);
  const [photo, setPhoto]         = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [notes, setNotes]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [step, setStep]           = useState('detail'); // detail | confirm | done

  const canvasRef  = useRef(null);
  const isDrawing  = useRef(false);
  const [hasSig, setHasSig] = useState(false);

  useEffect(() => { fetchParcel(); getLocation(); }, [id]);

  const fetchParcel = async () => {
    try {
      const r = await fetchAPI(`/api/parcels/${id}`);
      if (!r.ok) throw new Error();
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
      if (!r.ok) { const d = await r.json(); throw new Error(d.error || 'Errore'); }
      await fetchParcel();
      emitParcelUpdate(id, newStatus, location);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // Canvas
  const initCanvas = useCallback((node) => {
    if (!node) return;
    canvasRef.current = node;
    const ctx = node.getContext('2d');
    ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 2.5;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, node.width, node.height);
  }, []);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src  = e.touches ? e.touches[0] : e;
    return { x: (src.clientX - rect.left) * (canvas.width / rect.width), y: (src.clientY - rect.top) * (canvas.height / rect.height) };
  };
  const startDraw = (e) => { e.preventDefault(); isDrawing.current = true; const ctx = canvasRef.current.getContext('2d'); const {x,y} = getPos(e, canvasRef.current); ctx.beginPath(); ctx.moveTo(x,y); };
  const draw      = (e) => { if (!isDrawing.current) return; e.preventDefault(); const ctx = canvasRef.current.getContext('2d'); const {x,y} = getPos(e, canvasRef.current); ctx.lineTo(x,y); ctx.stroke(); setHasSig(true); };
  const endDraw   = () => { isDrawing.current = false; };
  const clearSig  = () => { const c = canvasRef.current; const ctx = c.getContext('2d'); ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, c.width, c.height); setHasSig(false); };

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

  const submitDelivery = async () => {
    if (!hasSig || !photo) { setError('Firma e foto obbligatorie.'); return; }
    setLoading(true); setError('');
    try {
      const sigBlob = await new Promise(resolve => canvasRef.current.toBlob(resolve, 'image/png'));
      const form = new FormData();
      form.append('photo', photoFile, photoFile.name);
      form.append('signature', sigBlob, 'signature.png');
      if (notes)    form.append('notes', notes);
      if (location) form.append('location', JSON.stringify(location));

      const token = localStorage.getItem('token');
      const r = await fetch(`${API_URL}/api/parcels/${id}/mark-delivered`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!r.ok) { const d = await r.json(); throw new Error(d.error || 'Errore'); }
      emitParcelUpdate(id, 'DELIVERED', location);
      setStep('done');
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  // ── DONE ─────────────────────────────────────────────────────────────────
  if (step === 'done') return (
    <div className="min-h-screen flex items-center justify-center bg-surface-2">
      <div className="text-center p-8 animate-fade-in">
        <div className="text-7xl mb-4">✅</div>
        <h2 className="text-2xl font-bold text-white mb-2">Consegnato!</h2>
        <p className="text-slate-400 mb-8">#{parcel?.code} consegnato con successo</p>
        <button onClick={() => navigate('/')} className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-2xl font-bold text-lg">
          ← Torna alle consegne
        </button>
      </div>
    </div>
  );

  // ── LOADING / ERROR ───────────────────────────────────────────────────────
  if (error && !parcel) return (
    <div className="min-h-screen flex items-center justify-center bg-surface-2 p-4">
      <div className="text-center">
        <p className="text-5xl mb-4">💔</p>
        <p className="text-red-400 font-semibold mb-4">{error}</p>
        <button onClick={() => navigate('/')} className="text-primary underline">← Torna indietro</button>
      </div>
    </div>
  );

  if (!parcel) return (
    <div className="min-h-screen flex items-center justify-center bg-surface-2">
      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const actionCfg = ACTION_CONFIG[parcel.status];
  const nextStatus = STATUS_NEXT[parcel.status];
  const stepIdx = STATUS_FLOW.indexOf(parcel.status);

  // ── CONFIRM (IN_TRANSIT → DELIVERED) ─────────────────────────────────────
  if (step === 'confirm') return (
    <div className="min-h-screen bg-surface-2 pb-8">
      <header className="bg-surface px-4 pt-10 pb-4 flex items-center gap-3 shadow-lg">
        <button onClick={() => setStep('detail')} className="text-2xl text-slate-300">←</button>
        <h1 className="font-bold text-white">Conferma consegna</h1>
        <span className="ml-auto text-xs text-slate-400">#{parcel.code}</span>
      </header>

      <div className="px-4 py-6 space-y-4">
        {error && <div className="bg-red-900/50 border border-red-700 rounded-xl p-3 text-red-300 text-sm">{error}</div>}

        {/* Photo */}
        <div className="bg-surface rounded-2xl p-4">
          <h3 className="font-bold text-white mb-3">📸 Foto prova</h3>
          {photo ? (
            <div>
              <img src={photo} alt="prova" className="w-full rounded-xl mb-3 max-h-52 object-cover" />
              <button onClick={capturePhoto} className="w-full py-2 bg-surface-3 text-slate-300 rounded-xl text-sm">🔄 Rifai foto</button>
            </div>
          ) : (
            <button onClick={capturePhoto} className="w-full py-4 bg-surface-3 hover:bg-slate-600 text-white rounded-xl font-semibold transition">
              📸 Scatta foto
            </button>
          )}
        </div>

        {/* Signature */}
        <div className="bg-surface rounded-2xl p-4">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-bold text-white">✍️ Firma del destinatario</h3>
            <button onClick={clearSig} className="text-xs text-red-400">Cancella</button>
          </div>
          <p className="text-xs text-slate-500 mb-2">Firma con il dito nell'area sottostante</p>
          <canvas
            ref={initCanvas}
            width={640} height={180}
            className="w-full rounded-xl border border-surface-3 touch-none"
            onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
            onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
          />
          <p className={`text-xs mt-1 text-center ${hasSig ? 'text-green-400' : 'text-slate-500'}`}>
            {hasSig ? '✅ Firma acquisita' : '↑ Firma nell\'area'}
          </p>
        </div>

        {/* Notes */}
        <div className="bg-surface rounded-2xl p-4">
          <h3 className="font-bold text-white mb-2">📝 Note (opzionale)</h3>
          <textarea
            value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Es. Lasciato al portiere…"
            className="w-full bg-surface-3 text-white placeholder-slate-500 px-3 py-2 rounded-xl text-sm border border-transparent focus:border-primary outline-none"
            rows="3"
          />
        </div>

        <button
          onClick={submitDelivery}
          disabled={loading || !hasSig || !photo}
          className="w-full bg-gradient-to-r from-green-600 to-emerald-600 disabled:from-slate-700 disabled:to-slate-700 text-white font-bold py-4 rounded-2xl text-lg transition-all disabled:text-slate-500"
        >
          {loading ? '⏳ Invio in corso…' : '✅ Conferma consegna'}
        </button>
        {(!photo || !hasSig) && (
          <p className="text-center text-xs text-slate-500">
            {!photo && '📸 Foto richiesta · '}{!hasSig && '✍️ Firma richiesta'}
          </p>
        )}
      </div>
    </div>
  );

  // ── DETAIL (default) ──────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-surface-2 pb-32">
      <header className="bg-surface px-4 pt-10 pb-4 flex items-center gap-3 shadow-lg">
        <button onClick={() => navigate('/')} className="text-2xl text-slate-300">←</button>
        <div className="flex-1">
          <h1 className="font-bold text-white">#{parcel.code}</h1>
          <p className="text-xs text-slate-400">{parcel.recipientName}</p>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
          parcel.status === 'DELIVERED' ? 'bg-green-900 text-green-300' :
          parcel.status === 'IN_TRANSIT' ? 'bg-blue-900 text-blue-300' :
          parcel.status === 'FAILED' ? 'bg-red-900 text-red-300' :
          'bg-surface-3 text-slate-300'
        }`}>{STATUS_LABELS[parcel.status]}</span>
      </header>

      <div className="px-4 py-5 space-y-4">
        {error && <div className="bg-red-900/50 border border-red-700 rounded-xl p-3 text-red-300 text-sm">{error}</div>}

        {/* Progress stepper */}
        <div className="bg-surface rounded-2xl p-4">
          <div className="flex items-center">
            {STATUS_FLOW.map((s, i) => (
              <div key={s} className="flex items-center flex-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  stepIdx >= i ? 'bg-primary text-white' : 'bg-surface-3 text-slate-500'
                }`}>{stepIdx > i ? '✓' : i + 1}</div>
                {i < STATUS_FLOW.length - 1 && (
                  <div className={`flex-1 h-0.5 transition-all ${stepIdx > i ? 'bg-primary' : 'bg-surface-3'}`} />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1">
            {STATUS_FLOW.map((s, i) => (
              <span key={s} className={`text-[9px] ${parcel.status === s ? 'text-primary font-bold' : 'text-slate-600'}`}>
                {STATUS_LABELS[s]?.split(' ')[0]}
              </span>
            ))}
          </div>
        </div>

        {/* Parcel info */}
        <div className="bg-surface rounded-2xl p-4 space-y-2.5">
          <h2 className="font-bold text-white">📦 Dettagli consegna</h2>
          {[
            ['Destinatario', parcel.recipientName],
            ['Indirizzo', `${parcel.recipientAddress}, ${parcel.recipientCity} ${parcel.recipientZip}`],
            ['Telefono', parcel.recipientPhone],
            ['Descrizione', parcel.description],
            ['Peso', `${parcel.weight} kg`],
          ].map(([k, v]) => v && (
            <div key={k} className="flex justify-between gap-4">
              <span className="text-slate-500 text-sm shrink-0">{k}</span>
              {k === 'Telefono' ? (
                <a href={`tel:${v}`} className="text-primary text-sm font-medium text-right">{v}</a>
              ) : (
                <span className="text-white text-sm text-right">{v}</span>
              )}
            </div>
          ))}
        </div>

        {/* Maps link */}
        {parcel.recipientAddress && (
          <a
            href={`https://www.google.com/maps/search/${encodeURIComponent(`${parcel.recipientAddress}, ${parcel.recipientCity}`)}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3 bg-surface rounded-2xl text-slate-300 hover:text-white transition font-medium text-sm"
          >
            🗺️ Apri in Google Maps
          </a>
        )}

        {/* Location */}
        {location && (
          <div className="bg-surface-3 rounded-xl px-4 py-3 flex items-center gap-3">
            <span className="text-lg">📍</span>
            <div>
              <p className="text-xs text-slate-400 font-mono">{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</p>
              <p className="text-xs text-slate-500">Precisione ±{location.accuracy?.toFixed(0)}m</p>
            </div>
          </div>
        )}

        {/* DELIVERED */}
        {parcel.status === 'DELIVERED' && (
          <div className="bg-green-900/30 border border-green-700 rounded-2xl p-5 text-center">
            <div className="text-4xl mb-2">✅</div>
            <p className="font-bold text-green-300">Pacco consegnato</p>
            {parcel.deliveredAt && (
              <p className="text-xs text-green-400/70 mt-1">{new Date(parcel.deliveredAt).toLocaleString('it-IT')}</p>
            )}
            {parcel.proofPhotoUrl && (
              <img src={parcel.proofPhotoUrl} alt="prova" className="w-full rounded-xl mt-3 max-h-32 object-cover" />
            )}
          </div>
        )}
      </div>

      {/* Sticky action button */}
      {actionCfg && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-surface-2/90 backdrop-blur border-t border-surface-3">
          <button
            onClick={() => {
              if (actionCfg.confirm) setStep('confirm');
              else advanceStatus(nextStatus);
            }}
            disabled={loading}
            className={`w-full py-4 rounded-2xl font-bold text-lg text-white bg-gradient-to-r ${actionCfg.color} disabled:from-slate-700 disabled:to-slate-700 transition-all shadow-xl`}
          >
            {loading ? '⏳ Aggiornamento…' : actionCfg.label}
          </button>
        </div>
      )}
    </div>
  );
}
