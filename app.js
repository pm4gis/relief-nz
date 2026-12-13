import {clearTiles,countTiles,enabled} from './tile-cache.js'
import {labels} from './labels.js'
import river from './river.js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {examples,sources,publicBasemapsKey} from './geo.js'
import {build,bitmap,shade,url,canvas} from './scene.js'
import {movie,save} from './movie.js'
const $=id=>document.getElementById(id),status=s=>$('status').textContent=s,bind=(id,f)=>$(id).onclick=f
const sample=([name,x,y,radius])=>({version:1,name,points:[[x,y]],radius,height:800,motion:'Scenic',duration:30,quality:'Standard',detail:11,surface:'labelled',light:'Daylight',haze:0,title:name})
let p=sample(examples[0]),scene,playing=false,controller,history=[],future=[],dirty=true
const fields=Object.keys(p).filter(k=>!['version','points'].includes(k))
try{if(localStorage.relief)p=validate(JSON.parse(localStorage.relief))}catch{}
function validate(o){
 if(o&&o.version===1&&o.quality===undefined)o.quality='Standard'
 if(o.version!==1||!Array.isArray(o.points)||o.points.length>2000||!o.points.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&q[0]>=165&&q[0]<=180&&q[1]>=-48&&q[1]<=-33))throw Error('Use NZ mainland coordinates, longitude then latitude, up to 2,000 points.')
 for(let k of fields){let el=$(k);if(typeof o[k]!==typeof sample(examples[0])[k]||el.tagName==='SELECT'&&![...el.options].some(v=>v.value===String(o[k]))||typeof o[k]==='number'&&(!Number.isInteger(o[k])||el.min&&o[k]<+el.min||el.max&&o[k]>+el.max))throw Error('Check '+k)}
 return o
}
const map=L.map('map',{minZoom:6,maxZoom:15,attributionControl:false}).setView([-43.595,170.142],11)
L.control.attribution({prefix:false}).addTo(map)
const relief=L.gridLayer({maxNativeZoom:13,attribution:'Mapzen · LINZ · USGS',keepBuffer:1})
relief.createTile=({x,y,z},done)=>{
 let c=canvas(256),ctx=c.getContext('2d')
 async function draw(){
 let linz=p.surface==="shade",local=!linz&&z===11&&x>=1989&&x<1995&&y>=1297&&y<1303
 let im=await bitmap(linz?url('dem',z,x,y,activeKey()):local?'alpine.png':url('terrain',z,x,y))
 ctx.imageSmoothingEnabled=false
 if(local)ctx.drawImage(im,(x-1989)*128,(y-1297)*128,128,128,0,0,256,256);else ctx.drawImage(im,0,0)
 im.close();let img=ctx.getImageData(0,0,256,256),a=img.data,h=new Float32Array(65536)
 for(let i=0;i<h.length;i++)h[i]=Math.max(0,linz?(a[4*i]*65536+a[4*i+1]*256+a[4*i+2])*.1-10000:a[4*i]*256+a[4*i+1]-32768)
 for(let i=0;i<h.length;i++){let s=1+((i%256?h[i-1]:h[i])+(i>255?h[i-256]:h[i])-2*h[i])/(800000/2**z);a.set(shade(h[i],Math.max(.4,Math.min(1.45,s))),4*i)}
 ctx.putImageData(img,0,0);done(null,c)}
 draw().catch(e=>{ctx.fillStyle='#ccc';ctx.fillText('Terrain unavailable',40,128);done(e,c)});return c}
async function backdrop(){
 const c=canvas(768),ctx=c.getContext('2d')
 let im=await bitmap('valley.png');ctx.drawImage(im,0,0);im.close()
 let img=ctx.getImageData(0,0,768,768),a=img.data,h=new Float32Array(768*768)
 for(let i=0;i<h.length;i++)h[i]=Math.max(0,a[4*i]*256+a[4*i+1]-32768)
 for(let i=0;i<h.length;i++){let s=1+((i%768?h[i-1]:h[i])+(i>767?h[i-768]:h[i])-2*h[i])/85;a.set(shade(h[i],Math.max(.4,Math.min(1.45,s))),4*i)}
 ctx.putImageData(img,0,0)
 let bounds=[map.unproject([4036*256,2562*256],12),map.unproject([4042*256,2568*256],12)]
 let layer=L.imageOverlay(c.toDataURL(),bounds,{pane:'tilePane',zIndex:2})
 function update(){if(p.surface==='terrain'&&map.getZoom()>=9&&map.getZoom()<=12)layer.addTo(map);else layer.remove()}
 update();map.on('zoomend',update);map.on('surface',update)
}
let hasValley=false
let overlay=L.layerGroup().addTo(map),aerial
function paint(fit=false){
 overlay.clearLayers()
 if(!hasValley&&p.points.length===river.length){hasValley=true;backdrop().catch(()=>{hasValley=false})}
 let pts=p.points.map(([x,y])=>[y,x])
 if(pts.length===1)L.circle(pts[0],{radius:p.radius,interactive:false,color:'#ffe39b',fill:false}).addTo(overlay)
 else if(pts.length)L.polyline(pts,{interactive:false,color:'#ffe39b'}).addTo(overlay)
 pts.forEach((q,i)=>{if(pts.length>100&&i&&i!==pts.length-1)return
 L.circleMarker(q,{radius:6,color:'#fff',fillColor:'#163244',fillOpacity:1,bubblingMouseEvents:false}).addTo(overlay).on('click',e=>{L.DomEvent.stopPropagation(e);change({points:p.points.filter((_,j)=>j!==i)})})})
 if(fit&&pts.length){if(pts.length===1)map.setView(pts[0],11,{animate:false});else map.fitBounds(pts,{padding:[20,20],animate:false})}
 $('orbit').hidden=pts.length>1;$('orbit').style.display=pts.length>1?'none':'flex'
 $('hint').textContent='Click once to orbit, add points to fly. Click a marker to remove it.'
 $('shot').textContent=pts.length===1?'Orbit · '+p.name:pts.length+' route points'
}
function stop(){playing=false;$('play').textContent='▶ Play'}
function sync(fit=false){
 stop();for(let k of fields)$(k).value=p[k]
 $('qualityRow').style.display=['labelled','aerial','shade'].includes(p.surface)?'flex':'none';surfaceMap();paint(fit);dirty=true;$('time').value=0;$('clock').textContent='0.0 s';$('stats').textContent='';$('view').style.opacity=.28
 $('play').disabled=$('export').disabled=$('time').disabled=true
 status('Prepare the preview to see your changes.')
 try{localStorage.relief=JSON.stringify(p)}catch{status('Autosave unavailable. Download your project.')}
}
function change(o,fit=false){
 if(!dirty&&Object.keys(o).every(k=>['duration','title','name'].includes(k))){
 try{let next=validate({...p,...o});stop();history.push(p);if(history.length>50)history.shift();future=[];p=next;scene.update(p);paint();draw();localStorage.relief=JSON.stringify(p)}
 catch(e){status(e.message);for(let k of fields)$(k).value=p[k]}
 return
 }
 try{let next=validate({...p,...o});history.push(p);if(history.length>50)history.shift();future=[];p=next;sync(fit)}
 catch(e){status(e.message);for(let k of fields)$(k).value=p[k]}
}
for(let k of fields)$(k).onchange=()=>change({[k]:typeof p[k]==='number'?+$(k).value:$(k).value})
map.on('click',({latlng:l})=>change({points:[...p.points,[l.lng,l.lat]]}))
bind('undo',()=>{if(history.length){future.push(p);p=history.pop();sync(true)}})
bind('redo',()=>{if(future.length){history.push(p);p=future.pop();sync(true)}})
bind('clear',()=>change({points:[],title:''}))
const activeKey=()=>$('key').value.trim()||publicBasemapsKey
let labelEpoch=0
const mapNames=L.layerGroup().addTo(map)
async function refreshNames(){
 const epoch=++labelEpoch
 mapNames.clearLayers()
 if(p.surface!=='labelled')return
 const z=map.getZoom(),bounds=map.getPixelBounds(),jobs=[]
 for(let x=Math.floor(bounds.min.x/256);x<=Math.floor(bounds.max.x/256);x++)
 for(let y=Math.floor(bounds.min.y/256);y<=Math.floor(bounds.max.y/256);y++)jobs.push(labels(z,x,y,activeKey()))
 try{
  const points=(await Promise.all(jobs)).flat().sort((a,b)=>a.rank-b.rank)
  if(epoch!==labelEpoch)return
  const placed=[]
  for(let q of points){
   let x=q.x*256-bounds.min.x,y=q.y*256-bounds.min.y,b=q.name.length*3.4
   if(x<b||x>map.getSize().x-b||y<10||y>map.getSize().y-16||placed.some(m=>Math.abs(m.x-x)<m.b+b+8&&Math.abs(m.y-y)<20))continue
   const span=document.createElement('span');span.textContent=q.name
   L.marker(map.unproject([q.x*256,q.y*256],z),{interactive:false,keyboard:false,icon:L.divIcon({className:'placeName',html:span,iconSize:[2*b,16]})}).addTo(mapNames)
   placed.push({x,y,b})
  }
 }catch{if(epoch===labelEpoch)status('Map labels unavailable. Try LINZ aerial or prepare again.')}
}
map.on('moveend',refreshNames)
function surfaceMap(){
 let src=['split','labelled'].includes(p.surface)?'aerial':p.surface
 let template=['terrain','shade'].includes(src)?null:sources[src]+encodeURIComponent(activeKey())
 if(aerial&&aerial.options.source!==template){map.removeLayer(aerial);aerial=null}
 if(template){
  if(map.hasLayer(relief))map.removeLayer(relief)
  if(!aerial)aerial=L.tileLayer(template,{source:template,attribution:'© LINZ CC BY 4.0'}).addTo(map)
  }else{
  const id=src==='shade'?activeKey():'backup'
  if(relief.sourceId!==id){relief.remove();relief.sourceId=id;relief.options.attribution=src==='shade'?'© LINZ CC BY 4.0':'Mapzen · LINZ · USGS'}
  if(!map.hasLayer(relief))relief.addTo(map)
 }
 map.fire('surface');refreshNames()
}
$('key').onchange=()=>sync()
function draw(){let t=$('time').value/10000;scene.render($('view'),t);$('clock').textContent=(t*p.duration).toFixed(1)+' s'}
$('time').oninput=()=>{stop();draw()}
bind('play',()=>{
 if(playing)return stop()
 if(+$('time').value===10000)$('time').value=0
 let start=performance.now()-$('time').value*p.duration/10
 playing=true;$('play').textContent='Ⅱ Pause'
 function tick(){if(!playing)return;$('time').value=(performance.now()-start)*10/p.duration;draw();if(+$('time').value>=10000)stop();else requestAnimationFrame(tick)}tick()
})
function notify(s,v){status(s);$('progress').value=v}
async function run(f){
 if(controller)return
 stop();controller=new AbortController()
 let nodes=document.querySelectorAll('aside,header,section .row:nth-child(3)')
 nodes.forEach(n=>n.inert=true);$('cancel').hidden=$('progress').hidden=false;notify('Preparing…',0)
 try{await f(controller.signal)}catch(e){controller.abort();status(e.name==='AbortError'?'Cancelled':e.message+' • Retry or change settings.')}
 finally{nodes.forEach(n=>n.inert=false);$('cancel').hidden=$('progress').hidden=true;controller=null}
}
bind('cancel',()=>controller?.abort())
function prepare(){if(!p.points.length)return status('Click the map to choose a location.')
 $('play').disabled=$('export').disabled=$('time').disabled=true;dirty=true
 run(async signal=>{
 let next=await build(p,activeKey(),signal,notify)
 try{next.render($('view'),$('time').value/10000)}catch(e){next.dispose();throw e}
 scene?.dispose();scene=next;dirty=false;cacheInfo()
 $('view').style.opacity=1;$('play').disabled=$('export').disabled=$('time').disabled=false;$('stats').textContent=scene.stats;status('Ready to play or export. Terrain is fixed for this shot.')
 })}
bind('prepare',prepare)
examples.forEach((e,i)=>$('examples').add(new Option(e[0],i)))
$('examples').add(new Option('Ōrongorongo River · upper reach','river'))
$('examples').onchange=e=>{
 if(e.target.value==='river'){
 change({...sample(examples[0]),name:'Ōrongorongo River',title:'Ōrongorongo River · upper reach',points:river,height:240,motion:'Dramatic',duration:90,detail:13},true);e.target.value='';prepare();return}
 if(e.target.value!==''){change(sample(examples[e.target.value]),true);e.target.value='';prepare()}}
function button(parent,text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;$(parent).append(b)}
$('find').onsubmit=async e=>{
 e.preventDefault();let q=$('query').value.trim(),v=q.split(',').map(Number);$('results').replaceChildren()
 function place(name,pt){change({points:[pt],name,title:name},true);$('results').replaceChildren()}
 if(v.length===2&&v.every(Number.isFinite))return place(q,v.reverse())
 try{
 status('Searching LINZ place names…')
 let r=await fetch(sources.names+'?'+new URLSearchParams({where:"UPPER(name) LIKE '%"+q.toUpperCase().replaceAll("'","''")+"%'",outFields:'name,feat_type',outSR:4326,f:'geojson',resultRecordCount:8}),{signal:AbortSignal.timeout(15000)})
 let data=await r.json()
 for(let f of data.features){let n=f.properties.name,pt=f.geometry.coordinates;button('results',n+' · '+f.properties.feat_type+' '+pt[1].toFixed(2),()=>place(n,pt))}
 status(data.features.length?'Select a place to begin a new orbit.':'No matches. Try coordinates or the map.')
 }catch{status('Place search unavailable. Enter latitude, longitude or click the map.')}
}
function dialog(html){$('body').innerHTML=html;$('dialog').showModal()}
bind('close',()=>$('dialog').close())
bind('export',()=>{
 stop();dialog('<h2>Export video</h2><label>Resolution<select id=res><option>720</option><option selected>1080</option><option>1440</option><option>2160</option></select></label><label>Frames per second<select id=fps><option>24</option><option>25</option><option selected>30</option><option>60</option></select></label><label>Video quality<select id=bitrate><option value=".13">Standard</option><option value=".23">High</option></select></label><p>16:9 · H.264 MP4 or VP9 WebM depending on this browser. Keep the tab open.</p>')
 function start(disk){$('dialog').close();run(async signal=>{let file=await movie(scene,p,+$('res').value,+$('fps').value,+$('bitrate').value,signal,notify,disk);status('Export complete · '+file)})}
 button('body','Download video',()=>start(false));if(window.showSaveFilePicker)button('body','Write directly to disk',()=>start(true))
 button('body','Save still',()=>$('view').toBlob(b=>save(b,p.name+'.png')))
})
bind('projects',()=>{stop();
 dialog('<h2>Local projects</h2><p>The current edit autosaves in this browser. Save a named copy to keep it before switching. Download JSON for a portable copy.</p><input id=copy aria-label="Copy name"><br>')
 $('copy').value=p.name
 button('body','Save copy',()=>{try{localStorage.setItem('shot:'+ $('copy').value,JSON.stringify({...p,name:$('copy').value}));$('projects').click()}catch{alert('Storage full. Download JSON.')}})
 button('body','Download JSON',()=>save(new Blob([JSON.stringify(p)]),p.name+'.json'))
 button('body','Open JSON or GeoJSON',()=>{let f=document.createElement('input');f.type='file';f.onchange=async()=>{try{
 let o=JSON.parse(await f.files[0].text()),g=o.features?.[0]?.geometry||o.geometry||o
 let next=o.version?validate(o):validate({...p,name:f.files[0].name,title:'',points:(g.type==='Point'?[g.coordinates]:g.coordinates).map(q=>q.slice(0,2))})
 change(next,true);$('dialog').close()}catch(e){alert('Cannot open file. '+e.message)}};f.click()})
 for(let k of Object.keys(localStorage).filter(k=>k.startsWith('shot:'))){$('body').append(document.createElement('hr'));button('body',k.slice(5),()=>{change(validate(JSON.parse(localStorage[k])),true);$('dialog').close()});button('body','Remove',()=>{if(confirm('Remove this saved copy?')){localStorage.removeItem(k);$('projects').click()}})}
})
bind('help',()=>{
 dialog(`<h2>Relief 0.2</h2><p>Choose an example or find a place. A single point creates a circular shot. Clear the route and click along a valley for a flyover. The line shows your control points. The camera rounds corners. The Ōrongorongo example follows the connected upper reach only. Terrain sampling is approximate. Check tight bends in the preview.</p><img src="guide.jpg" alt="Aoraki orbit in the editor"><p>Change duration for speed. Dramatic lowers nominal clearance to 75% and increases banking on routes. Survey doubles clearance. Ascent adds twice the clearance during the shot. Orbit height accounts for the highest sampled ground and the subject.</p><p>Prepare preview after changes. Scrub to check the view, then export. Try 720p first on slower computers. Use direct disk output for long shots. If WebCodecs fails use recent desktop Chrome or Edge with hardware acceleration. Cancel stops the current job.</p><p>The terrain colours represent height and slope. Blue includes all zero elevations. Aerial and LINZ hillshade shots prepare finer tiles along the camera path and broader tiles in the distance. Standard, High and Ultra increase terrain or imagery detail and download size. Topo, historical and backup shots retain a uniform grid. Use Standard on slower computers. The cache contains geographic tiles that can reveal areas you visited. Disable and clear it for sensitive work. Select Local or Close for smaller areas. Large shots reduce detail automatically.</p><p>New shots start with LINZ aerial, LINZ elevation and place names. Choose LINZ aerial to hide labels or LINZ Topo for printed cartography. Labels in the shot use the central four by four tiles and hide behind terrain. Historical imagery uses modern LINZ elevation. Shaded relief (backup) uses Mapzen. Select Prepare preview after changing the surface. Relief uses a public <a href="https://basemaps.linz.govt.nz/" target="_blank">LINZ Basemaps</a> key. An optional replacement lasts for this page only. Clear the field to restore the default. If access fails, select Shaded relief. Historical layers are mosaics with varying dates and coverage. Split uses the same terrain for both periods. Check imagery rights and regional credits before distribution.</p><p>Projects accepts version 1 JSON and the first GeoJSON point or line in WGS84. Remove named copies there. Clearing site data also erases the autosave. Files remain local. Map requests reveal the area to providers and searches go to ArcGIS.</p><p>Duane Wilkins · <a href="mailto:pm4gis@gmail.com">pm4gis@gmail.com</a> · <a href="credits.txt">Data and software credits</a></p>`)
 button('body','Try the Aoraki orbit',()=>{$('dialog').close();change(sample(examples[0]),true);prepare()})
})
async function cacheInfo(){
 try{$('cacheCount').textContent=(await countTiles())+' of 384 tiles stored'}catch{$('cacheCount').textContent='Storage unavailable'}
}
$('cacheOn').checked=enabled()
$('cacheOn').onchange=()=>{try{localStorage.reliefCache=$('cacheOn').checked?'on':'off'}catch{status('Storage preference unavailable')}}
bind('clearCache',async()=>{try{await clearTiles();cacheInfo();status('Relief tile cache cleared. Projects unchanged.')}catch{status('Storage unavailable')}})
cacheInfo();sync(true);prepare()
