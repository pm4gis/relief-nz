// All patch bounds are in units of the original project zoom, relative to its centre.
export function layout(g,path,orbit,quality='Standard'){
 const tier=['Standard','High','Ultra'].indexOf(quality)
 const limit=[58,88,130][tier], max=Math.min(g.z+1+tier,17)
 const sight=[]
 for(let i=0;i<=160;i++){
  const t=i/160,[x,y]=path(t),[tx,ty]=orbit||path(t+.018)
  const d=Math.hypot(tx-x,ty-y)||1
  sight.push([x/g.w,y/g.w,1],[(x+(tx-x)/d*g.w*.35)/g.w,(y+(ty-y)/d*g.w*.35)/g.w,.82])
 }
 if(orbit)sight.push([orbit[0]/g.w,orbit[1]/g.w,1])
 const patches=[]
 function add(z,x,y){
  const size=2**(g.z-z),left=x*size-g.a,top=y*size-g.b
  let score=0
  for(const [u,v,weight] of sight){
   const dx=Math.max(0,left-u,u-left-size),dy=Math.max(0,top-v,v-top-size)
   score=Math.max(score,weight*size/(.14+Math.hypot(dx,dy)))
  }
  patches.push({z,x,y,size,left,top,score})
 }
 const start=Math.max(5,g.z-2),scale=2**(g.z-start)
 for(let i=-2;i<2;i++)for(let j=-2;j<2;j++)add(start,Math.round(g.a/scale)+i,Math.round(g.b/scale)+j)
 while(patches.length+3<=limit){
  let best=patches.filter(p=>p.z<max).sort((a,b)=>b.score-a.score)[0]
  if(!best)break
  patches.splice(patches.indexOf(best),1)
  for(let i=0;i<4;i++)add(best.z+1,best.x*2+i%2,best.y*2+(i>>1))
 }
 return patches.sort((a,b)=>b.z-a.z||b.score-a.score)
}

// Snap edge vertices to the coarser neighbour's grid. Both tiles then use the
// exact same positions and heights. Extra triangles on the fine side collapse.
export function edgeSteps(p,list){
 const r=p.left+p.size,b=p.top+p.size
 let sides=[1,1,1,1]
 for(const q of list){
  const ratio=q.size/p.size
  if(ratio<=1)continue
  if(q.top<b&&q.top+q.size>p.top){
   if(q.left+q.size===p.left)sides[0]=ratio
   if(q.left===r)sides[1]=ratio
  }
  if(q.left<r&&q.left+q.size>p.left){
   if(q.top+q.size===p.top)sides[2]=ratio
   if(q.top===b)sides[3]=ratio
  }
 }
 return sides
}
export function snap(i,j,n,s){
 if(i===0||i===n){const k=s[i===0?0:1];j=Math.round(j/k)*k}
 if(j===0||j===n){const k=s[j===0?2:3];i=Math.round(i/k)*k}
 return [i,j]
}
