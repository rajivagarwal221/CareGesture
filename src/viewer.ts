import {circulation} from './circulation'
import {timing,ease} from './timing'
import {annotations} from './annotations'
import {retainFrame,reveal} from './reveal'
import {studioFX} from './studioFX'
import {studio,frameStage} from './studio'
import {animateMeshes,activity,duration} from './motion'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
const cache=new Map()
export function mount(el,model,select,status,transition={seen:{current:false},reduce:()=>true,running:()=>{}}){
 let finish=()=>{}
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.localClippingEnabled=true
 let presenting=false,flow=null,hover=-1,hoverAt=0,tapped=-1,tapTime=0

 let mode='Solid',cut=null,flight=0,quality=1.75
 const canvas=renderer.domElement
 el.append(canvas)
 canvas.style.visibility="hidden"
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(22,1,.001,1000),controls=new OrbitControls(camera,canvas)
 controls.zoomToCursor=true
 renderer.outputColorSpace=T.SRGBColorSpace
 const fx=studioFX(renderer)
 const lighting=studio(scene,el,model)
 let reflections
 function environment(){
   if(!ready)return
   const enable=quality>=2&&fx.capable&&model.title!=='Skeleton'
   if(!enable){scene.environment=null;reflections?.dispose();reflections=null;return}
   if(reflections)return
   const room=new T.Scene(),pmrem=new T.PMREMGenerator(renderer)
   room.background=new T.Color(0x34302f)
   const panel=new T.MeshBasicMaterial({color:new T.Color(4,3.95,3.9),side:T.DoubleSide})
   const surface=new T.PlaneGeometry(4,2)
   for(const [x,y,z] of [[-3,3,4],[4,1,-2],[-1,5,-3]]){
     const card=new T.Mesh(surface,panel)
     card.position.set(x,y,z);card.lookAt(0,0,0);room.add(card)
   }
   try{
     reflections=pmrem.fromScene(room,.04,.1,20,{size:64})
     scene.environment=reflections.texture
     scene.environmentIntensity=model.title==='Heart'?.15:.08
   }finally{pmrem.dispose();panel.dispose();surface.dispose()}
 }
 let meshes=[],dead=false,r=1,chosen=-1,isolated=false,opacity=1
 const clock={value:0}
 let picking,labels=false,whole=false,focusSize=null,settle=0,dragging=false,dragMode='Rotate'
 const assembly=[]
 function renderIDs(target,buffer){
   const depth=meshes.map(m=>m.material.depthWrite)
   try{
     picking.value=1;flow?.update(false)
     meshes.forEach(m=>m.material.depthWrite=true)
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     renderer.readRenderTargetPixels(target,0,0,target.width,target.height,buffer)
   }finally{
     renderer.setRenderTarget(null)
     picking.value=0;flow?.update(mode==="Solid"&&!cut)
     meshes.forEach((m,i)=>m.material.depthWrite=depth[i])
   }
 }
 const notes=annotations(el,model.labels,renderIDs)
 const pixel=new T.WebGLRenderTarget(1,1)
 const id=new Uint8Array(4)
 function setTime(t){
   clock.value=t
   const scrub=el.parentElement?.querySelector('.scrub input')
   if(scrub)scrub.value=String(Math.max(0,t))
 }
 let speed=0,frame=0,last=0,nextDraw=0,ready=false,visible=true
 let economical=!fx.capable,slowFrames=0,frameTime=0,lite=false,revealing=false
 function budget(){
   economical=quality<=1 || (quality<2 && (!fx.capable || lite))
   document.documentElement.toggleAttribute('data-slow',economical)
   transition.particles?.(quality>1&&fx.capable)
 }
 function tick(now){
   // Carry fractional frame deadlines across refreshes (including 40 Hz hosts).
   const interval=1000/(economical && (!fx.capable||quality<=1)?30:60)
   if(now+0.5<nextDraw){frame=requestAnimationFrame(tick);return}
   nextDraw=Math.max(now,nextDraw+interval)
   if(!economical && quality===1.6){
     frameTime+=Math.min(80,now-last)
     if(++slowFrames===48){
       const average=frameTime/slowFrames
       slowFrames=frameTime=0
       if(average>21){lite=true;budget();resize()}
     }
   }
   {
     if(presenting){lighting.drift(now*.00045);controls.autoRotate=true;controls.autoRotateSpeed=.75;controls.update(Math.min(.08,(now-last)/1000));controls.autoRotate=false}
     if(speed)setTime((Math.max(0,clock.value)+Math.min(now-last,80)*.001*speed)%duration)
     last=now
     draw()
   }
   frame=requestAnimationFrame(tick)
 }
 function playback(rate){
   speed=rate
   cancelAnimationFrame(frame)
   if(!dead && !document.hidden && !revealing && ready && visible && (speed||presenting) && activity(model.key)>=0){
     last=nextDraw=performance.now()
     frame=requestAnimationFrame(tick)
   }
 }
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility()})
 function visibility(){
   if(document.hidden||!visible){if(revealing)finish()}else if(ready)draw()
   playback(speed)
 }
 document.addEventListener('visibilitychange',visibility)
 observer.observe(el)
 function draw(){
 if(dead||document.hidden||!visible)return
 if(ready)notes.update(chosen,labels)
 flow?.update(mode==="Solid"&&!cut)
 fx.draw(scene,camera,ready&&mode==="Solid"&&opacity===1&&quality!==1.25&&!economical?quality:1,presenting,camera.position.distanceTo(controls.target))}
 let bounds,baseSize,angle=model.angle,refit=0
 function fit(){
 if(!bounds||!el.clientHeight||!el.clientWidth)return
 const prev=r
 // After a manual orbit, project the original box on the current camera axes.
 let size=focusSize||bounds
 if(!presenting){
   const axes=new T.Matrix4().makeRotationFromQuaternion(camera.quaternion.clone().invert())
   size=new T.Box3().setFromCenterAndSize(new T.Vector3(),size).applyMatrix4(axes).getSize(new T.Vector3())
 }
 r=frameStage(el,camera,size,presenting,model.title,!!focusSize)
 controls.maxDistance=Math.max(16,r*2)
 if(ready)camera.position.sub(controls.target).multiplyScalar(r/prev).add(controls.target)
 }
 function resize(){
 const w=el.clientWidth,h=el.clientHeight
 if(!w||!h||dead)return
 renderer.setPixelRatio(Math.min(devicePixelRatio,economical?1:model.size>25000000?Math.min(quality,1.25):quality))
 renderer.setSize(w,h);camera.aspect=w/h;fit();camera.updateProjectionMatrix();draw()
 }
 function schedule(){
 cancelAnimationFrame(refit)
 refit=requestAnimationFrame(()=>{if(!dead){fit();draw()}})
 }
 const host=el.parentElement
 const overlays=new ResizeObserver(schedule)
 function observe(){
 overlays.disconnect()
 host.querySelectorAll('.top,.tools,.poses,.selection,.loc').forEach(n=>overlays.observe(n))
 schedule()
 }
 const changes=new MutationObserver(observe)
 changes.observe(host,{childList:true})
 observe()
 document.addEventListener('fullscreenchange',schedule)
 controls.dampingFactor=.24
 function stopInertia(){
   cancelAnimationFrame(settle)
   if(controls.enableDamping){controls.enableDamping=false;controls.update()}
 }
 controls.addEventListener('start',()=>{
   finish();lighting.hold(true);cancelAnimationFrame(settle)
   controls.enableDamping=!transition.reduce()
 })
 controls.addEventListener('end',()=>{
   lighting.hold(false)
   if(!controls.enableDamping)return
   function ease(){
     if(!dead&&visible&&!document.hidden&&controls.update())settle=requestAnimationFrame(ease)
     else controls.enableDamping=false
   }
   settle=requestAnimationFrame(ease)
 })
 const ro=new ResizeObserver(resize);ro.observe(el);resize()
 controls.addEventListener('change',()=>{if(!controls.autoRotate)draw()})
 function focus(group=null){
 const mesh=group?.[0]||meshes[chosen]
 if(!mesh)return
 stopInertia();setTime(-1);playback(0);transition.pause?.()
 const b=new T.Box3().setFromObject(mesh,true)
 if(group)group.forEach(m=>b.expandByObject(m,true))
 const to=b.getCenter(new T.Vector3()),from=controls.target.clone(),eye=camera.position.clone()
 focusSize=b.getSize(new T.Vector3()).max(new T.Vector3(.004,.004,.004))
 fit()
 camera.position.copy(eye)
 const radius=r
 const end=to.clone().add(eye.clone().sub(from).setLength(radius))
 const start=performance.now()
 cancelAnimationFrame(flight)
 function move(now){
 const t=transition.reduce()?1:Math.min(1,(now-start)/timing.camera)
 const k=ease(t)
 controls.target.lerpVectors(from,to,k);camera.position.lerpVectors(eye,end,k);controls.update()
 if(t<1)flight=requestAnimationFrame(move)
 }
 if(transition.reduce())move(start);else flight=requestAnimationFrame(move)
 }
 controls.addEventListener('start',()=>cancelAnimationFrame(flight))
 function view(offset=0){
 cancelAnimationFrame(flight)
 stopInertia();focusSize=null
 angle=model.angle+offset
 camera.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),angle)
 fit();const a=angle
 controls.target.set(0,0,0);camera.position.set(Math.sin(a)*r,0,Math.cos(a)*r)
 camera.up.set(0,1,0);controls.update();draw()
 }
 function paint(){
 host.classList.toggle("solo",isolated)
 meshes.forEach((m,i)=>{
 m.visible=!m.userData.off&&(!isolated||i===chosen)
 const mat=m.material
 mat.emissive.copy(m.userData.original)
 if(m.userData.focus)m.userData.focus.value=Number(i===chosen||whole)
 mat.wireframe=mode==='Wireframe'
 mat.clippingPlanes=cut?[cut]:[]
 if(m.userData.xray)m.userData.xray.value=Number(mode==='X-ray')
 mat.opacity=m.userData.alpha*opacity*(flow?.has(m)&&mode==="Solid"&&!cut? .32:1)
 mat.transparent=mode==='X-ray'||m.userData.trans||mat.opacity<1;mat.depthWrite=mode!=='X-ray';mat.needsUpdate=true
 });draw()
 }
 function pick(i){hover=-1;whole=false;if(focusSize&&i!==chosen)view();if(i>=0&&meshes[i])meshes[i].userData.off=false;chosen=i;select(i);if(i<0)isolated=false;paint()}
 let start
 canvas.onpointerdown=e=>{
   start=e.button===0&&!e.shiftKey&&dragMode!=='Pan'?[e.clientX,e.clientY]:null
   dragging=false
   if(ready)cancelAnimationFrame(frame)
 }
 function hint(index){
   if(index===hover)return
   for(const i of [hover,index])if(meshes[i]?.userData.focus)meshes[i].userData.focus.value=(i===chosen||whole)?1:i===index?.38:0
   hover=index
   draw()
 }
 canvas.onpointerleave=()=>hint(-1)
 canvas.onpointermove=e=>{
   if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)dragging=true
   if(!ready||!picking||presenting||revealing||e.buttons||e.pointerType!=='mouse'||dragMode!=='Inspect'||e.timeStamp-hoverAt<90)return
   hoverAt=e.timeStamp;hint(hit(e))
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>playback(speed)
 canvas.onclick=e=>{
 if(!start||dragging||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
 if(!ready||!picking)return
 const index=hit(e)
 if(meshes[index]){presenting=false;playback(0);transition.pause?.()}
 pick(meshes[index]?index:-1)
 if(index>=0&&tapped===index&&e.timeStamp-tapTime<370){focus();tapped=-1}
 else{tapped=index;tapTime=e.timeStamp}
 }
 function hit(e){
 // Sample a single pixel of the same deformed, clipped scene, including the
 // off-axis stage projection. Restore the camera before updating selection.
 const rect=canvas.getBoundingClientRect()
 const prev=camera.view?{...camera.view}:null
 const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
 const w=prev?.fullWidth||rect.width,h=prev?.fullHeight||rect.height
 try{
   camera.setViewOffset(w,h,(prev?.offsetX||0)+x*w-.5,(prev?.offsetY||0)+y*h-.5,1,1)
   renderIDs(pixel,id)
 }finally{
   camera.view=prev;camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 return id[0]+256*id[1]-1
 }
 const abort=new AbortController()
 function free(root){
 root.traverse(m=>{if(m.isMesh){m.geometry.dispose();for(const v of Object.values(m.material))if(v?.isTexture){v.dispose();v.image?.close?.()}m.material.dispose()}})
 }
 async function load(){
 status('Loading…')
 let buf=cache.get(model.key)
 if(!buf){
 const signal=abort.signal
 const resp=model.parts?await (async()=>{
   const parts=[]
   let received=0
   for(let i=0;i<model.parts.length;i+=5){
     const group=await Promise.all(model.parts.slice(i,i+5).map(async name=>{
       const r=await fetch('/assets/'+name+'.bin',{signal})
       if(!r.ok)throw Error()
       const part=await r.blob()
       received+=part.size
       if(!dead)status('Loading '+Math.floor(received/model.compressed*94)+'%')
       return part
     }))
     parts.push(...group)
   }
   return new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip')))
 })():await fetch('/model/'+encodeURIComponent(model.key),{signal:abort.signal})
 if(!resp.ok)throw Error()
 const reader=resp.body.getReader(),bytes=new Uint8Array(model.size)
 let at=0
 while(true){const {done,value}=await reader.read();if(done)break;bytes.set(value,at);at+=value.length;if(dead){await reader.cancel();return}if(!model.parts)status('Loading '+Math.round(at/model.size*100)+'%')}
 if(dead)return
 if(at!==model.size)throw Error()
 buf=bytes.buffer
 if(model.size<24000000){cache.set(model.key,buf);while(cache.size>2)cache.delete(cache.keys().next().value)}
 }
 if(dead)return
 const gltf=await new GLTFLoader().parseAsync(buf,'')
 const root=gltf.scene
 if(dead){free(root);return}
 root.traverse(m=>{if(m.isMesh){meshes.push(m);m.material=m.material.clone();m.userData={nodeName:gltf.parser.json.nodes[gltf.parser.associations.get(m)?.nodes]?.name||m.userData.name,original:m.material.emissive.clone(),alpha:m.material.opacity,trans:m.material.transparent}}})
 meshes.sort((a,b)=>(gltf.parser.associations.get(a)?.nodes??0)-(gltf.parser.associations.get(b)?.nodes??0))
 const box=new T.Box3().setFromObject(root,true),size=box.getSize(new T.Vector3()),scale=2/Math.max(size.x,size.y,size.z)
 const group=new T.Group();group.add(root);group.scale.setScalar(scale);group.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
 scene.add(group);group.updateMatrixWorld(true);picking=animateMeshes(meshes,model,clock)
 flow=circulation(meshes,clock,picking)
 for(const m of meshes){
   const mat=m.material
   if(!mat.isMeshStandardMaterial)continue
   if(model.title==='Heart')mat.roughness=Math.max(.42,Math.min(mat.roughness,.58))
   if(model.title==='Brain')mat.roughness=Math.max(.7,mat.roughness)
   if(model.title==='Skeleton'){mat.roughness=Math.max(.81,mat.roughness);mat.metalness=0}
 }
 bounds=size.clone().multiplyScalar(scale);baseSize=bounds.clone();fit()
 controls.minDistance=.025
 // Only the two audited optical stacks have explicit assembly offsets.
 if(model.key==='Eye_Ear_System'){
   for(const mesh of meshes){
     const part=mesh.userData.nodeName?.match(/^(Left|Right) (iris|pupil|cornea)\b/)
     if(!part)continue
     const delta=new T.Vector3(0,0,part[2]==='cornea'?.39:.18)
     delta.applyMatrix3(new T.Matrix3().setFromMatrix4(mesh.parent.matrixWorld).invert())
     assembly.push({mesh,origin:mesh.position.clone(),delta})
   }
 }
 view()
 ready=true;environment();draw();playback(speed);status('')
 // Wait for React to restore the control rails and for the camera to fit.
 const first=!transition.seen.current
 transition.seen.current=model.title
 const start=()=>{
   if(dead)return
   fit();draw()
   canvas.style.visibility=''
   if(transition.reduce()||!visible||el.clientWidth===0){
     el.querySelector('.previousModel')?.remove()
     return
   }
   transition.running(true)
   revealing=true
   cancelAnimationFrame(frame)
   finish=reveal(renderer,scene,camera,meshes,first,presenting&&!economical,draw,()=>{
     revealing=false
     transition.running(false)
     playback(speed)
   })
 }
 const raf=requestAnimationFrame(start)
 finish=()=>{cancelAnimationFrame(raf);canvas.style.visibility='';el.querySelector('.previousModel')?.remove()}
 }
 load().catch(()=>{if(!dead){cache.delete(model.key);status('Model unavailable')}})
 return {
 tool(name){
   dragMode=name
   controls.mouseButtons.LEFT=name==='Pan'?T.MOUSE.PAN:T.MOUSE.ROTATE
   controls.touches.ONE=name==='Pan'?T.TOUCH.PAN:T.TOUCH.ROTATE
   canvas.style.cursor=name==='Pan'?'move':name==='Inspect'?'crosshair':'grab'
 },
 labels(on){labels=on;draw()},
 whole(on){whole=on;paint()},
 canSeparate(){return assembly.length===6},
 separate(on){
   if(assembly.length!==6)return
   if(on){finish();playback(0);setTime(-1);transition.pause?.()}
   for(const {mesh,origin,delta} of assembly)mesh.position.copy(origin).addScaledVector(delta,on?1:0)
   scene.updateMatrixWorld(true)
   bounds.copy(baseSize)
   if(on){
     // Keep the original orbit center while allowing for the projected corneas.
     for(const {mesh} of assembly){
       const box=new T.Box3().setFromObject(mesh,true)
       bounds.z=Math.max(bounds.z,2*box.max.z,-2*box.min.z)
     }
   }
   view(on?Math.PI/2:0)
 },
 flowCount(){return flow?.count||0},
 circulation(on,rate,amount){flow?.configure(on,rate,amount);paint()},
 urinary(){
   if(!ready||model.key!=='Male_Reproductive_System')return
   const parts=meshes.filter(m=>/^(Urinary bladder|(?:Left|Right) distal ureter) \|/.test(m.userData.nodeName))
   if(parts.length!==3)return
   pick(-1)
   meshes.forEach(m=>m.userData.off=!parts.includes(m))
   paint();focus(parts)
 },
 compact(on){
   const i=model.labels.indexOf('Vessel branches')
   if(i<0||!ready||!meshes[i])return
   meshes[i].userData.off=on
   if(chosen===i)pick(-1)
   isolated=false;paint();view()
 },
 mark(){return {eye:camera.position.toArray(),target:controls.target.toArray(),radius:r}},
 recall(b){stopInertia();cancelAnimationFrame(flight);camera.position.fromArray(b.eye);controls.target.fromArray(b.target)
   camera.position.sub(controls.target).multiplyScalar(r/b.radius).add(controls.target);controls.update();draw()},
 reconstruct(){
   if(!ready||!presenting||transition.reduce()||quality<=1||!fx.capable)return
   finish();cancelAnimationFrame(frame);revealing=true;transition.running(true)
   finish=reveal(renderer,scene,camera,meshes,false,true,draw,()=>{
     revealing=false;transition.running(false);playback(speed)
   })
 },
 skip(){finish()},present(on){if(presenting&&!on&&ready)finish();presenting=on;if(!on)lighting.drift(0);schedule()},playback,focus,quality(v){quality=v;slowFrames=frameTime=0;lite=false;budget();environment();resize()},
 save(){
 const ratio=renderer.getPixelRatio(),w=el.clientWidth,h=el.clientHeight
 try{
 renderer.setPixelRatio(Math.min(3,3200/Math.max(w,h),renderer.capabilities.maxTextureSize/Math.max(w,h)))
 draw();canvas.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=model.key+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)})
 }finally{renderer.setPixelRatio(ratio);draw()}},
 inspect(style,axis,value){mode=style;cut=axis==='Off'?null:new T.Plane(new T.Vector3(...(axis==='X'?[1,0,0]:axis==='Y'?[0,1,0]:[0,0,1])),value);paint()},
 time(){return Math.max(0,clock.value)},seek(time){setTime(time);draw()},view,pick,zoom(f){camera.position.sub(controls.target).multiplyScalar(f).add(controls.target);controls.update()},isolate(){isolated=!isolated;paint()},hide(){if(meshes[chosen])meshes[chosen].userData.off=true;pick(-1)},all(){meshes.forEach(m=>m.userData.off=false);pick(-1)},opacity(v){opacity=v;paint()},dispose(){if(ready){finish();retainFrame(el,canvas)}dead=true;reflections?.dispose();flow?.dispose();host.classList.remove("solo");cancelAnimationFrame(settle);notes.dispose();pixel.dispose();fx.dispose();lighting.dispose();cancelAnimationFrame(refit);overlays.disconnect();changes.disconnect();document.removeEventListener("fullscreenchange",schedule);cancelAnimationFrame(flight);observer.disconnect();document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(frame);abort.abort();ro.disconnect();controls.dispose();free(scene);renderer.dispose();canvas.remove()}}
}

