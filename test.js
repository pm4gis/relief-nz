import assert from 'node:assert/strict'
import {plan,examples,dist,route} from './geo.js'
for(let [name,x,y,r] of examples){
 const g=plan({points:[[x,y]],detail:11,radius:r}),c=g.xy([x,y]),f=route([c],r)
 for(let i=0;i<=100;i++)assert(Math.abs(dist(c,f(i/100))-r)<1e-7)
 assert(dist(f(0),f(1))<1e-7)
}
let f=route([[0,0],[1,1],[400,30],[800,400],[1200,0]])
assert.deepEqual(f(0),[0,0]);assert.deepEqual(f(1),[1200,0])
for(let i=0;i<3600;i++)assert(dist(f(i/3600),f((i+1)/3600))<.5)
assert.throws(()=>route([[0,0],[1,0]]))
console.log('Six orbits, path endpoints, near duplicates and step bounds passed')

import {layout,edgeSteps,snap} from './lod.js'
import river from './river.js'
let joins=0
for(const points of [...examples.map(e=>[e.slice(1,3)]),river]){
 const radius=points===river?4700:examples.find(e=>e[1]===points[0][0])[3]
 const g=plan({points,radius,detail:points===river?13:11}),xy=points.map(g.xy),path=route(xy,radius)
 let last=0
 for(const [quality,n] of [['Standard',64],['High',128],['Ultra',128]]){
  const tiles=layout(g,path,xy.length===1?xy[0]:null,quality)
  assert(tiles.length>last&&tiles.length<=130);last=tiles.length
  for(let i=0;i<=1200;i++){
   const [x,y]=path(i/1200).map(q=>q/g.w)
   assert.equal(tiles.filter(t=>x>=t.left&&x<t.left+t.size&&y>=t.top&&y<t.top+t.size).length,1)
  }
  function side(t,d){
   const s=edgeSteps(t,tiles),points=new Set()
   for(let i=0;i<=n;i++){
    let [u,v]=snap(d===0?0:d===1?n:i,d===2?0:d===3?n:i,n,s)
    points.add(d<2?t.top+v*t.size/n:t.left+u*t.size/n)
   }
   return points
  }
  for(const t of tiles)for(const q of tiles){
   const test=(dir,lo,hi)=>{
    if(lo>=hi)return
    const subset=s=>[...s].filter(v=>v>=lo&&v<=hi)
    assert.deepEqual(subset(side(t,dir)),subset(side(q,dir-1)))
    joins++
   }
   if(t.left+t.size===q.left)test(1,Math.max(t.top,q.top),Math.min(t.top+t.size,q.top+q.size))
   if(t.top+t.size===q.top)test(3,Math.max(t.left,q.left),Math.min(t.left+t.size,q.left+q.size))
  }
 }
}
console.log(joins,'shared boundaries matched at all three quality levels. All trajectory samples covered.')
