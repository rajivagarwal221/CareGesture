import * as T from 'three'

// Two duplicated cap rims on these exports. Only use complete interior ring pairs.
export function circulation(meshes,clock,picking){
 const tracks=[]
 for(const mesh of meshes){
   const name=mesh.userData.nodeName
   if(!/^(Left|Right) testicular artery \| spermatic cord$|^Arterial branch \d+$/.test(name))continue
   const {index,attributes:{position:p}}=mesh.geometry
   if(!index||p.count%16||index.getX(2)!==33||index.getX(96)!==32)continue
   const centers=[],radii=[]
   for(let i=32;i<p.count-32;i+=16){
     const ring=Array.from({length:16},(_,j)=>new T.Vector3().fromBufferAttribute(p,i+j))
     const c=ring.reduce((sum,v)=>sum.add(v),new T.Vector3()).multiplyScalar(1/16)
     const d=ring.map(v=>v.distanceTo(c))
     if(Math.min(...d)<.72*Math.max(...d)){centers.length=0;break}
     centers.push(c);radii.push(Math.min(...d))
   }
   if(centers.length<8)continue
   const curve=new T.CurvePath<T.Vector3>()
   centers.slice(1).forEach((v,i)=>curve.add(new T.LineCurve3(centers[i],v)))
   const count=Math.min(36,Math.max(5,Math.floor(centers.length/3)))
   const geo=new T.BufferGeometry()
   const pos=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage)
   geo.setAttribute('position',pos)
   const mat=new T.PointsMaterial({size:Math.min(...radii)*1.25,color:0xffd5aa,transparent:true,depthWrite:false})
   const dots=new T.Points(geo,mat)
   dots.visible=false;dots.frustumCulled=false;dots.renderOrder=2
   mesh.add(dots)
   tracks.push({mesh,curve,dots,pos,mat,geo})
 }
 let on=false,speed=1,intensity=.9
 const v=new T.Vector3()
 return {
   count:tracks.length,
   configure(active,rate,amount){on=active;speed=rate;intensity=amount},
   update(visible){
     for(const {mesh,curve,dots,pos,mat} of tracks){
       const active=visible&&on&&!picking.value
       dots.visible=active
       if(!active)continue
       const t=Math.max(0,clock.value),phase=t*7*Math.PI/3
       const offset=t/6*speed+.008*Math.sin(phase)
       mat.opacity=intensity*(.83+.17*Math.cos(phase))
       for(let j=0;j<pos.count;j++){
         curve.getPoint((j/pos.count+offset)%1,v)
         pos.setXYZ(j,v.x,v.y,v.z)
       }
       pos.needsUpdate=true
     }
   },
   has(m){return on&&tracks.some(t=>t.mesh===m)},
   dispose(){for(const t of tracks){t.dots.removeFromParent();t.geo.dispose();t.mat.dispose()}}
 }
}
