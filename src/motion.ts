import * as T from 'three'
export const duration=6
// Only bind the audited exports. A new GLB needs its own geometry check.
const activities=[
 ['realistic_human_heart_-_diagram','Heartbeat'],
 ['realistic_human_lungs','Breathing'],
 ['human_brain','Surface pulse'],
 ['Digestive_Tract_Precision','Peristalsis'],
 ['Full_Skeletal_System_Precision','Rib movement'],
 ['Spine_System','Spine flexion'],
 ['Eye_Ear_System','Gaze & sound'],
 ['Thyroid_System','Swallowing'],
 ['Female_Reproductive_System','Uterine wave'],
 ['Male_Reproductive_System','Vessel highlight']
]
export function activity(key:string){return activities.findIndex(([k])=>k===key)}
export function description(key:string){return activities[activity(key)]?.[1]}

// Y is superior and +Z anterior in the centered exports. Use a single six-second
// phase for every connected part. Zero and negative time both show the source pose.
const vertex = `
vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
vec3 q=p;
float phi=max(0.,cgTime)*1.0471975512;
float lungPhase=fract(phi/3.14159265);
float breath=smoothstep(.015,.405,lungPhase)*(1.-smoothstep(.42,.965,lungPhase));
float envelope=smoothstep(0.,.42,phi)*(1.-smoothstep(5.86,6.2831853,phi));
float light=0.;
if(cgTime>0. && cgTime<6.){
 if(cgMode==0){
   // The two meshes share a field, including the posterior vessel junctions.
   float u=fract(7.*phi/6.2831853);
   float systole=smoothstep(.045,.232,u)*(1.-smoothstep(.265,.66,u));
   float filling=smoothstep(.51,.78,u)*(1.-smoothstep(.81,1.,u));
   float beat=systole-.108*filling;
   float rootPulse=smoothstep(.13,.31,u)*(1.-smoothstep(.32,.6,u));
   q.y+=.006*rootPulse*smoothstep(.12,.43,p.y)*(1.-smoothstep(.45,.73,p.y));
   float apex=1.-smoothstep(-.94,.38,p.y);
   float power=beat*(1.-smoothstep(.02,.75,p.y))*(.86+.14*tanh(3.*p.x));
   vec2 axis=mix(vec2(.04,.02),vec2(.53,.54),apex);
   float a=.095*power*apex;
   q.xz=axis+mat2(cos(a),sin(a),-sin(a),cos(a))*((p.xz-axis)*(1.-vec2(.084,.059)*power));
   q.y+=(.34-p.y)*.063*power;
   q.x-=.028*apex*power;
 }else if(cgMode==1){
   // The airway ends at y=-.288. Nothing at or above its junction moves.
   float v=breath*(.95+.05*smoothstep(-.5,.5,p.x))*(1.-smoothstep(-1.05,-.29,p.y));
   q.xz*=1.+vec2(.073,.089)*v;
   q.y-=.068*v;
 }else if(cgMode==2){
   float d=distance(p,vec3(.36,.24,.35));
   light=.19*envelope*pow(max(0.,cos(8.*d-3.*phi)),9.);
 }else if(cgMode==3){
   #ifdef CG_TRACT
     float contraction=pow(max(0.,cos(6.2831853*cgPath-3.*phi)),6.);
     q-=cgRadial*(.086*contraction-.018)*envelope;
     light=.16*envelope*pow(max(0.,cos(6.2831853*cgPath-3.*phi)),12.);
   #endif
 }else if(cgMode==4 && cgPart>0.){
   // Equal anterior lift for each rib and the rigid, single-piece sternum.
   float lift=.009*breath;
   if(cgPart==2.)q.y+=lift;
   else{
     float a=-asin(lift*(.83+.3*smoothstep(-.2,.5,cgCenter.y))/(.075-cgCenter.z));
     q.yz=cgCenter.yz+mat2(cos(a),sin(a),-sin(a),cos(a))*(p.yz-cgCenter.yz);
     if(cgPart==3.)q=mix(p+vec3(0.,lift,0.),q,smoothstep(.018,.045,abs(p.x)));
   }
 }else if(cgMode==5){
   // Rigid tangent frames at vertebral centers, continuous arc for discs and nerves.
   float h=max(0.,(cgPart==1.?cgCenter.y:p.y)-cgCenter.x);
   float curvature=.051*(.5-.5*cos(phi));
   float a=curvature*h;
   vec2 center=vec2(cgCenter.x+h,0.);
   vec2 arc=vec2(cgCenter.x+h*(1.-a*a/6.),h*a*(.5-a*a/24.));
   q.yz=arc+mat2(cos(a),sin(a),-sin(a),cos(a))*(p.yz-center);
   if(cgPart==2.)light=.48*envelope*pow(max(0.,cos(9.*p.y+3.*phi-7.*abs(p.x))),6.);
 }else if(cgMode==6){
   if(cgPart==2.){
     light=.54*envelope*pow(max(0.,cos(27.*abs(p.x)+5.*phi)),6.);
   }else if(cgPart>0.){
     vec3 d=p-cgCenter;
     float a=.175*tanh(2.3*sin(phi));
     if(cgPart==3.||cgPart==4.)d.xy*=1.+.045*sin(2.*phi)*(1.-smoothstep(.034,.085,length(d.xy)));
     if(cgPart==5.)a*=smoothstep(.04,.145,p.z);
     if(cgPart==6.)a*=smoothstep(.20,.42,p.z);
     q=cgCenter+d;
     q.xz=cgCenter.xz+mat2(cos(a),sin(a),-sin(a),cos(a))*d.xz;
   }
 }else if(cgMode==7){
   float swallow=pow(max(0.,sin(2.*phi-.18*(p.y+1.))),6.)*smoothstep(-.98,-.52,p.y);
   q.yz+=vec2(.064,.018)*swallow;
 }else if(cgMode==8 && cgPart>0.){
   float band=smoothstep(.22,.36,p.y)*(1.-smoothstep(.74,.89,p.y))*(1.-smoothstep(.19,.31,abs(p.x)));
   float wave=band*envelope*pow(max(0.,cos(12.*p.y+2.*phi)),4.);
   q.xz-=vec2(p.x,p.z-.15)*.048*wave;
   light=.105*wave;
 }else if(cgMode==9 && cgPart>0.){
   light=.275*envelope*pow(max(0.,cos(7.*p.y+7.*phi)),5.);
 }
}
cgGlow=light;
transformed+=inverse(mat3(modelMatrix))*(q-p);
`


// Exported bowel tubes have 48 vertices per cross-section, with a duplicate
// first rim for the cap. Reject changed topology instead of guessing a path.
function tractPaths(meshes,names){
 const paths=new Map()
 const v=new T.Vector3()
 let distance=0
 for(const segment of ['Duodenum','Jejunum','Ileum','Large intestine']){
   const m=meshes[names.findIndex(n=>n.startsWith(segment+' |'))]
   if(!m)continue
   const pos=m.geometry.attributes.position,idx=m.geometry.index
   if(pos.count%48||idx?.getX(2)!==97||idx.getX(288)!==96)continue
   const path=new Float32Array(pos.count),radial=new Float32Array(3*pos.count)
   let previous=null
   for(let start=0;start<pos.count;start+=48){
     const center=new T.Vector3()
     for(let j=start;j<start+48;j++)center.add(v.fromBufferAttribute(pos,j))
     center.multiplyScalar(1/48).applyMatrix4(m.matrixWorld)
     if(previous&&start>=96&&start<pos.count-48)distance+=center.distanceTo(previous)
     if(start>=96&&start<pos.count-96){
       for(let j=start;j<start+48;j++)v.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld).sub(center).toArray(radial,j*3)
     }
     previous=center
     path.fill(distance,start,start+48)
   }
   m.geometry.setAttribute('cgRadial',new T.BufferAttribute(radial,3))
   m.geometry.setAttribute('cgPath',new T.BufferAttribute(path,1))
   paths.set(m,true)
 }
 return paths
}

export function animateMeshes(meshes,model,clock){
 const mode=activity(model.key)
 const names=meshes.map(m=>m.userData.nodeName||'')
 const paths=mode===3?tractPaths(meshes,names):new Map()
 const bounds=m=>new T.Box3().setFromObject(m,true)
 const hinges=new Map(),eyes=new Map()
 let base=-.68
 meshes.forEach((mesh,i)=>{
   const name=names[i]
   const rib=name.match(/^(Left|Right) rib (\d+)$/)
   if(mode===4&&rib){
     const pos=mesh.geometry.attributes.position
     const hinge=new T.Vector3(0,0,Infinity),point=new T.Vector3()
     for(let j=0;j<pos.count;j++){
       point.fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld)
       if(point.z<hinge.z)hinge.copy(point)
     }
     if(hinge.z<0)hinges.set(rib[1]+rib[2],hinge)
   }
   if(mode===5&&name.startsWith('L5 | vertebra'))base=bounds(mesh).min.y
   if(mode===6&&/^(Left|Right) sclera /.test(name)){
     mesh.geometry.computeBoundingSphere()
     eyes.set(name.split(' ')[0],mesh.geometry.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld))
   }
 })
 const pick={value:0}
 meshes.forEach((mesh,i)=>{
    const name=names[i],side=name.split(' ')[0]
    let part=0,center=new T.Vector3()
    if(mode===4){
      const rib=name.match(/^(Left|Right) (rib|costal cartilage) (\d+)$/)
      const hinge=rib&&hinges.get(side+rib[3])
      if(hinge){part=rib[2]==='rib'?1:3;center=hinge}
      else if(hinges.size&&name.startsWith('Sternum |'))part=2
    }
    if(mode===5){
      center.x=base
      if(/\| vertebra$/.test(name)){
        part=1;center.y=bounds(mesh).getCenter(new T.Vector3()).y
      }else if(/spinal nerve|dorsal root ganglion|dorsal ramus/i.test(name))part=2
    }
    if(mode===6){
      if(/external ear|external auditory canal|tympanic membrane|malleus|incus|stapes|cochlea/i.test(name))part=2
      else if(eyes.has(side)&&/ (sclera|cornea|episcleral|iris|pupil|optic nerve|ophthalmic|rectus|oblique)/.test(name)){
        center=eyes.get(side)
        part=/pupil/.test(name)?3:/iris/.test(name)?4:/optic nerve|ophthalmic/.test(name)?5:/rectus|oblique/.test(name)?6:1
      }
    }
    if(mode===8&&/^(Uterus |Endometrium |(Left|Right) uterine )/.test(name))part=1
    if(mode===9&&/artery|arterial|vessel|vein|venous|pampiniform/i.test(name))part=1
    const path=paths.has(mesh)
    const mat=mesh.material
    const soft=[0,1,2].includes(mode)||/^(stomach|jejunum|ileum|duodenum|large intestine|uterus|urinary bladder|prostate gland|(?:left|right) (thyroid lobe|ovary|testis))/i.test(name)
    const xray=mesh.userData.xray={value:0}
    const focus=mesh.userData.focus={value:0}
    const solid=mesh.userData.solid={value:1}
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{cgPicking:pick,cgXray:xray,cgId:{value:i+1},cgTime:clock,cgSolid:solid,cgFocus:focus,cgSoft:{value:Number(soft)},cgMode:{value:mode},cgPart:{value:part},cgCenter:{value:center}})
      shader.vertexShader=(path?'#define CG_TRACT\nattribute float cgPath; attribute vec3 cgRadial;\n':'')+'uniform float cgTime, cgPart; uniform int cgMode; uniform vec3 cgCenter; varying float cgGlow;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
      shader.fragmentShader='uniform float cgSoft,cgFocus,cgSolid,cgPicking,cgId,cgXray; varying float cgGlow; uniform int cgMode;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += cgGlow * ((cgMode==2 || cgMode==5 || cgMode==6) ? vec3(.02,.62,1.) : vec3(1.,.13,.045));')
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(cgSolid<1. && fract(dot(floor(gl_FragCoord.xy/2.),vec2(.75487767,.56984029)))>=cgSolid) discard;
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        // Warm diffuse wrap on tissue only. Keep dielectric highlights unchanged.
        float wrap=1.-smoothstep(-.5,.45,dot(normal,normalize(vec3(-.55,.7,.6))));
        float sheen=pow(max(0.,dot(normal,normalize(normalize(vViewPosition)+vec3(-.45,.7,.46)))),35.);
        outgoingLight+=cgSoft*(diffuseColor.rgb*(.034+.105*rim)*wrap*vec3(1.,.52,.31)+sheen*vec3(.077,.058,.048));
        if(cgMode==0)outgoingLight*=vec3(1.,.92,.89);
        outgoingLight+=cgFocus*(.045+.88*rim)*vec3(.025,.54,1.);
        if(cgXray>.5){
          float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),1.55);
          outgoingLight=mix(vec3(.025,.17,.32),vec3(.26,.82,1.),edge);
          outgoingLight+=cgFocus*vec3(.68,.34,.04);
          diffuseColor.a*=.09+.54*edge+.18*cgFocus;
        }
        #include <opaque_fragment>
      `)
      shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`
        #include <dithering_fragment>
        if(cgPicking>.5)gl_FragColor=vec4(mod(cgId,256.),floor(cgId/256.),0.,255.)/255.;
      `)
    }
    mat.customProgramCacheKey=()=>path?'care-tract-3':'care-motion-3'
  })
  return pick
}
