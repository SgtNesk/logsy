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

import QrScanner from '../components/QrScanner';
import Guidance from '../components/Guidance';
import { matchCode,active } from '../utils/driver';

function Slide({label,disabled,confirm}) {
  const [offset,setOffset]=useState(0);
  const start=useRef(null);
  return <div className="relative select-none touch-none bg-slate-900 rounded-2xl h-16 flex items-center justify-center pl-12 text-white font-semibold aria-disabled:opacity-40"
    role="button" aria-label={label} aria-disabled={disabled} tabIndex={disabled?-1:0}
    onKeyDown={e=>{if(!disabled && !e.repeat && e.key==='Enter' && window.confirm(label+'?'))confirm();}}
    onPointerDown={e=>{
      if(disabled || !e.isPrimary || e.clientX-e.currentTarget.getBoundingClientRect().left>70)return;
      start.current=e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      if(start.current!==null && e.isPrimary)setOffset(Math.min(e.currentTarget.clientWidth-64,Math.max(0,e.clientX-start.current)));
    }}
    onPointerCancel={()=>{start.current=null;setOffset(0)}}
    onPointerUp={e=>{
      if(!e.isPrimary)return;
      if(!disabled && start.current!==null && e.clientX-start.current>=(e.currentTarget.clientWidth-64)*.86)confirm();
      start.current=null;setOffset(0);
    }}>
    <span>{label}</span>
    <span className="absolute left-2 top-2 bg-blue-600 rounded-xl w-12 h-12 grid place-items-center text-2xl" style={{transform:'translateX('+offset+'px)'}}>→</span>
  </div>
}
export default function DeliveryStatus(){
  const {id}=useParams();
  return <Stop key={id} id={Number(id)}/>;
}
function Stop({id}){
  const navigate=useNavigate();
  const {parcels,loading,fetchParcels,pending,enqueue,sync}=useParcels();
  const parcel=parcels.find(p=>p.id===id);
  const [step,setStep]=useState('detail');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [camera,setCamera]=useState(false);
  const [parkedAt,park]=useState('');
  const [scanCode,setCode]=useState('');
  const [reason,setReason]=useState('Destinatario assente');
  const [location,setLocation]=useState(null);
  const [outcome,setOutcome]=useState('');
  const [photo, setPhoto]         = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [notes, setNotes]         = useState('');
  const [hasSig, setHasSig]       = useState(false);
  const canvasRef  = useRef(null);
  const isDrawing  = useRef(false);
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

  const queued=pending.some(j=>j.id===id);
  const next=parcels.find(p=>p.id!==id && active(p) && !pending.some(j=>j.id===p.id));
  const goNext=()=>navigate(next?'/delivery/'+next.id:'/summary',{replace:true});
  useEffect(()=>{
    if(outcome && !queued && !error && next){
      const timeout=setTimeout(goNext,4500);
      return ()=>clearTimeout(timeout);
    }
  },[outcome,queued,error,next?.id]);
  useEffect(()=>{window.scrollTo(0,0)},[step,outcome]);
  async function run(fn){
    if(busy)return;
    setBusy(true);setError('');
    try {await fn()}catch(e){setError(e.message || 'Operazione non riuscita')}
    finally{setBusy(false)}
  }
  function advanceStatus(status){
    run(async()=>{
      const note=status==='FAILED'?[reason,notes].filter(Boolean).join(' · '):notes;
      const r=await fetchAPI('/api/parcels/'+id+'/status',{method:'PATCH',body:JSON.stringify({status,note})});
      if(!r.ok)throw Error((await r.json()).error || 'Stato non aggiornato');
      await fetchParcels(true);
      if(['FAILED','RETURNED'].includes(status))setOutcome(STATUS_LABELS[status]);
    });
  }
  function submit(){
    run(async()=>{
      if(!scanCode || !hasSig || !photoFile || !parkedAt)throw Error('Prova incompleta');
      if(photoFile.size>5242880)throw Error('Foto troppo grande. Scegli un file entro 5 MB.');
      const signature=await new Promise(resolve=>canvasRef.current.toBlob(resolve,'image/png'));
      if(!signature)throw Error('Ripeti la firma');
      await enqueue({id,fields:{scanCode,parkedAt,notes,photo:photoFile,signature:new File([signature],'firma.png',{type:'image/png'}),...(location && {location:JSON.stringify(location)})}});
      await sync();
      setOutcome('Prova registrata');
    })
  }
  const link='block text-blue-700 font-semibold py-3';
  const action='w-full rounded-2xl py-4 font-bold bg-blue-700 text-white disabled:opacity-50';
  if(outcome || queued)return <section className="max-w-md mx-auto p-6 pt-24 space-y-5">
    <h1 className="text-2xl font-bold">{queued?'In attesa di sincronizzazione':parcel?.status==='DELIVERED'?'Consegna confermata':outcome}</h1>
    {queued && <p>La prova è sul dispositivo. Verifica l’invio nel riepilogo.</p>}
    {next && <p>Prossima fermata<br/><strong>{next.recipientAddress} · {next.recipientCity}</strong></p>}
    <button className={action} onClick={goNext}>{next?'Prosegui':'Fine giro · Riepilogo'}</button>
    <button className={link} onClick={()=>navigate('/summary')}>Apri riepilogo</button>
  </section>;
  if(!parcel)return <div className="p-8">{loading?'Caricamento…':'Pacco non disponibile'}<button className={link} onClick={()=>navigate('/')}>Torna alla lista</button></div>;
  const stepIdx=STATUS_FLOW.indexOf(parcel.status);
  if(step!=='detail' && parcel.status==='IN_TRANSIT')return <section className="max-w-md mx-auto p-5 space-y-5">
    <button disabled={busy} className={link} onClick={()=>{setStep('detail');setHasSig(false);setError('')}}>← Dettagli fermata</button>
    <h1 className="font-bold text-2xl">{parcel.recipientAddress}</h1>
    <p>{parcel.recipientName} · {parcel.recipientCity}</p>
    {step==='scan' && <>
      <button className={action} onClick={()=>setCamera(true)}>Scansiona etichetta</button>
      {camera && <QrScanner title="Verifica pacco" onClose={()=>setCamera(false)} onResult={raw=>{
        setCamera(false);
        const code=matchCode(parcel,raw);
        if(!code){setError('Pacco errato. Controlla l’etichetta.');return}
        setCode(code);setError('');setStep('proof');
      }}/>}
      <button className={link} onClick={()=>{setStep('issue');setError('')}}>Segnala mancata consegna</button>
    </>}
    {step==='issue' && <select aria-label="Motivo" className="w-full p-4 rounded-xl" value={reason} onChange={e=>setReason(e.target.value)}>
      {['Destinatario assente','Consegna rifiutata','Indirizzo errato','Pacco danneggiato','Accesso impossibile'].map(r=><option key={r}>{r}</option>)}
    </select>}
    {step==='proof' && <>
      <p className="text-emerald-800 font-semibold">✓ Pacco verificato · {scanCode}</p>
      {photo && <img className="max-h-40 rounded-xl" alt="Foto consegna" src={photo}/>}
      <button className={action} onClick={capturePhoto}>{photo?'Ripeti foto':'Scatta foto'}</button>
      <div className="flex items-center justify-between">Firma del destinatario<button onClick={clearSig} className={link}>Cancella</button></div>
      <canvas width="640" height="250" ref={initCanvas} className="w-full rounded-xl border border-slate-300 touch-none"
       onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);startDraw(e)}} onPointerMove={draw} onPointerUp={endDraw} onPointerCancel={endDraw}/>
      <p className="text-sm">{location?'Posizione acquisita':'GPS non disponibile'} · {hasSig?'Firma acquisita':'Firma richiesta'}</p>
    </>}
    {step!=='scan' && <><textarea placeholder="Note facoltative" className="w-full rounded-xl p-3" value={notes} onChange={e=>setNotes(e.target.value)}/>
      <Slide disabled={busy || (step==='proof' && (!hasSig || !photo))} label={busy?'Attendi…':step==='issue'?'Registra problema':'Conferma consegna'} confirm={step==='issue'?()=>advanceStatus('FAILED'):submit}/></>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </section>;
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

        {parcel.status==="IN_TRANSIT" && <Guidance parcel={parcel}/> }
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
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${parcel.recipientAddress}, ${parcel.recipientCity}`)}`}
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
    <div className="fixed bottom-0 inset-x-0 bg-white p-4">
      {parcel.status==='ASSIGNED' && <button className={action} disabled={busy} onClick={()=>advanceStatus('PICKED_UP')}>Conferma ritiro</button>}
      {parcel.status==='PICKED_UP' && <button className={action} disabled={busy} onClick={()=>advanceStatus('IN_TRANSIT')}>Inizia trasporto</button>}
      {parcel.status==='FAILED' && <Slide disabled={busy} label="Conferma reso" confirm={()=>advanceStatus('RETURNED')}/>}
      {parcel.status==='IN_TRANSIT' && <Slide label="Ho parcheggiato" confirm={()=>{
        park(new Date().toISOString());setStep('scan');setError('');setLocation(null);
        navigator.geolocation?.getCurrentPosition(({coords})=>setLocation({latitude:coords.latitude,longitude:coords.longitude,accuracy:coords.accuracy}),()=>{},{timeout:8000});
      }}/>}
    </div>
  </div>);
}
