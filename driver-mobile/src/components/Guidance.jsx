import {useEffect,useState} from 'react';
const token=import.meta.env.VITE_MAPBOX_TOKEN;
export default function Guidance({parcel}){
  const [route,setRoute]=useState(null);
  const [message,setMessage]=useState('');
  const [index,setIndex]=useState(0);
  const [distance,setDistance]=useState();
  useEffect(()=>{
    if(!route)return;
    const steps=route.legs[0].steps;
    const watch=navigator.geolocation.watchPosition(({coords:c})=>{
      const [x,y]=steps[index].maneuver.location;
      const meters=Math.round(111195*Math.hypot((x-c.longitude)*Math.cos(c.latitude*Math.PI/180),y-c.latitude));
      setDistance(meters);
      if(meters<25 && index<steps.length-1)setIndex(index+1);
    },()=>setMessage('GPS perso. Verifica le indicazioni.'),{enableHighAccuracy:true});
    return ()=>navigator.geolocation.clearWatch(watch);
  },[route,index]);
  async function start(){
    setMessage('Calcolo percorso…');
    try{
      const {coords}=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{timeout:10000}));
      const address=[parcel.recipientAddress,parcel.recipientZip,parcel.recipientCity,parcel.recipientPaese].filter(Boolean).join(', ');
      const query=async path=>(await fetch('https://api.mapbox.com/'+path+'&access_token='+token)).json();
      const geo=await query('geocoding/v5/mapbox.places/'+encodeURIComponent(address)+'.json?limit=1');
      const target=geo.features[0].center.join(',');
      const data=await query('directions/v5/mapbox/driving/'+coords.longitude+','+coords.latitude+';'+target+'?steps=true&language=it&overview=false');
      if(!data.routes[0]?.legs[0]?.steps.length)throw Error();
      setIndex(0);setRoute(data.routes[0]);setMessage('');
    }catch{setMessage('Percorso non disponibile. Usa Google Maps o riprova.')}
  }
  if(!token || !navigator.geolocation)return null;
  return <section className="rounded-2xl bg-slate-900 p-5 text-white space-y-3">
    {route && <><p>{(route.distance/1000).toFixed(1)} km · {Math.ceil(route.duration/60)} min alla partenza</p>
      <h2 className="text-xl font-bold">{route.legs[0].steps[index].maneuver.instruction}</h2>
      <p>{distance} m in linea d’aria alla manovra</p></>}
    <button className="font-bold underline" onClick={start}>{route?'Ricalcola da fermo':'Avvia guida integrata'}</button>
    <p>{message}</p>
  </section>
}
