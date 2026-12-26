/* ================= MEDIA STORAGE (IndexedDB — audio & covers live here, not localStorage) =================
   localStorage caps out around 5-10MB total per site. A few real songs as base64 text would blow past
   that instantly. IndexedDB comfortably handles hundreds of MB, so every track and cover blob is stored
   there, and albums in localStorage only keep lightweight IDs pointing at them. */
const MEDIA_DB='abcc-media', MEDIA_STORE='blobs';
function idbOpen(){
  return new Promise((res,rej)=>{
    const r=indexedDB.open(MEDIA_DB,1);
    r.onupgradeneeded=()=>r.result.createObjectStore(MEDIA_STORE);
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);
  });
}
async function idbPut(id, blob){
  const db=await idbOpen();
  return new Promise((res,rej)=>{
    const tx=db.transaction(MEDIA_STORE,'readwrite'); tx.objectStore(MEDIA_STORE).put(blob,id);
    tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error);
  });
}
async function idbGet(id){
  if(!id) return null;
  const db=await idbOpen();
  return new Promise((res,rej)=>{
    const rq=db.transaction(MEDIA_STORE,'readonly').objectStore(MEDIA_STORE).get(id);
    rq.onsuccess=()=>res(rq.result||null); rq.onerror=()=>rej(rq.error);
  });
}
async function idbClearAll(){
  const db=await idbOpen();
  return new Promise((res)=>{
    const tx=db.transaction(MEDIA_STORE,'readwrite'); tx.objectStore(MEDIA_STORE).clear();
    tx.oncomplete=()=>res();
  });
}
function genMediaId(prefix){ return prefix+'_'+Date.now()+'_'+Math.random().toString(36).slice(2,8); }
async function hashFile(file){
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
}
// small in-memory cache so the same cover isn't re-resolved to a new object URL every render
const coverURLCache = new Map();
async function resolveCoverURL(coverId){
  if(!coverId) return null;
  if(coverURLCache.has(coverId)) return coverURLCache.get(coverId);
  const blob = await idbGet(coverId);
  if(!blob) return null;
  const url = URL.createObjectURL(blob);
  coverURLCache.set(coverId, url);
  return url;
}

