import {entrance,timing} from './timing'
import * as T from 'three'

// Keep a single frame across canceled requests without retaining old WebGL contexts.
export function retainFrame(host:HTMLElement,canvas:HTMLCanvasElement){
 const frame=document.createElement('canvas')
 frame.className='previousModel'
 frame.width=canvas.width
 frame.height=canvas.height
 frame.getContext('2d')!.drawImage(canvas,0,0)
 host.querySelector('.previousModel')?.remove()
 host.prepend(frame)
}

export function transfer(host:HTMLElement,source:HTMLImageElement){
 const from=source.getBoundingClientRect(),to=host.getBoundingClientRect()
 if(!from.width||!to.width)return
 const ghost=source.cloneNode() as HTMLImageElement
 ghost.className='modelTransfer'
 ghost.alt=''
 const size=Math.min(to.width*.64,to.height*.85)
 const destX=parseFloat(host.parentElement!.style.getPropertyValue('--sx'))||to.width/2
 const destY=parseFloat(host.parentElement!.style.getPropertyValue('--sy'))||to.height/2
 Object.assign(ghost.style,{width:size+'px',height:size+'px',left:to.left+destX-size/2+'px',top:to.top+destY-size/2+'px'})
 document.body.append(ghost)
 const dx=from.left+from.width/2-to.left-destX,dy=from.top+from.height/2-to.top-destY
 const motion=ghost.animate([
   {transform:'translate('+dx+'px,'+dy+'px) scale('+Math.min(from.width,from.height)/size+')',opacity:1},
   {transform:'none',opacity:.86,offset:.78},{transform:'none',opacity:0}
 ],{duration:timing.drawer,easing:entrance})
 motion.onfinish=()=>ghost.remove()
 return ()=>{motion.cancel();ghost.remove()}
}

function cloud(meshes:T.Mesh[]){
 const counts=meshes.map(m=>m.geometry.attributes.position.count)
 const total=counts.reduce((a,b)=>a+b,0),count=Math.min(document.documentElement.hasAttribute("data-slow")?1200:navigator.hardwareConcurrency>=8?3600:1600,total)
 const xyz=new Float32Array(count*3),point=new T.Vector3()
 let mesh=0,base=0
 for(let i=0;i<count;i++){
   const vertex=Math.floor(i*total/count)
   while(vertex>=base+counts[mesh])base+=counts[mesh++]
   const m=meshes[mesh]
   point.fromBufferAttribute(m.geometry.attributes.position,vertex-base).applyMatrix4(m.matrixWorld).toArray(xyz,i*3)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{phase:{value:0}},
   vertexShader:`uniform float phase;
   void main(){
     vec3 offset=fract(sin(position.yzx*312.25)*821.3)-.5;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position+offset*.85*pow(1.-phase,3.),1.);
     gl_PointSize=2.4;
   }`,
   fragmentShader:`uniform float phase;
   void main(){gl_FragColor=vec4(.08,.53,.95,(1.-smoothstep(.5,1.,phase))*(1.-smoothstep(.25,.5,length(gl_PointCoord-.5))));}`
 })
 const points=new T.Points(geometry,material)
 points.frustumCulled=false
 return points
}

// Use the same camera and geometry for both passes. No overlay intercepts pointer events.
export function reveal(renderer,scene,camera,meshes,first:boolean,particles:boolean,draw,done){
 const canvas=renderer.domElement,host=canvas.parentElement
 const prior=host.querySelector('.previousModel')
 const duration=first?620:particles?580:460
 const animations:Animation[]=[]
 const mask='linear-gradient(to bottom,black 42%,transparent 58%)'
 const sweep=node=>node.animate([0,1].map(i=>({
   maskImage:mask,maskSize:'100% 300%',maskPosition:'0 '+((1-i)*100)+'%',
   opacity:i
 })),{duration,easing:entrance,fill:'both'})
 let wire,points,frame=0,ended=false
 if(first){
   const material=new T.MeshBasicMaterial({color:0x1583cc,wireframe:true,transparent:true,opacity:.36})
   wire=document.createElement('canvas')
   wire.width=canvas.width;wire.height=canvas.height;wire.className='scanWire'
   scene.overrideMaterial=material
   try{
     renderer.render(scene,camera)
     wire.getContext('2d').drawImage(canvas,0,0)
   }finally{scene.overrideMaterial=null;material.dispose();draw()}
   host.append(wire)
   wire.style.maskImage='linear-gradient(black 36%,#0003 47%,black 50%,#0006 55%)'
   wire.style.maskSize='100% 300%'
   animations.push(wire.animate([{maskPosition:'0 100%'},{maskPosition:'0 0%'}],{duration,easing:entrance}))
   animations.push(wire.animate([{opacity:.56},{opacity:0}],{duration,fill:'both'}))
 }else if(particles){
   points=cloud(meshes)
   scene.add(points)
   const density=value=>meshes.forEach(m=>{if(m.userData.solid)m.userData.solid.value=value})
   density(0)
   draw()
   const start=performance.now()
   function step(now){
     points.material.uniforms.phase.value=Math.min(1,(now-start)/duration)
     density(T.MathUtils.smoothstep(points.material.uniforms.phase.value,.35,.93))
     draw()
     if(!ended)frame=requestAnimationFrame(step)
   }
   frame=requestAnimationFrame(step)
 }
 if(prior)animations.push(prior.animate([{opacity:1},{opacity:0}],{duration:duration*.85,fill:'both'}))
 const main=points?canvas.animate([{opacity:0},{opacity:1,offset:.22},{opacity:1}],{duration}):sweep(canvas)
 animations.push(main)
 function finish(){
   if(ended)return
   ended=true
   cancelAnimationFrame(frame)
   animations.forEach(a=>a.cancel())
   wire?.remove();prior?.remove()
   if(points){
     for(const m of meshes)if(m.userData.solid)m.userData.solid.value=1
     scene.remove(points);points.geometry.dispose();points.material.dispose();draw()}
   done()
 }
 main.onfinish=finish
 return finish
}
