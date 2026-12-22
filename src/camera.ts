import {browserSession} from './browserSession'
const hosted=!!(window as any).carePages
import {handOverlay,restingTip} from './handOverlay'

export async function track(video,canvas,profile,patient,receive,onError,enabled,status){
 const stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480,frameRate:30}})
 video.srcObject=stream
 let process=hosted?browserSession():null
 let detector,ws,frame,retry,watchdog,stopped=false,attempt=0,last=-1,lastFrame=performance.now()
 let send,rest=restingTip(profile.base),hadHand=false,epoch=0,connected=false
 const clear=()=>{
   for(const c of [canvas,document.querySelector('.handAnalysis canvas')])if(c)c.getContext('2d').clearRect(0,0,c.width,c.height)
 }
 function stop(){
   if(stopped)return
   stopped=true;if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);clearTimeout(retry);clearInterval(watchdog)
   stream.getTracks().forEach(t=>t.stop());ws?.close();detector?.close();video.srcObject=null;clear()
 }
 function fail(reason){if(!stopped){stop();onError(reason)}}
 function reset(p){
   if(hosted)process=browserSession()
   profile=p;rest=restingTip(p.base);epoch++
   if(ws?.readyState===1)ws.send(JSON.stringify({profile:p}))
 }
 function connect(){
   if(stopped)return
   const socket=ws=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/stream')
   const queue=[]
   
   const deadline=setTimeout(()=>{if(socket.readyState===0)socket.close()},7000)
   socket.onopen=()=>{
     clearTimeout(deadline)
     if(stopped||ws!==socket)return
     reset(profile)
   }
   socket.onmessage=e=>{
     if(stopped||ws!==socket)return
     const r=JSON.parse(e.data)
     if(r.reset){
       connected=true
       status(attempt?'Recognition reconnected':'Recognition connected')
       attempt=0
       return
     }
     const sample=queue.shift()
     if(!sample)return
     if(sample.epoch!==epoch||performance.now()-sample.at>400){
       if(r.send)receive({send:true,stale:true})
       return
     }
     receive({...sample,...r})
   }
   socket.onclose=()=>{
     clearTimeout(deadline)
     if(stopped||ws!==socket)return
     connected=false;epoch++
     status('Recognition disconnected · Reconnecting')
     receive({connectionLost:true})
     retry=setTimeout(()=>{send=connect()},Math.min(8000,1000*2**attempt++))
   }
   socket.onerror=()=>socket.close()
   return (sample,points)=>{
     if(!connected||socket.readyState!==1)return
     if(queue.length&&sample.at-queue[0].at>1500){socket.close();return}
     if(queue.length>=4||socket.bufferedAmount>4096)return
     queue.push(sample)
     socket.send(JSON.stringify({patient,time:sample.at/1000,active:enabled(),points}))
   }
 }
 try{
   await video.play()
   status('Loading hand tracking model')
   try{
     const {HandLandmarker,FilesetResolver}=await import('@mediapipe/tasks-vision')
     const files=await FilesetResolver.forVisionTasks('/wasm')
     const local=!hosted&&await fetch('/hand_landmarker.task',{method:'HEAD'})
     const path=local&&local.ok?'/hand_landmarker.task':'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
     const response=await fetch(path,{signal:AbortSignal.timeout(30000)})
     if(!response.ok)throw Error()
     const modelAssetBuffer=new Uint8Array(await response.arrayBuffer())
     status('Starting hand tracking')
     let runtimeURL=''
     try{
       if(hosted){
         const runtime=await fetch(files.wasmBinaryPath+'.gzbin')
         if(!runtime.ok)throw Error()
         const bytes=await new Response(runtime.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
         runtimeURL=URL.createObjectURL(new Blob([bytes],{type:'application/wasm'}))
         files.wasmBinaryPath=runtimeURL
       }
       detector=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer},runningMode:'VIDEO',numHands:1})
     }finally{if(runtimeURL)URL.revokeObjectURL(runtimeURL)}
     const paint=handOverlay(video,canvas,HandLandmarker.HAND_CONNECTIONS)
     status('Connecting to recognition')
     if(hosted){
       connected=true
       status('On-device recognition')
       send=(sample,points)=>receive({...sample,...process(sample.at/1000,points,profile,enabled())})
     }else send=connect()
     stream.getVideoTracks()[0].onended=()=>fail('Camera disconnected. Reconnect it and retry.')
     lastFrame=performance.now()
     watchdog=setInterval(()=>{
       if(document.hidden)lastFrame=performance.now()
       if(performance.now()-lastFrame>1800&&!document.hidden)fail('Camera frames stopped. Check the camera and retry.')
     },500)
     function tick(){
       if(stopped)return
       frame=video.requestVideoFrameCallback?.(tick)??requestAnimationFrame(tick)
       if(video.currentTime===last||video.readyState<2)return
       last=video.currentTime
       const at=lastFrame=performance.now()
       try{
         const raw=detector.detectForVideo(video,at).landmarks[0]||[]
         const points=raw.length===21&&raw.every(p=>[p.x,p.y,p.z].every(Number.isFinite))?raw:[]
         const light=paint(points,at,rest)
         if(points.length)hadHand=true
         else epoch++
         const sample={at,epoch,light,count:points.length,lost:hadHand&&!points.length,connected}
         if(!points.length||!connected)receive(sample)
         send(sample,points.map(p=>[p.x,p.y*canvas.height/canvas.width,p.z]))
       }catch{fail('Hand tracking stopped. Restart the camera to retry.')}
     }
     tick()
     return {stop,reset}
   }catch{
     throw new Error('Hand model download or initialization failed. Check connectivity or the local model and retry.')
   }
 }catch(e){stop();throw e}
}
