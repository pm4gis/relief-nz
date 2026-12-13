// Store only public, fresh LINZ responses. No API key is written to IndexedDB.
import {publicBasemapsKey} from './geo.js'
const LIMIT=384,MAX=512*1024
let connection
export function enabled(){
 try{return localStorage.reliefCache!=='off'}catch{return false}
}
function db(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const r=indexedDB.open('relief-terrain-02',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('tiles',{keyPath:'id'}).createIndex('used','used')
  r.onerror=reject;r.onblocked=reject;r.onsuccess=()=>resolve(r.result)
 })
 return connection
}
async function transaction(mode,action){
 const d=await db()
 return new Promise((resolve,reject)=>{
  const t=d.transaction('tiles',mode),store=t.objectStore('tiles')
  t.onabort=reject;t.onerror=reject
  const request=action(store)
  t.oncomplete=()=>resolve(request?.result)
 })
}
export const clearTiles=()=>transaction('readwrite',s=>s.clear())
export const countTiles=()=>transaction('readonly',s=>s.count())
async function put(row){
 await transaction('readwrite',s=>{
  s.put(row)
  const n=s.count()
  n.onsuccess=()=>{
   let excess=n.result-LIMIT
   if(excess>0){
    const cur=s.index('used').openKeyCursor()
    cur.onsuccess=()=>{const entry=cur.result;if(entry&&excess-->0){s.delete(entry.primaryKey);entry.continue()}}
   }
  }
 })
}
export async function raster(src,key,signal,stats){
 const persist=enabled()&&key===publicBasemapsKey
 const id=src.split('api=')[0]
 if(persist)try{
  const row=await transaction('readonly',s=>s.get(id))
  if(row&&row.until>Date.now()){
   stats.hits++
   return row.blob
  }
 }catch{stats.unavailable=true}
 signal.throwIfAborted()
 const r=await fetch(src,{signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])})
 if(!r.ok||r.status===204)throw Error('LINZ tile '+r.status+' • Check the key or coverage. Retry or choose Shaded relief (backup).')
 const blob=await r.blob()
 stats.bytes+=blob.size
 const cc=r.headers.get('cache-control')||''
 const ttl=Math.min(604800,Number(cc.match(/\bmax-age=(\d+)/i)?.[1]||0))-Number(r.headers.get('age')||0)
 if(persist&&blob.size<=MAX&&ttl>0&&/\bpublic\b/i.test(cc)&&!/private|no-store|no-cache/i.test(cc)&&/^image\//.test(blob.type)){
  try{await put({id,blob,used:Date.now(),until:Date.now()+ttl*1000})}catch{stats.unavailable=true}
 }
 return blob
}
