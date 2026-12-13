export const publicBasemapsKey='c01m7c9k7p0xbs8rgc3k0qsf047'
export const examples=[
['Aoraki/Mount Cook',170.141925778,-43.595347559,4700],
['Mitre Peak',167.856166667,-44.632722222,2800],
['Rangitoto Island',174.868144803,-36.784727967,1700],
['Mauao',176.171996408,-37.630325847,1000],
['Wellington Harbour / Port Nicholson',174.838536178803,-41.267655068365,4400],
['Taupiri Scientific Reserve',175.202222222,-37.570277778,1600]]
const root='https://basemaps.linz.govt.nz/v1/tiles/'
export const sources={
 terrain:'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
 names:'https://services.arcgis.com/xdsHIIxuCWByZiCB/ArcGIS/rest/services/LINZ_NZ_Place_Names/FeatureServer/0/query',
 dem:root+'elevation/WebMercatorQuad/{z}/{x}/{y}.png?pipeline=terrain-rgb&api=',
 topo:root+'topo-raster/WebMercatorQuad/{z}/{x}/{y}.webp?api=',
 labels:root+'topographic-v2/WebMercatorQuad/{z}/{x}/{y}.pbf?api=',
 aerial:root+'aerial/WebMercatorQuad/{z}/{x}/{y}.webp?api=',
 pre:root+'scanned-aerial-imagery-pre-1990-01-01/WebMercatorQuad/{z}/{x}/{y}.webp?api=',
 post:root+'scanned-aerial-imagery-post-1989-12-31/WebMercatorQuad/{z}/{x}/{y}.webp?api='}
export function tile([x,y],z){return [(x+180)/360*2**z,(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)*2**(z-1)]}
export function plan(p){
 let z=p.detail, xs,ys,w,a,b
 for(;z>=6;z--){
 const t=p.points.map(q=>tile(q,z));xs=t.map(q=>q[0]);ys=t.map(q=>q[1])
 w=40075016*Math.cos(p.points[0][1]*Math.PI/180)/2**z
 a=Math.round((Math.min(...xs)+Math.max(...xs))/2);b=Math.round((Math.min(...ys)+Math.max(...ys))/2)
 if(Math.max(...xs.map(x=>Math.abs(x-a)),...ys.map(y=>Math.abs(y-b)))+(t.length===1?p.radius/w:0)<1.55)break
 }
 if(z<6)throw Error('Select a shorter route')
 return {z,a,b,w,xy:q=>{let [x,y]=tile(q,z);return [(x-a)*w,(y-b)*w]}}
}
export function route(points,r){
 if(points.length===1)return t=>[points[0][0]+r*Math.sin(t*2*Math.PI),points[0][1]+r*Math.cos(t*2*Math.PI)]
 let q=[points[0]]
 for(let p of points.slice(1))if(dist(p,q.at(-1))>5)q.push(p)
 if(q.length<2)throw Error('Separate points by at least 5 m')
 for(let k=0;k<4;k++){
 let out=[q[0]]
 for(let i=1;i<q.length;i++)for(let t of [.2,.8])out.push(mix(q[i-1],q[i],t))
 q=[...out,q.at(-1)]
 }
 let d=[0];for(let i=1;i<q.length;i++)d.push(d.at(-1)+dist(q[i],q[i-1]))
 return t=>{let v=t*d.at(-1),a=0,b=d.length-1;while(b-a>1){let m=(a+b)>>1;if(d[m]<v)a=m;else b=m}return mix(q[a],q[b],(v-d[a])/(d[b]-d[a]))}
}
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
