import { fetchAPI } from './api';

export function matchCode(p, input) {
  let code = input.trim();
  try {
    const path = new URL(code).pathname.match(/^\/tracking\/([^/]+)\/?$/i);
    if (path) code = decodeURIComponent(path[1]);
  } catch { /* plain barcode */ }
  return code && [p.code,p.numeroTracking].find(value => value === code);
}
export const active = p => ['ASSIGNED','PICKED_UP','IN_TRANSIT'].includes(p.status);
export const order = (a,b) => (a.routeOrder ?? Infinity) - (b.routeOrder ?? Infinity) || a.id-b.id;

export function storage(owner, action, key, value) {
  return new Promise((resolve,reject)=>{
    if (!owner) return reject(new Error('Accedi di nuovo'));
    const open = indexedDB.open('logsy-driver-'+owner,1);
    open.onupgradeneeded = () => open.result.createObjectStore('trip');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('trip','readwrite');
      const table = tx.objectStore('trip');
      const request = action === 'put' || action === 'add' ? table[action](value,key) : table[action](key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
export async function upload(job) {
  const form = new FormData();
  for (const [k,v] of Object.entries(job.fields)) form.append(k,v);
  const response = await fetchAPI('/api/parcels/'+job.id+'/mark-delivered',{
    method:'PUT',body:form,signal:AbortSignal.timeout(30000)
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok || !result.success) throw new Error(result.error || 'Invio non confermato');
}
