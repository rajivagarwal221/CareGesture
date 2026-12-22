import {reduced} from './timing'

// Features are ten samples of five wrist-relative fingertip XYZ triples.
// Convert the calibrated index offset back into the current palm's pixel scale.
export function restingTip(base:number[][]){
 let x=0,y=0,n=0
 for(const row of base||[])for(let i=3;i+1<row.length;i+=15){
   if(Number.isFinite(row[i])&&Number.isFinite(row[i+1])){x+=row[i];y+=row[i+1];n++}
 }
 return n?[x/n,y/n]:null
}

export function handOverlay(video,canvas,connections){
 const ctx=canvas.getContext('2d')
 const meter=document.createElement('canvas')
 meter.width=meter.height=16
 const luminance=meter.getContext('2d',{willReadFrequently:true})
 let trail=[]
 const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2)}
 function resize(c,w,h){
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 }
 return (points,now,rest)=>{
   const w=video.videoWidth,h=video.videoHeight
   resize(canvas,w,h)
   // Composite the detection frame and landmarks before mirroring the canvas once.
   ctx.drawImage(video,0,0,w,h)
   luminance.drawImage(canvas,0,0,16,16)
   const pixels=luminance.getImageData(0,0,16,16).data
   let light=0
   for(let i=0;i<pixels.length;i+=4)light+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
   const analysis=document.querySelector<HTMLCanvasElement>('.handAnalysis canvas')
   const tip=points[8]
   if(!tip)trail=[]
   else{
     const x=tip.x*w,y=tip.y*h,k=Math.max(.65,w/640)
     ctx.save()
     ctx.lineCap='round'
     ctx.lineWidth=2*k;ctx.strokeStyle='#59f4df'
     ctx.beginPath()
     for(const {start,end} of connections){
       const a=points[start],b=points[end]
       ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h)
     }
     ctx.stroke()
     trail=reduced()?[]:[...trail.filter(p=>now-p.t<320),{x,y,t:now}].slice(-16)
     ctx.lineWidth=3*k;ctx.strokeStyle='#ffcd48'
     for(let i=1;i<trail.length;i++){
       const a=trail[i-1],b=trail[i]
       ctx.globalAlpha=.8*(1-(now-a.t)/320)
       ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
     }
     ctx.globalAlpha=1;ctx.lineWidth=1.6*k;ctx.strokeStyle='#043c57'
     points.forEach((p,i)=>{
       circle(ctx,p.x*w,p.y*h,(i===8?6:4)*k)
       ctx.fillStyle=i===8?'#ffda53':'white';ctx.fill();ctx.stroke()
     })
     circle(ctx,x,y,12*k);ctx.strokeStyle='#ffda53';ctx.lineWidth=2.5*k;ctx.stroke()
     ctx.restore()
   }
   if(analysis){
     resize(analysis,w,h)
     const c=analysis.getContext('2d')!
     c.drawImage(canvas,0,0)
     if(tip){
       const x=tip.x*w,y=tip.y*h
       c.save()
       if(rest&&analysis.dataset.ghost==='true'){
         const a=points[0],b=points[9]
         const palm=Math.hypot((a.x-b.x)*w,(a.y-b.y)*h,(a.z-b.z)*w)
         const gx=a.x*w+rest[0]*palm,gy=a.y*h+rest[1]*palm
         circle(c,gx,gy,w*.023);c.fillStyle='#78baff44';c.fill()
         c.lineWidth=3;c.setLineDash([5,4]);c.strokeStyle='#adceff';c.stroke();c.setLineDash([])
       }
       if(analysis.dataset.lens==='true'){
         const r=Math.min(w,h)*.17,cx=x>w/2?r+12:w-r-12,cy=r+12
         circle(c,cx,cy,r)
         c.strokeStyle='white';c.lineWidth=5;c.stroke();c.clip()
         c.fillStyle='#132839';c.fill()
         c.drawImage(canvas,x-r/2,y-r/2,r,r,cx-r,cy-r,r*2,r*2)
       }
       c.restore()
     }
   }
   return Math.round(light/256)
 }
}
