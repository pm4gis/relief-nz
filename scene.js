import {landscape} from './landscape.js'
import {shotLabels,drawLabels} from './labels.js'
import * as T from 'three'
import {plan,route,sources,dist} from './geo.js'
export const url=(key,z,x,y,auth='')=>sources[key].replace('{z}',z).replace('{x}',x).replace('{y}',y)+encodeURIComponent(auth)
export function canvas(w,h=w){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
export async function bitmap(src,signal){
 let r=await fetch(src,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)})
 if(!r.ok)throw Error('Tile '+r.status+' • Check coverage, connection or LINZ key. Retry with Prepare preview.')
 return createImageBitmap(await r.blob(),{colorSpaceConversion:'none'})
}
export function shade(h,s){
 let t=Math.min(1,h/3000),c=h<=0?[34,102,132]:h<950?[85+h*.057,128+h*.026,99+h*.015]:[142+107*t*t,151+97*t*t,114+132*t*t]
 return c.map(v=>Math.min(255,v*s))
}
async function mosaic(src,g,key,signal,tick){
 const dem=['terrain','dem'].includes(src),n=dem?128:256,c=canvas(n*6),ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.imageSmoothingEnabled=false
 if(src==='terrain'&&((g.z===11&&g.a===1992&&g.b===1300)||(g.z===12&&g.a===4039&&g.b===2565))){
 let im=await bitmap(g.z===11?'alpine.png':'valley.png',signal);ctx.drawImage(im,0,0);im.close();tick(36);return c}
 let i=0
 await Promise.all(Array.from({length:4},async()=>{
 while(i<36){
 signal.throwIfAborted()
 let j=i++,x=j%6,y=Math.floor(j/6),im=await bitmap(url(src,g.z,g.a+x-3,g.b+y-3,src==='terrain'?'':key),signal)
 ctx.drawImage(im,x*n,y*n,n,n);im.close()
 let data=ctx.getImageData(x*n,y*n,n,n).data
 for(let k=3;k<data.length;k+=4)if(data[k]<128)throw Error('Incomplete '+src+' coverage. Change area or use shaded relief.')
 tick(1)
 }
 }))
 return c
}
function cleanupMaps(maps,geom,mat){maps.forEach(m=>m.dispose());geom.dispose();mat.dispose()}
async function legacy(p,g,key,signal,notify){
 const linz=p.surface!=='terrain',split=p.surface==='split',textured=linz,labelled=false
 let total=split?108:linz?72:36,done=0
 const get=s=>mosaic(s,g,key,signal,n=>{done+=n;notify('Preparing '+s+' · '+done+' / '+total,done/total)})
 let dem=await get(linz?'dem':'terrain'),images=textured?[await get(split?'pre':labelled?'aerial':p.surface)]:[]
 if(split)images.push(await get('aerial'))
 signal.throwIfAborted()
 const N=dem.width,W=g.w*6,step=W/N,H=new Float32Array(N*N),pixels=dem.getContext('2d').getImageData(0,0,N,N).data
 for(let i=0;i<H.length;i++){let j=i*4,v=pixels[j]*65536+pixels[j+1]*256+pixels[j+2]
 H[i]=Math.max(0,linz?v*.1-10000:v/256-32768)
 if(H[i]>6000)throw Error('Invalid elevation data')}
 function at(x,y){return H[Math.max(0,Math.min(N-1,y))*N+Math.max(0,Math.min(N-1,x))]}
 function ground([x,y]){
 let a=Math.floor(x/step+N/2-.5),b=Math.floor(y/step+N/2-.5)
 return Math.max(at(a,b),at(a+1,b),at(a,b+1),at(a+1,b+1))}
 const geom=new T.PlaneGeometry(W-step,W-step,N-1,N-1);geom.rotateX(-Math.PI/2)
 let cols=new Float32Array(N*N*3),pos=geom.attributes.position
 for(let i=0;i<H.length;i++){
 let x=i%N,y=Math.floor(i/N),h=H[i],a=(at(x+1,y)-at(x-1,y))/(2*step),b=(at(x,y+1)-at(x,y-1))/(2*step)
 pos.setY(i,h)
 let s=.58+.63*(.76+(p.light==='Warm'?-a:a)*.55+b*.56)/Math.hypot(1,a,b)
 let rgb=textured?[1,1,1].map(()=>.83+.17*s):shade(h,Math.max(.32,s)).map(v=>(v/255)**2.2)
 cols.set(rgb,i*3)
 }
 geom.setAttribute('color',new T.BufferAttribute(cols,3))
 let scene=new T.Scene(),sky=p.light==='Warm'?0xffdfc1:p.light==='Cool'?0xb6d3ed:0xd3e6ef
 scene.background=new T.Color(sky);scene.fog=new T.Fog(sky,W*(.15-.0012*p.haze),W*.39)
 let maps=images.map(im=>{let m=new T.CanvasTexture(im);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m})
 let mat=new T.MeshBasicMaterial({vertexColors:true,map:maps[0]||null,color:p.light==='Warm'?0xffe4c9:p.light==='Cool'?0xd4eaff:0xffffff})
 scene.add(new T.Mesh(geom,mat))
 return {scene,ground,mat,maps,far:W*2,dispose:()=>cleanupMaps(maps,geom,mat),statsLine:'Zoom '+g.z+' · '+Math.round(step)+' m mesh · '+total+' tiles'}
}
let renderer
export async function build(p,key,signal,notify){
 const g=plan(p),linz=p.surface!=='terrain',split=p.surface==='split'
 if(linz&&!key)throw Error('Add a LINZ Basemaps key in Landscape and titles or choose Shaded relief.')
 const labelled=p.surface==='labelled',adaptive=['aerial','labelled','shade'].includes(p.surface),W=g.w*6
 const pts=p.points.map(g.xy),orbit=pts.length===1,path=route(pts,p.radius)
 let count=0
 const names=labelled?await shotLabels(g,key,signal,()=>{count++;notify('Preparing LINZ labels · '+count+' / 16',count/320)}):[]
 const projected=new T.Vector3()
 const model=adaptive?await landscape(p,g,path,orbit?pts[0]:null,key,signal,(s,v)=>notify(s,.05+.95*v),shade):await legacy(p,g,key,signal,notify)
 const {scene,ground,mat,maps,far,dispose,statsLine}=model
 try{
 signal.throwIfAborted()
 const cam=new T.PerspectiveCamera(50,16/9,2,Math.max(far,50000))
 const smooth=t=>{
 let x=0,y=0
 for(let j=-10;j<=10;j++){let q=path(t+j*.00065),wt=(11-Math.abs(j))/121;x+=q[0]*wt;y+=q[1]*wt}
 return [x,y]
 }
 let samples=Array.from({length:1201},(_,i)=>path(i/1200)),base=orbit?Math.max(ground(pts[0]),...samples.map(ground)):0
 let heights=samples.map((q,i)=>Math.max(base,ground(q))+p.height*(p.motion==='Dramatic'?.75:p.motion==='Survey'?2:1)+(p.motion==='Ascent'?i/1200*p.height*2:0))
 for(let i=1;i<=1200;i++)heights[i]=Math.max(heights[i],heights[i-1]-dist(samples[i],samples[i-1])*.4)
 for(let i=1199;i>=0;i--)heights[i]=Math.max(heights[i],heights[i+1]-dist(samples[i],samples[i+1])*.4)
 const alt=heights.map((_,i)=>{let h=0;for(let j=-20;j<=20;j++)h+=heights[Math.max(0,Math.min(1200,i+j))];return h/41})
 if(!renderer)renderer=new T.WebGLRenderer({antialias:true,alpha:false})
 const R=renderer
 function render(c,t){
 let w=c.width,h=c.height,ctx=c.getContext('2d'),u=t*t*(3-2*t)*.35+t*.65,q=path(u),i=Math.min(1199,Math.floor(u*1200)),e=alt[i]+(alt[i+1]-alt[i])*(u*1200-i)
 cam.position.set(q[0],Math.max(e,ground(q)+30),q[1])
 let ahead=orbit?pts[0]:smooth(u+.018),back=orbit?q:smooth(u-.006)
 let dx=ahead[0]-back[0],dz=ahead[1]-back[1],len=Math.hypot(dx,dz)||1
 cam.lookAt(q[0]+dx,orbit?ground(pts[0]):cam.position.y-len*(p.motion==='Survey'?1.35:p.motion==='Dramatic'?.23:.43),q[1]+dz)
 if(!orbit&&p.motion!=='Survey'){
 let f=smooth(u+.032),b=smooth(u-.016),angle=Math.atan2((q[0]-b[0])*(f[1]-q[1])-(q[1]-b[1])*(f[0]-q[0]),(q[0]-b[0])*(f[0]-q[0])+(q[1]-b[1])*(f[1]-q[1]))
 cam.rotateZ(-Math.sin(angle)*Math.min(.42,(p.motion==='Dramatic'?10:3)/p.duration))}
 cam.aspect=w/h;cam.updateProjectionMatrix()
 if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false)
 if(R.getContext().isContextLost())throw Error('Graphics context lost. Reload to recover the project.')
 for(let n=0;n<(split?2:1);n++){
 if(split)mat.map=maps[n]
 R.render(scene,cam);let x=n*w/2,l=split?w/2:w;ctx.drawImage(R.domElement,x,0,l,h,x,0,l,h)}
 if(labelled)drawLabels(ctx,cam,names,ground,W,projected)
 ctx.save();ctx.fillStyle='white';ctx.shadowColor='#000';ctx.shadowBlur=5
 if(p.title&&t*p.duration<5){ctx.globalAlpha=Math.min(1,5-t*p.duration);ctx.font='600 '+w*.043+'px system-ui';ctx.fillText(p.title,w*.05,h*.84,w*.9);ctx.globalAlpha=1}
 if(split){ctx.font=w*.014+'px system-ui';ctx.fillRect(w/2,0,2,h);ctx.fillText('Before 1990',20,35);ctx.fillText('Current',w/2+20,35)}
 ctx.font=w*.01+'px system-ui'
 ctx.fillText(linz?'© Toitū Te Whenua LINZ · CC BY 4.0':'Terrain via Mapzen · © Crown copyright 2011 Land Information New Zealand and the New Zealand Government · USGS / NOAA',w*.02,h*.975,w*.96)
 ctx.restore()
 }
 return {render,update(next){p=next},stats:statsLine,dispose}
 }catch(e){dispose();throw e}
}
