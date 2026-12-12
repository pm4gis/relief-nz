import {Output,StreamTarget,BufferTarget,Mp4OutputFormat,WebMOutputFormat,CanvasSource,canEncodeVideo} from 'mediabunny'
import {canvas} from './scene.js'
export function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export async function movie(scene,p,height,fps,quality,signal,notify,disk){
 const width=Math.round(height*16/9),bitrate=Math.round(width*height*fps*quality)
 const opts={width,height,bitrate}
 if(!window.VideoEncoder)throw Error('WebCodecs unavailable. Use current desktop Chrome or Edge over HTTPS.')
 const mp4=await canEncodeVideo('avc',opts)
 if(!mp4&&!await canEncodeVideo('vp9',opts))throw Error('Neither H.264 nor VP9 available. Try 720p at 30 fps.')
 let name=p.name.replace(/[^\p{L}\d -]/gu,'_')+'_'+new Date().toLocaleDateString('en-CA',{timeZone:'Pacific/Auckland'}).replaceAll('/','-')+'_'+height+'p'+fps+(mp4?'.mp4':'.webm')
 if(!disk&&bitrate*p.duration/8>300e6)throw Error('Use direct disk output or reduce duration, quality or resolution for a download under 300 MB.')
 let file=disk?await (await showSaveFilePicker({suggestedName:name})).createWritable():null
 let output
 try{
 const target=file?new StreamTarget(new WritableStream({write:c=>file.write(c)}),{chunked:true}):new BufferTarget()
 output=new Output({format:mp4?new Mp4OutputFormat({fastStart:false}):new WebMOutputFormat(),target})
 const c=canvas(width,height),src=new CanvasSource(c,{codec:mp4?'avc':'vp9',bitrate})
 output.addVideoTrack(src,{frameRate:fps});await output.start()
 const n=p.duration*fps,start=performance.now()
 for(let i=0;i<n;i++){
 signal.throwIfAborted()
 scene.render(c,i/Math.max(1,n-1));await src.add(i/fps,1/fps)
 if(i%5===0){notify('Encoding '+(mp4?'MP4':'WebM')+' · '+(i+1)+' / '+n+' frames · '+Math.round((performance.now()-start)/1000)+' s elapsed',(i+1)/n);await new Promise(r=>setTimeout(r,0))}
 }
 signal.throwIfAborted();notify('Finishing file…',1);await output.finalize()
 if(file)await file.close();else save(new Blob([target.buffer],{type:mp4?'video/mp4':'video/webm'}),name)
 return name
 }catch(e){if(output?.state==='started')await output.cancel().catch(()=>{});await file?.abort().catch(()=>{});throw e}
}
