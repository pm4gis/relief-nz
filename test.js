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
