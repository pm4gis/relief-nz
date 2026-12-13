import * as T from 'three'
import {layout,edgeSteps,snap} from './lod.js'
import {raster} from './tile-cache.js'
import {sources} from './geo.js'

const address=(src,z,x,y,key)=>sources[src].replace('{z}',z).replace('{x}',x).replace('{y}',y)+encodeURIComponent(key)
const make=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c}
const terrainSize={Standard:64,High:128,Ultra:128}
export async function landscape(p,g,path,centre,key,signal,notify,shade){
 const level=p.quality||'Standard',n=terrainSize[level],tiles=layout(g,path,centre,level)
 const stats={hits:0,bytes:0,unavailable:false},jobs=[],textured=p.surface!=='shade'
 const stop=new AbortController(),combined=AbortSignal.any([signal,stop.signal])
 let done=0,cursor=0
 // Extra image samples at the highest-priority patches, independent of mesh density.
 const detail=new Set(tiles.filter(t=>t.z<18).sort((a,b)=>b.score/b.size-a.score/a.size).slice(0,level==='Ultra'?20:level==='High'?8:0))
 for(const t of tiles){
  jobs.push({t,kind:'dem',z:t.z,x:t.x,y:t.y})
  if(!textured)continue
  const k=detail.has(t)?2:1
  t.image=make(256*k)
  for(let i=0;i<k;i++)for(let j=0;j<k;j++)jobs.push({t,kind:'aerial',z:t.z+k-1,x:t.x*k+i,y:t.y*k+j,i,j})
 }
 async function worker(){
  const scratch=make(256).getContext('2d',{willReadFrequently:true})
  while(cursor<jobs.length){
   combined.throwIfAborted()
   const {t,kind,z,x,y,i,j}=jobs[cursor++]
   const blob=await raster(address(kind,z,x,y,key),key,combined,stats)
   const bmp=await createImageBitmap(blob,{colorSpaceConversion:'none'})
   try{
    scratch.clearRect(0,0,256,256);scratch.drawImage(bmp,0,0,256,256)
    const data=scratch.getImageData(0,0,256,256).data
    if(kind==='dem')t.height=new Float32Array(65536)
    for(let k=0;k<65536;k++){
     const a=4*k
     if(data[a+3]<128)throw Error('Incomplete LINZ '+kind+' coverage. Change the area or choose Shaded relief (backup).')
     if(kind==='dem'){
      const h=(data[a]*65536+data[a+1]*256+data[a+2])*.1-10000
      if(h>6000)throw Error('Invalid LINZ elevation')
      t.height[k]=Math.max(0,h)
     }
    }
    if(kind!=='dem')t.image.getContext('2d').drawImage(bmp,i*256,j*256,256,256)
   }finally{bmp.close()}
   done++
   notify('LINZ terrain and imagery · '+done+' / '+jobs.length+' · '+stats.hits+' cached · '+(stats.bytes/1048576).toFixed(1)+' MB received',.85*done/jobs.length)
  }
 }
 notify('Preparing '+tiles.length+' terrain patches · '+jobs.length+' tiles',0)
 try{await Promise.all(Array.from({length:4},worker))}catch(e){stop.abort();throw e}
 const scene=new T.Scene(),sky=p.light==='Warm'?0xffdfc1:p.light==='Cool'?0xb6d3ed:0xd3e6ef
 scene.background=new T.Color(sky)
 const range=Math.min(...['left','top'].map(axis=>Math.min(-Math.min(...tiles.map(t=>t[axis])),Math.max(...tiles.map(t=>t[axis]+t.size)))))*g.w
 const far=range*1.45
 scene.fog=new T.Fog(sky,range*(.42-.0038*p.haze),range*1.1)
 // Constant-time spatial index for terrain queries, including the camera and labels.
 const unit=tiles[0].size,lookup=new Map(),idx=(x,y)=>x*8192+y
 for(const t of tiles)for(let x=t.left/unit;x<(t.left+t.size)/unit;x++)for(let y=t.top/unit;y<(t.top+t.size)/unit;y++)lookup.set(idx(x,y),t)
 function find(x,y){return lookup.get(idx(Math.floor(x/unit),Math.floor(y/unit)))}
 function sample(t,x,y){
  const a=Math.max(0,Math.min(255,(x-t.left)*256/t.size-.5)),b=Math.max(0,Math.min(255,(y-t.top)*256/t.size-.5))
  const i=Math.min(254,Math.floor(a)),j=Math.min(254,Math.floor(b)),u=a-i,v=b-j,h=t.height,k=j*256+i
  return (1-v)*((1-u)*h[k]+u*h[k+1])+v*((1-u)*h[k+256]+u*h[k+257])
 }
 function ground([east,south]){
  const x=east/g.w,y=south/g.w,t=find(x,y)
  if(!t)throw Error('Camera or subject outside prepared terrain')
  const a=Math.min(n-1,Math.max(0,Math.floor((x-t.left)*n/t.size))),b=Math.min(n-1,Math.max(0,Math.floor((y-t.top)*n/t.size)))
  const k=b*(n+1)+a,h=t.heights
  return Math.max(h[k],h[k+1],h[k+n+1],h[k+n+2])
 }
 const edges=new Map()
 const dispose=()=>{for(const m of scene.children){m.material.map?.dispose();m.material.dispose();m.geometry.dispose()}}
 try{
 for(let a=0;a<tiles.length;a++){
  if(a%5===0){
   signal.throwIfAborted()
   notify('Joining terrain · '+a+' / '+tiles.length,.85+.15*a/tiles.length)
   await new Promise(r=>setTimeout(r,0))
  }
  const t=tiles[a],sides=edgeSteps(t,tiles),step=t.size/n
  const geom=new T.PlaneGeometry(1,1,n,n),pos=geom.attributes.position,uv=geom.attributes.uv
  const colors=new Float32Array(pos.count*3)
  t.heights=new Float32Array(pos.count)
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const k=j*(n+1)+i,edge=i===0||i===n||j===0||j===n
   const [u,v]=edge?snap(i,j,n,sides):[i,j]
   const x=t.left+u*step,y=t.top+v*step
   let h=sample(t,x,y)
   if(edge){
    const id=x+','+y
    if(!edges.has(id))edges.set(id,h)
    h=edges.get(id)
   }
   t.heights[k]=h
   pos.setXYZ(k,x*g.w,h,y*g.w);uv.setXY(k,u/n,1-v/n)
   const dx=(sample(t,x+step,y)-sample(t,x-step,y))/(2*g.w*step),dy=(sample(t,x,y+step)-sample(t,x,y-step))/(2*g.w*step)
   const light=.58+.63*(.76+(p.light==='Warm'?-dx:dx)*.55+dy*.56)/Math.hypot(1,dx,dy)
   if(textured)colors.fill(.83+.17*light,k*3,k*3+3)
   else colors.set(shade(h,Math.max(.32,light)).map(c=>(c/255)**2.2),k*3)
  }
  geom.setAttribute('color',new T.BufferAttribute(colors,3))
  let map=null
  if(t.image){map=new T.CanvasTexture(t.image);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8}
  const mat=new T.MeshBasicMaterial({map,vertexColors:true,color:p.light==='Warm'?0xffe4c9:p.light==='Cool'?0xd4eaff:0xffffff})
  mat.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec2 deltaXZ = position.xz - cameraPosition.xz; transformed.y -= dot(deltaXZ,deltaXZ)/12742000.0;')
  }
  const mesh=new T.Mesh(geom,mat)
  // Expand the culling sphere for the greatest curvature displacement
  // anywhere on the path, so off-screen patches can safely be skipped.
  geom.computeBoundingSphere()
  const xmax=(Math.max(Math.abs(t.left),Math.abs(t.left+t.size))+1.55)*g.w
  const ymax=(Math.max(Math.abs(t.top),Math.abs(t.top+t.size))+1.55)*g.w
  geom.boundingSphere.radius+=(xmax*xmax+ymax*ymax)/12742000
  scene.add(mesh)
  delete t.height
 }
 }catch(e){dispose();throw e}
 const statsLine=level+' · z'+tiles.at(-1).z+'–'+tiles[0].z+' · '+Math.round(unit*g.w/n)+' m finest mesh · '+stats.hits+'/'+jobs.length+' cached'+(stats.unavailable?' · storage unavailable':'')
 return {scene,ground,far,dispose,statsLine}
}
