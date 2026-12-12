import {movie} from './movie.js'
window.test=async fps=>movie({render(c,t){let ctx=c.getContext('2d');ctx.fillStyle='rgb('+Math.round(t*255)+',50,80)';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='white';ctx.fillText(Math.round(t*(60*fps-1)),10,40)}},{duration:60,name:'Clock'},90,fps,.3,new AbortController().signal,()=>{},false)
