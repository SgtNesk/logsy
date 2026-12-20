import {useParcels} from '../context/ParcelsContext';
import {active} from '../utils/driver';
import {Link} from 'react-router-dom';
export default function Summary(){
  const {parcels,pending,sync,discard,fetchParcels}=useParcels();
  const remaining=parcels.filter(p=>active(p)&&!pending.some(j=>j.id===p.id));
  const delivered=parcels.filter(p=>p.status==='DELIVERED').length;
  const start=Number(localStorage.getItem('workStartTime'));
  const current=parcels.filter(p=>start && p.status==='DELIVERED' && Date.parse(p.deliveredAt)>=start);
  const minutes=Math.floor((Date.now()-start)/60000);
  return <section className="max-w-xl mx-auto px-5 pt-20 space-y-5">
    <h1 className="text-2xl font-bold">Riepilogo</h1>
    <div className="bg-slate-900 rounded-3xl p-6 text-white">
      <p>Pacchi assegnati · tutte le rotte</p>
      <p className="text-3xl font-bold my-3">{delivered} / {parcels.length} consegnati</p>
      <progress className="w-full accent-emerald-500" value={delivered} max={parcels.length||1}/>
      {!!start && <p>Turno · {minutes} min · {current.length} consegne · {minutes>0?(60*current.length/minutes).toFixed(1):'–'}/ora</p>}
    </div>
    {['FAILED','RETURNED'].map((status,i)=><div key={status}>
      <strong>{i?'Resi':'Mancate consegne'} · {parcels.filter(p=>p.status===status).length}</strong>
      {parcels.filter(p=>p.status===status).map(p=><Link className="block p-3 text-blue-700" key={p.id} to={'/delivery/'+p.id}>{p.code} · {p.recipientAddress}</Link>)}
    </div>)}
    <h2 className="font-bold">Da sincronizzare · {pending.length}</h2>
    {pending.map(j=><div key={j.id} className="rounded-xl bg-amber-100 p-4">#{j.id} · {j.error || 'In attesa'}
      {j.error && <button className="block py-3 underline" onClick={()=>discard(j.id)}>Rimuovi prova locale</button>}</div>)}
    <button className="text-blue-700 font-semibold" onClick={()=>{sync();fetchParcels(true)}}>Sincronizza e aggiorna</button>
    {remaining.length>0 && <Link className="block bg-blue-700 rounded-xl text-white p-4" to={'/delivery/'+remaining[0].id}>Prosegui · {remaining.length} da fare</Link>}
  </section>
}
