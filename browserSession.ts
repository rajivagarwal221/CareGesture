// Browser-only counterpart to recognition.py for a private, ephemeral Pages session.
const tips=[4,8,12,16,20]
const mean=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length
const samples=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
// Same 3rd order Butterworth, 3 Hz at 30 samples/s, odd padding on both ends.
function filter(x:number[]){
  const pass=(a:number[])=>{
    let x1=a[0],x2=x1,x3=x1,y1=x1,y2=x1,y3=x1
    return a.map(v=>{
      const y=.018098933007514435*(v+3*x1+3*x2+x3)+1.760041880343169*y1-1.182893262037831*y2+.278059917634546*y3
      x3=x2;x2=x1;x1=v;y3=y2;y2=y1;y1=y
      return y
    })
  }
  const padded=[...samples(12,i=>2*x[0]-x[12-i]),...x,...samples(12,i=>2*x[29]-x[28-i])]
  return pass(pass(padded).reverse()).reverse().slice(12,-12)
}
const basis=samples(16,k=>samples(30,i=>{
  const w=(1-Math.cos(2*Math.PI*i/29))/2,theta=2*Math.PI*i*k/30
  return [w*Math.cos(theta),w*Math.sin(theta)]
}))
export function browserSession(){
  const frames=[]
  let last=null,since=0,sent=false,enabled=false
  return (time,points,profile,active)=>{
    const neutral={gesture:'Neutral',kind:null,confidence:null}
    if(active!==enabled){last=null;sent=false;enabled=active}
    const gap=time-frames.at(-1)?.time
    if(points.length!==21||gap>.22||gap<=0){frames.length=0;last=null;sent=false;return neutral}
    const scale=Math.max(.001,Math.hypot(...points[9].map((v,i)=>v-points[0][i])))
    frames.push({time,p:tips.flatMap(k=>points[k].map((v,i)=>(v-points[0][i])/scale))})
    while(frames.length>120||time-frames[0].time>1.08)frames.shift()
    const span=time-frames[0].time
    if(span<.95)return neutral
    const times=samples(30,i=>time-1+i/30),sampleRate=(frames.length-1)/span,sufficient=sampleRate>=25-1e-6
    const channels=samples(15,j=>times.map(t=>{
      const i=frames.findIndex(f=>f.time>=t)
      if(i<=0)return frames[0].p[j]
      const a=frames[i-1],b=frames[i]
      return a.p[j]+(b.p[j]-a.p[j])*(t-a.time)/(b.time-a.time)
    }))
    const filtered=channels.map(filter)
    const feature=samples(10,i=>filtered.map(a=>a[i*3])).flat()
    const traces=tips.map((_,i)=>[channels[3*i+1],filtered[3*i+1]])
    const variance=filtered.map(a=>{const m=mean(a);return mean(a.map(v=>(v-m)**2))})
    const motion=Math.sqrt(Math.max(...tips.map((_,i)=>variance[3*i]+variance[3*i+1]+variance[3*i+2])))
    const spectra=tips.map((_,i)=>basis.map(row=>{
      let total=0
      for(let j=3*i;j<3*i+3;j++){
        let re=0,im=0
        for(let n=0;n<30;n++){
          const v=channels[j][n]-filtered[j][n]
          re+=row[n][0]*v;im+=row[n][1]*v
        }
        total+=(re*re+im*im)/900
      }
      return total
    }))
    const spectrum=basis.map((_,i)=>spectra.reduce((s,a)=>s+a[i],0)),band=spectrum.slice(4,13)
    const power=band.reduce((s,v)=>s+v,0)
    const result={...neutral,feature,times,sampleRate,sufficient,traces,raw:traces[1][0],filtered:traces[1][1],motion,
      spectra:sufficient?spectra:[],spectrum:sufficient?spectrum:[],power:sufficient?power:null,
      hz:sufficient&&power>1e-5?4+band.indexOf(Math.max(...band)):null}
    if(!profile.base.length)return result
    const distance=row=>Math.sqrt(mean(feature.map((v,i)=>(v-row[i])**2)))
    const rest=Math.min(...profile.base.map(distance))
    const rank=Object.keys(profile.samples).filter(g=>profile.samples[g].length>=3)
      .map(g=>({g,d:mean(profile.samples[g].map(distance).sort((a,b)=>a-b).slice(0,3))})).sort((a,b)=>a.d-b.d)
    if(!rank.length)return result
    const {g,d}=rank[0],second=Math.min(rest,rank[1]?.d??rest)
    const confidence=1/(1+(d/Math.max(.00001,second))**4)
    if(rest<.012||d>.13||confidence<=.8||(power>.0001&&motion<Math.max(.015,profile.noise*1.25))){
      last=null;sent=false;return {...result,confidence}
    }
    const kind=profile.map[g]
    if(kind!==last){last=kind;since=time;sent=false}
    const send=active&&!sent&&time-since>=1
    sent||=send
    return {...result,confidence,gesture:g,kind,send}
  }
}
