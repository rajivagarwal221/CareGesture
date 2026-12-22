import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'

RectAreaLightUniformsLib.init()

// Area lights soften specular response without modifying the exported textures.
export function studio(scene:T.Scene,el:HTMLElement,model){
 const host=el.parentElement!
 const rig=new T.Group()
 const gain=({Heart:1.02,Skeleton:1.07,Brain:1.04})[model.title]??1
 const area=(color,power,w,h,x,y,z)=>{
   const light=new T.RectAreaLight(color,power*gain,w,h)
   light.position.set(x,y,z)
   light.lookAt(0,0,0)
   rig.add(light)
 }
 area(0xfffaf6,4.25,5,4,-3,4,4)
 area(0xf9fbff,1.68,6,5,4,1,3.5)
 area(0xfff3e6,3.1,3,4,1,2,-3.5)
 rig.add(new T.HemisphereLight(0xf7fbff,0xffebe2,1.28*gain))
 scene.add(rig)
 host.style.setProperty('--accent-rgb','143 175 212')
 const preview=new Image()
 preview.onload=()=>{
   const c=document.createElement('canvas')
   c.width=c.height=32
   const ctx=c.getContext('2d')!
   ctx.drawImage(preview,0,0,32,32)
   const data=ctx.getImageData(0,0,32,32).data
   let count=0,channels=[0,0,0]
   for(let i=0;i<data.length;i+=4){
     if(data[i+3]<180)continue
     count++
     for(let j=0;j<3;j++)channels[j]+=data[i+j]
   }
   if(count)host.style.setProperty('--accent-rgb',channels.map(v=>Math.round(v/count)).join(' '))
 }
 if(model.thumb)preview.src=model.thumb
 let held=false
 const fine=matchMedia('(hover:hover) and (pointer:fine) and (min-width:961px) and (prefers-reduced-motion:no-preference)')
 function move(e:PointerEvent){
   if(!fine.matches||held||e.buttons||e.pointerType==='touch'||document.documentElement.dataset.reduce==='true'||host.matches(':has(.loc,.selection,.scrub,[data-measuring])'))return
   const rect=host.getBoundingClientRect()
   const x=2*(e.clientX-rect.left)/rect.width-1,y=2*(e.clientY-rect.top)/rect.height-1
   const amount=4/Math.max(1,Math.hypot(x,y))
   host.style.setProperty('--px',x*amount+'px')
   host.style.setProperty('--py',y*amount+'px')
 }
 function reset(){host.style.setProperty('--px','0px');host.style.setProperty('--py','0px')}
 host.addEventListener('pointermove',move)
 return {drift(t){rig.rotation.y=.14*Math.sin(t)},hold(value){held=value},dispose(){preview.onload=null;host.removeEventListener('pointermove',move);reset();scene.remove(rig)}}
}

// Fit either alongside the title or below it, whichever gives more usable area.
export function frameStage(el:HTMLElement,camera:T.PerspectiveCamera,size:T.Vector3,orbit:boolean,modelTitle:string,focus=false){
 const host=el.parentElement!,rect=el.getBoundingClientRect()
 const bounds=(selector:string)=>host.querySelector(selector)?.getBoundingClientRect()
 const top=bounds('.top'),tools=bounds('.tools'),foot=bounds('.poses'),label=bounds('.selection'),loc=bounds('.loc')
 const pad=rect.width<480?7:10
 const rail=tools?.width && tools.left<rect.left+rect.width/2
 const docked=rail && top && top.right>rect.left+rect.width/2
 const start=docked?tools.right-rect.left+pad:pad
 const right=(docked?Math.min(top.left,foot?.width?foot.left:rect.right):tools?.width?tools.left:rect.right)-rect.left-pad
 const bottom=Math.min(...[docked?null:foot,label,loc].map(b=>b?.height?b.top:rect.bottom))-rect.top-pad
 const width=orbit?Math.hypot(size.x,size.z):size.x
 const depth=orbit?width:size.z
 const focal=.5*rect.height/Math.tan(T.MathUtils.degToRad(camera.fov/2))
 function candidate(left,upper){
   const w=Math.max(1,right-left),h=Math.max(1,bottom-upper)
   const scale=Math.min(w/width,h/size.y)
   const cx=T.MathUtils.clamp(rect.width/2,left+scale*width/2,right-scale*width/2)
   return {scale,cx,cy:upper+h/2}
 }
 const side=candidate((top?.right??rect.left)-rect.left+pad,pad)
 const below=candidate(pad,(top?.bottom??rect.top)-rect.top+pad)
 const best=docked?candidate(start,pad):side.scale>=below.scale?side:below
 const {scale,cx,cy}=best
 camera.setViewOffset(rect.width,rect.height,rect.width/2-cx,rect.height/2-cy,rect.width,rect.height)
 // Reserve room for lung expansion and the near edge of the projected box.
 const margins={'Heart':1.05,'Brain':1.035,'Lungs':1.115,'Skeleton':1.025,'Digestive tract':1.05,'Spine':1.045,'Eyes & ears':1.055,'Thyroid':1.065,'Female reproductive system':1.045,'Male reproductive system':1.055}
 const margin=focus?1.24:margins[modelTitle]??1.06
 const distance=focal/scale*margin+depth*(modelTitle==='Heart'&&!orbit&&!focus ? .30 : .50)
 const pixels=focal/distance
 host.style.setProperty('--sx',cx+'px')
 host.style.setProperty('--sy',cy+'px')
 host.style.setProperty('--floor',Math.min(bottom+3,cy+pixels*size.y*.54+6)+'px')
 host.style.setProperty('--span',Math.max(32,width*pixels*.86)+'px')
 return distance
}
