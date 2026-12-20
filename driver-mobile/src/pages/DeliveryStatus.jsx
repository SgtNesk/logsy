import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';
import { useParcels } from '../context/ParcelsContext';
import BackHeader from '../components/BackHeader';

const STATUS_FLOW   = ['PENDING','ASSIGNED','PICKED_UP','IN_TRANSIT','DELIVERED'];
const STATUS_LABELS = {
  PENDING:'In attesa', ASSIGNED:'Assegnato', PICKED_UP:'Ritirato',
  IN_TRANSIT:'In transito', DELIVERED:'Consegnato', FAILED:'Fallito', RETURNED:'Reso',
};
const STATUS_COLOR = {
  DELIVERED:'bg-green-100 text-green-700',
  IN_TRANSIT:'bg-blue-100 text-blue-700',
  PICKED_UP:'bg-orange-100 text-orange-700',
  FAILED:'bg-red-100 text-red-700',
};

// ── Swipe-to-confirm button ───────────────────────────────────────────────
function SwipeConfirm({ onConfirm, label = 'Scorri per confermare →', disabled }) {
  const trackRef  = useRef(null);
  const thumbRef  = useRef(null);
  const startX    = useRef(0);
  const isDragging = useRef(false);
  const [progress, setProgress] = useState(0);
  const pending = useRef(false);

  const reset = () => { setProgress(0); isDragging.current = false; };

  const onStart = (clientX) => {
    if (disabled || pending.current) return;
    isDragging.current = true;
    startX.current = clientX;
  };
  const onMove = (clientX) => {
    if (!isDragging.current) return;
    const track = trackRef.current;
    if (!track) return;
    const maxW = track.offsetWidth - 64; // thumb 56px + padding
    const dx = Math.max(0, Math.min(clientX - startX.current, maxW));
    setProgress(dx / maxW);
  };
  const onEnd = async () => {
    if (!isDragging.current || pending.current) return;
    if (progress < 0.85 || disabled) return reset();
    isDragging.current = false;
    pending.current = true;
    try {
      await onConfirm();
    } finally {
      pending.current = false;
      reset();
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative h-14 rounded-2xl overflow-hidden select-none ${
        disabled ? 'bg-slate-200 opacity-70 cursor-not-allowed' : 'bg-blue-100 cursor-pointer'
      }`}
      onMouseDown={e => onStart(e.clientX)}
      onMouseMove={e => onMove(e.clientX)}
      onMouseUp={onEnd}
      onMouseLeave={reset}
      onTouchStart={e => onStart(e.touches[0].clientX)}
      onTouchMove={e => onMove(e.touches[0].clientX)}
      onTouchEnd={onEnd} onTouchCancel={reset} style={{touchAction:"pan-y"}}
    >
      {/* Fill */}
      <div
        className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-green-700 to-emerald-600 transition-none rounded-2xl"
        style={{ width: `${progress * 100}%` }}
      />
      {/* Label */}
      <p className={`absolute inset-0 flex items-center justify-center text-xs pl-14 pr-2 text-center font-bold transition-opacity ${
        progress > 0.4 ? 'text-white' : 'text-slate-700'
      }`}>
        {label}
      </p>
      {/* Thumb */}
      <div
        ref={thumbRef}
        className="absolute top-1 bottom-1 w-12 bg-white rounded-xl shadow-lg flex items-center justify-center text-slate-800 text-xl font-bold transition-none"
        style={{ left: `${4 + progress * (trackRef.current ? (trackRef.current.offsetWidth - 64) : 200)}px` }}
      >
        ›
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────
export default function DeliveryStatus() {
  const { id } = useParams();
  return <ParcelScreen key={id} id={id} />;
}

function ParcelScreen({id}) {
  const navigate = useNavigate();

  const { parcels: allParcels, fetchParcels: ctxFetch, loading: refreshing, loadError } = useParcels();

  const [parcel, setParcel]     = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  // steps: detail | scan_check | confirm_delivery | done
  const [step, setStep] = useState('detail');

  // Scan doublecheck
  const [scanCode, setScanCode]     = useState('');
  const [scanOk, setScanOk]         = useState(false);
  const [scanErr, setScanErr]       = useState('');
  const scanRef = useRef(null);

  // Delivery proof
  const [photo, setPhoto]         = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [notes, setNotes]         = useState('');
  const [hasSig, setHasSig]       = useState(false);
  const canvasRef  = useRef(null);
  const isDrawing  = useRef(false);

  // Status override
  const [statusOverride, setStatusOverride] = useState('DELIVERED');

  useEffect(() => { fetchParcel(); getLocation(); }, [id]);
  useEffect(() => { if (step === 'scan_check') setTimeout(() => scanRef.current?.focus(), 200); }, [step]);

  const fetchParcel = async () => {
    try {
      const r = await fetchAPI(`/api/parcels/${id}`);
      if (!r.ok) throw new Error();
      setParcel(await r.json());
    } catch { setError('Impossibile caricare il pacco.'); }
  };

  const getLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      p => setLocation({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => {}
    );
  };

  const save = async (target, form) => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const endpoint = '/api/parcels/' + id + (form ? '/mark-delivered' : '/status');
      const response = await fetchAPI(endpoint, {
        method: form ? 'PUT' : 'PATCH',
        body: form || JSON.stringify({ status: target, note: notes.trim() || undefined }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || result.message || 'Salvataggio non riuscito.');
      const saved = form ? result.parcel : result;
      if (saved?.status !== target || String(saved.id) !== String(id)) {
        throw new Error('Esito non verificato. Ricarica il pacco.');
      }
      setParcel(previous => ({...previous, ...saved}));
      void ctxFetch(true);
      if (['DELIVERED','FAILED','RETURNED'].includes(target)) {
        setStatusOverride(target);
        setStep('done');
      }
    } catch (e) {
      setError(e instanceof TypeError ? 'Connessione interrotta. Verifica lo stato prima di riprovare.' : e.message);
    } finally { setLoading(false); }
  };

  // Next undelivered parcel
  const currentList = !refreshing && !loadError && allParcels.some(p =>
    String(p.id) === String(id) && p.status === statusOverride);
  const returnsDue = allParcels.filter(p => p.status === 'FAILED').length;
  const nextParcel = currentList && allParcels
    .filter(p => String(p.id) !== String(id) && !['DELIVERED','RETURNED','FAILED'].includes(p.status))
    .sort((a, b) => (a.routeOrder ?? 99) - (b.routeOrder ?? 99))[0] || null;

  // ── Canvas signature ────────────────────────────────────────────────────
  const initCanvas = useCallback((node) => {
    if (!node) return;
    canvasRef.current = node;
    const ctx = node.getContext('2d');
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, node.width, node.height);
  }, []);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const src  = e.touches ? e.touches[0] : e;
    return { x: (src.clientX - rect.left) * (canvas.width / rect.width), y: (src.clientY - rect.top) * (canvas.height / rect.height) };
  };
  const startDraw = (e) => { e.preventDefault(); isDrawing.current = true; const ctx = canvasRef.current.getContext('2d'); const {x,y} = getPos(e, canvasRef.current); ctx.beginPath(); ctx.moveTo(x,y); };
  const draw      = (e) => { if (!isDrawing.current) return; e.preventDefault(); const ctx = canvasRef.current.getContext('2d'); const {x,y} = getPos(e, canvasRef.current); ctx.lineTo(x,y); ctx.stroke(); setHasSig(true); };
  const endDraw   = () => { isDrawing.current = false; };
  const clearSig  = () => { const c = canvasRef.current; const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); setHasSig(false); };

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
    if (!hasSig || !photoFile || !canvasRef.current) return setError('Firma e foto obbligatorie.');
    try {
      const signature = await new Promise(resolve => canvasRef.current.toBlob(resolve, 'image/png'));
      if (!signature) throw new Error('Firma non acquisita. Riprova.');
      const form = new FormData();
      form.append('photo', photoFile, photoFile.name);
      form.append('signature', signature, 'signature.png');
      if (notes) form.append('notes', notes);
      if (location) form.append('location', JSON.stringify(location));
      await save('DELIVERED', form);
    } catch (e) { setError(e.message); }
  };

  // ─── STEP: DONE ────────────────────────────────────────────────────────
  if (step === 'done') return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-surface-2 px-6">
      <div className="text-center animate-fade-in">
        <div className="text-7xl mb-4">✅</div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">
          {statusOverride === 'DELIVERED' ? 'Consegna registrata' :
            statusOverride === 'FAILED' ? 'Mancata consegna registrata' : 'Reso registrato'}
        </h2>
        <p className="text-slate-500 mb-8">#{parcel?.code}</p>
      </div>

      {nextParcel ? (
        <div className="w-full max-w-sm space-y-3">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4">
            <p className="text-xs text-blue-700 font-semibold uppercase tracking-wider mb-1">Prossima fermata</p>
            <p className="font-bold text-slate-900">{nextParcel.recipientName}</p>
            <p className="text-sm text-slate-600 mt-0.5">📍 {nextParcel.recipientAddress}, {nextParcel.recipientCity}</p>
          </div>
          <a
            href={`https://www.google.com/maps/search/${encodeURIComponent(`${nextParcel.recipientAddress}, ${nextParcel.recipientCity}`)}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-lg rounded-2xl shadow-lg shadow-blue-900/40"
          >
            🗺️ Avvia navigazione →
          </a>
          <button
            onClick={() => navigate(`/delivery/${nextParcel.id}`)}
            className="w-full py-3 bg-white border border-slate-200 text-slate-800 font-semibold rounded-2xl"
          >
            Dettaglio fermata
          </button>
          <button onClick={() => navigate('/')} className="w-full py-2 text-slate-600 text-sm underline">
            ← Torna alla lista
          </button>
        </div>
      ) : (
        <div className="w-full max-w-sm space-y-3 text-center">
          <div role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-800">
            {refreshing ? 'Aggiornamento elenco…' : !currentList ? (
              <p>Riapri l’elenco per verificare le altre fermate.</p>
            ) : returnsDue ? (
              <p className="font-semibold text-amber-900">Pacchi da rendere al magazzino: {returnsDue}</p>
            ) : (
              <>
                <p className="font-bold">Riepilogo delle tue consegne</p>
                <div className="mt-3 flex justify-around">
                  <span>Consegnati: {allParcels.filter(p => p.status === 'DELIVERED').length}</span>
                  <span>Resi: {allParcels.filter(p => p.status === 'RETURNED').length}</span>
                </div>
              </>
            )}
          </div>
          <button onClick={() => navigate('/')} className="w-full py-4 bg-white border border-slate-200 text-slate-800 font-semibold rounded-2xl">
            ← Torna alla lista
          </button>
        </div>
      )}
    </div>
  );

  // ─── LOADING / ERROR ───────────────────────────────────────────────────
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

  const stepIdx = STATUS_FLOW.indexOf(parcel.status);

  // ─── STEP: SCAN_CHECK ─────────────────────────────────────────────────
  if (step === 'scan_check') return (
    <div className="min-h-screen bg-surface-2">
      <header className="bg-white px-4 pt-10 pb-4 flex items-center gap-3 shadow-sm border-b border-slate-200">
        <button onClick={() => setStep('detail')} className="text-2xl text-slate-600">←</button>
        <h1 className="font-bold text-slate-900">Verifica pacco</h1>
        <span className="ml-auto text-xs text-slate-500">#{parcel.code}</span>
      </header>

      <div className="px-4 py-8 flex flex-col items-center gap-6">
        {/* Parcel recap */}
        <div className="w-full bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500 text-sm">Destinatario</span>
            <span className="text-slate-900 font-semibold">{parcel.recipientName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 text-sm">Indirizzo</span>
            <span className="text-slate-800 text-sm text-right">{parcel.recipientAddress}, {parcel.recipientCity}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500 text-sm">Codice</span>
            <span className="font-mono text-primary font-bold">{parcel.code}</span>
          </div>
        </div>

        <div className="w-full text-center">
          <div className="text-5xl mb-3">📦</div>
          <p className="text-slate-900 font-bold text-lg">Scansiona l'etichetta del pacco</p>
          <p className="text-slate-500 text-sm mt-1">Verifica che sia il pacco corretto prima di consegnare</p>
        </div>

        <form onSubmit={(e) => {
          e.preventDefault();
          const code = scanCode.trim().toUpperCase();
          if (code === parcel.code || code === parcel.numeroTracking) {
            setScanOk(true); setScanErr('');
          } else {
            setScanErr('⚠️ Codice non corrisponde! Verifica il pacco.');
            setScanCode('');
          }
        }} className="w-full flex flex-col gap-3">
          <input
            ref={scanRef}
            type="text"
            value={scanCode}
            onChange={e => { setScanCode(e.target.value.toUpperCase()); setScanErr(''); setScanOk(false); }}
            placeholder={parcel.code}
            autoFocus
            className={`w-full rounded-2xl px-4 py-4 text-center font-mono text-xl tracking-widest focus:outline-none border-2 ${
              scanOk ? 'bg-green-50 border-green-500 text-green-700'
              : scanErr ? 'bg-red-50 border-red-500 text-red-700'
              : 'bg-white border-primary text-slate-900'
            }`}
          />
          {scanOk && <p className="text-center text-green-400 font-bold text-lg animate-fade-in">✅ Pacco verificato!</p>}
          {scanErr && <p className="text-center text-red-400 font-semibold animate-fade-in">{scanErr}</p>}
          {!scanOk && <button type="submit" className="w-full py-4 bg-primary text-white font-bold rounded-2xl">Verifica codice</button>}
        </form>

        {scanOk && (
          <button
            onClick={() => setStep('confirm_delivery')}
            className="w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold text-lg rounded-2xl shadow-lg shadow-green-900/40 animate-fade-in"
          >
            Procedi alla consegna →
          </button>
        )}
      </div>
    </div>
  );

  // ─── STEP: CONFIRM_DELIVERY ────────────────────────────────────────────
  if (step === 'confirm_delivery') return (
    <div className="min-h-screen bg-surface-2 pb-8">
      <header className="bg-white px-4 pt-10 pb-4 flex items-center gap-3 shadow-sm border-b border-slate-200">
        <button onClick={() => setStep('scan_check')} className="text-2xl text-slate-600">←</button>
        <h1 className="font-bold text-slate-900">Conferma consegna</h1>
        <span className="ml-auto text-xs text-slate-500">#{parcel.code}</span>
      </header>

      <div className="px-4 py-5 space-y-4">
        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-800 text-sm">
            <strong className="block mb-1">Esito non confermato</strong>{error}
            <button type="button" onClick={() => {setError(''); setStep('detail'); fetchParcel();}}
              className="mt-2 block font-semibold underline">Ricarica il pacco</button>
          </div>
        )}

        {/* Destinatario recap */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-slate-500 text-xs mb-1">Stai consegnando a</p>
          <p className="font-bold text-slate-900 text-lg">{parcel.recipientName}</p>
          <p className="text-slate-500 text-sm">📍 {parcel.recipientAddress}, {parcel.recipientCity}</p>
          {parcel.recipientPhone && (
            <a href={`tel:${parcel.recipientPhone}`} className="text-primary text-sm mt-1 inline-block">📞 {parcel.recipientPhone}</a>
          )}
        </div>

        {/* Status selector */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="font-bold text-slate-900 mb-3">Esito della consegna</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { s:'DELIVERED', label:'✅ Consegnato',  color:'border-green-500 bg-green-50 text-green-700' },
              { s:'FAILED',    label:'Non consegnato',      color:'border-red-500   bg-red-50   text-red-700'   },
            ].map(({ s, label, color }) => (
              <button
                key={s}
                disabled={loading} aria-pressed={statusOverride === s}
                onClick={() => { if (s !== statusOverride) { setHasSig(false); setStatusOverride(s); setError(''); } }}
                className={`py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                  statusOverride === s ? color : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Photo — solo per DELIVERED */}
        {statusOverride === 'DELIVERED' && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="font-bold text-slate-900 mb-3">📸 Foto prova consegna</h3>
              {photo ? (
                <div>
                  <img src={photo} alt="prova" className="w-full rounded-xl mb-3 max-h-52 object-cover" />
                  <button onClick={capturePhoto} className="w-full py-2 bg-slate-100 text-slate-700 rounded-xl text-sm">🔄 Rifai foto</button>
                </div>
              ) : (
                <button onClick={capturePhoto} className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold transition">
                  📸 Scatta foto
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-slate-900">✍️ Firma destinatario</h3>
                <button onClick={clearSig} className="text-xs text-red-400">Cancella</button>
              </div>
              <p className="text-xs text-slate-500 mb-2">Firma con il dito</p>
              <canvas
                ref={initCanvas}
                width={640} height={160}
                className="w-full rounded-xl border border-slate-200 touch-none"
                onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
                onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
              />
              <p className={`text-xs mt-1 text-center ${hasSig ? 'text-green-400' : 'text-slate-500'}`}>
                {hasSig ? '✅ Firma acquisita' : '↑ Firma nell\'area'}
              </p>
            </div>
          </>
        )}

        {/* Note */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h3 className="font-bold text-slate-900 mb-2">📝 Note (opzionale)</h3>
          <textarea
            value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Es. Lasciato al portiere, citofono N.3…"
            className="w-full bg-slate-50 text-slate-900 placeholder-slate-400 px-3 py-2 rounded-xl text-sm border border-slate-200 focus:border-primary outline-none"
            rows="3"
          />
        </div>

        {/* Swipe confirm */}
        <SwipeConfirm
          disabled={loading || (statusOverride === 'DELIVERED' && (!photo || !hasSig))}
          label={loading ? 'Invio…' : 'Scorri per confermare'}
          onConfirm={() => statusOverride === 'DELIVERED' ? submitDelivery() : save('FAILED')}
        />
        {statusOverride === 'DELIVERED' && (!photo || !hasSig) && (
          <p className="text-center text-xs text-slate-500">
            {!photo && '📸 Foto richiesta'}{!photo && !hasSig && ' · '}{!hasSig && '✍️ Firma richiesta'}
          </p>
        )}
      </div>
    </div>
  );

  // ─── STEP: DETAIL (default) ────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-surface-2 pb-40 page-enter">
      <BackHeader
        title={`#${parcel.code}`}
        subtitle={parcel.recipientName}
        onBack={() => navigate('/')}
        rightAction={
          <span className={`text-xs px-3 py-1 rounded-full font-semibold ${STATUS_COLOR[parcel.status] || 'bg-slate-100 text-slate-700'}`}>
            {STATUS_LABELS[parcel.status]}
          </span>
        }
      />

      <div className="px-4 py-5 space-y-4">
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-700 text-sm">{error}</div>}

        {/* Progress stepper */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center">
            {STATUS_FLOW.map((s, i) => (
              <div key={s} className="flex items-center flex-1">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${stepIdx >= i ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {stepIdx > i ? '✓' : i + 1}
                </div>
                {i < STATUS_FLOW.length - 1 && <div className={`flex-1 h-0.5 transition-all ${stepIdx > i ? 'bg-primary' : 'bg-slate-200'}`} />}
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

        {/* Info pacco */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
          <h2 className="font-bold text-slate-900">📦 Dettagli consegna</h2>
          {[
            ['Destinatario', parcel.recipientName],
            ['Indirizzo', `${parcel.recipientAddress}, ${parcel.recipientCity} ${parcel.recipientZip || ''}`],
            ['Telefono', parcel.recipientPhone],
            ['Codice', parcel.code],
            ['Tracking', parcel.numeroTracking],
            ['Descrizione', parcel.description],
            ['Peso', parcel.weight ? `${parcel.weight} ${parcel.unitaPeso || 'kg'}` : null],
          ].map(([k, v]) => v && (
            <div key={k} className="flex justify-between gap-4">
              <span className="text-slate-500 text-sm shrink-0">{k}</span>
              {k === 'Telefono' ? (
                <a href={`tel:${v}`} className="text-primary text-sm font-medium text-right">{v}</a>
              ) : (
                <span className={`text-slate-900 text-sm text-right ${(k === 'Codice' || k === 'Tracking') ? 'font-mono' : ''}`}>{v}</span>
              )}
            </div>
          ))}
        </div>

        {/* Maps */}
        {parcel.recipientAddress && (
          <a
            href={`https://www.google.com/maps/search/${encodeURIComponent(`${parcel.recipientAddress}, ${parcel.recipientCity}`)}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-3.5 bg-gradient-to-r from-blue-700 to-indigo-700 text-white rounded-2xl font-bold shadow-lg"
          >
            🗺️ Avvia navigazione Google Maps
          </a>
        )}

        {/* Già consegnato */}
        {parcel.status === 'DELIVERED' && (
          <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center">
            <div className="text-4xl mb-2">✅</div>
            <p className="font-bold text-green-700">Pacco consegnato</p>
            {parcel.deliveredAt && (
              <p className="text-xs text-green-600 mt-1">{new Date(parcel.deliveredAt).toLocaleString('it-IT')}</p>
            )}
            {parcel.proofPhotoUrl && (
              <img src={parcel.proofPhotoUrl} alt="prova" className="w-full rounded-xl mt-3 max-h-32 object-cover" />
            )}
          </div>
        )}
      </div>

      {/* ── Sticky CTA ──────────────────────────────────────────────────── */}
      {['ASSIGNED','PICKED_UP','IN_TRANSIT','FAILED'].includes(parcel.status) && (
        <div className="fixed bottom-0 left-0 right-0 p-4 space-y-2 bg-slate-50/95 backdrop-blur border-t border-slate-200">
          {parcel.status === 'FAILED' && (
            <button disabled={loading} onClick={() => {
              if (window.confirm('Il pacco è stato restituito al magazzino?')) save('RETURNED');
            }} className="w-full rounded-2xl bg-slate-900 py-4 text-white font-semibold">Registra reso</button>
          )}
          {/* Step intermedi: ASSIGNED → PICKED_UP → IN_TRANSIT */}
          {parcel.status === 'ASSIGNED' && (
            <button
              disabled={loading}
              onClick={() => save('PICKED_UP')}
              className="w-full py-4 rounded-2xl font-bold text-lg text-white bg-gradient-to-r from-violet-600 to-violet-700 disabled:from-slate-300 disabled:to-slate-300 transition-all shadow-xl"
            >
              {loading ? '⏳…' : '📦 Confermo ritiro dal magazzino'}
            </button>
          )}
          {parcel.status === 'PICKED_UP' && (
            <button
              disabled={loading}
              onClick={() => save('IN_TRANSIT')}
              className="w-full py-4 rounded-2xl font-bold text-lg text-white bg-gradient-to-r from-orange-500 to-orange-600 disabled:from-slate-300 disabled:to-slate-300 transition-all shadow-xl"
            >
              {loading ? '⏳…' : '🚗 Inizia consegna'}
            </button>
          )}
          {parcel.status === 'IN_TRANSIT' && (
            <button
              onClick={() => setStep('scan_check')}
              className="w-full py-4 rounded-2xl font-bold text-lg text-white bg-gradient-to-r from-green-600 to-emerald-600 shadow-xl"
            >
              📷 Sono arrivato — Scansiona pacco
            </button>
          )}
        </div>
      )}
    </div>
  );
}
