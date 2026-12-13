import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {sources} from './geo.js'

// Retain only parsed point labels, never the full vector tile.
const cache=new Map()
export async function labels(z,x,y,key,signal){
 const url=sources.labels.replace('{z}',z).replace('{x}',x).replace('{y}',y)+encodeURIComponent(key)
 if(cache.has(url))return cache.get(url)
 const timeout=AbortSignal.timeout(25000)
 const r=await fetch(url,{signal:signal?AbortSignal.any([signal,timeout]):timeout})
 if(!r.ok)throw Error('LINZ labels unavailable ('+r.status+'). Try LINZ aerial without labels.')
 const points=[]
 if(r.status!==204){
  const layer=new VectorTile(new Pbf(new Uint8Array(await r.arrayBuffer()))).layers.place_labels
  for(let i=0;i<(layer?.length||0);i++){
   const f=layer.feature(i),p=f.properties
   if(f.type!==1||!p.label)continue
   const q=f.loadGeometry()[0][0],u=q.x/layer.extent,v=q.y/layer.extent
   if(u<0||u>=1||v<0||v>=1)continue
   points.push({x:x+u,y:y+v,name:p.label,rank:Number(p.admin_level)||12})
  }
 }
 if(cache.size>=64)cache.delete(cache.keys().next().value)
 cache.set(url,points)
 return points
}
export async function shotLabels(g,key,signal,tick){
 let i=0,tiles=[]
 await Promise.all(Array.from({length:4},async()=>{
  while(i<16){
   signal.throwIfAborted()
   const j=i++
   tiles[j]=await labels(g.z,g.a-2+j%4,g.b-2+Math.floor(j/4),key,signal)
   tick()
  }
 }))
 return tiles.flat().map(q=>({...q,x:(q.x-g.a)*g.w,y:(q.y-g.b)*g.w})).sort((a,b)=>a.rank-b.rank)
}
export function drawLabels(ctx,cam,items,ground,W,project){
 const {width:w,height:h}=ctx.canvas,marks=[],font=w*.017
 ctx.save();ctx.font='600 '+font+'px system-ui';ctx.textAlign='center';ctx.fillStyle='white';ctx.strokeStyle='#142331';ctx.lineWidth=font*.21;ctx.lineJoin='round'
 const eye=cam.position
 for(const q of items){
  const dx=q.x-eye.x,dz=q.y-eye.z,d=Math.hypot(dx,dz)
  if(d>W*.31||d<10)continue
  const top=ground([q.x,q.y])+10
  const a=project.set(q.x,top,q.y).project(cam)
  if(a.z<0||a.z>1||Math.abs(a.x)>.97||Math.abs(a.y)>.85)continue
  const x=(a.x+1)*w/2,y=(1-a.y)*h/2,b=ctx.measureText(q.name).width/2+font*.5
  if(x<b||x>w-b||marks.some(m=>m.name===q.name||Math.abs(x-m.x)<b+m.b&&Math.abs(y-m.y)<font*2.3))continue
  let hidden=false
  const n=Math.ceil(d*768/W)
  for(let i=1;i<n;i++){
   const t=i/n
   if(ground([eye.x+t*dx,eye.z+t*dz])>eye.y+t*(top-eye.y)+4){hidden=true;break}
  }
  if(hidden)continue
  marks.push({x,y,b,name:q.name})
  ctx.globalAlpha=Math.min(1,(W*.31-d)/(W*.07))
  ctx.beginPath();ctx.arc(x,y,font*.16,0,2*Math.PI);ctx.stroke();ctx.fill()
  ctx.strokeText(q.name,x,y-font*.57);ctx.fillText(q.name,x,y-font*.57)
  if(marks.length===8)break
 }
 ctx.restore()
}
