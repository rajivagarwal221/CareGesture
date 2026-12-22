import React,{useState,useRef} from 'react'

const fingers=['Thumb','Index','Middle','Ring','Little']
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const clock=ms=>new Date(ms).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const num=v=>v.toFixed(3)
const plotX=f=>54+420*f
function Grid({high,low,labels}){
 return <>
  {[0,.5,1].map(t=><g key={t}><line x1="54" x2="474" y1={12+t*136} y2={12+t*136} stroke="currentColor" opacity=".18"/>
   <text x="48" y={16+t*136} textAnchor="end">{(high+(low-high)*t).toPrecision(2)}</text></g>)}
  {labels.map((label,i)=><text key={i} x={plotX(i/(labels.length-1))} y="168" textAnchor="middle">{label}</text>)}
 </>
}

export function Analysis({live,events}){
 const [held,hold]=useState(null),[finger,choose]=useState(1),[range,setRange]=useState(1)
 const [offset,scrub]=useState(0),[frequency,hz]=useState(6)
 const sample=held?.sample||live
 const [raw,filtered]=sample.traces?.[finger]||[[],[]]
 const times=sample.times||[]
 const valid=sample.sufficient&&times.length===raw.length&&raw.length>1
 const end=times.at(-1),start=times.findIndex(t=>t>=end-range+.0001)
 const a=raw.slice(start),b=filtered.slice(start),t=times.slice(start)
 const i=clamp(t.length-1-offset,0,t.length-1)
 const stable=useRef(2)
 if(valid)stable.current=Math.max(stable.current,Math.ceil(Math.max(...raw.map(Math.abs),...filtered.map(Math.abs))*2)/2)
 const limit=stable.current
 const y=v=>80-68*v/limit
 const x=k=>plotX((t[k]-t[0])/(end-t[0]))
 const bins=sample.spectra?.[finger]||[]
 const maxPower=Math.max(.000001,...bins)
 const fX=k=>plotX(k/15)
 const selectedTime=valid?performance.timeOrigin+t[i]*1000:null
 const recent=held?.events||events
 const pause=()=>{hold({sample:live,events});scrub(0)}
 const resume=()=>{hold(null);scrub(0)}
 const unavailable=!sample.count?'Show one hand in the camera to begin.':!times.length?'Collecting a one-second movement window.':'Insufficient sampling. At least 25 frames per second are needed.'
 return <div className="signals">
   <div className="line">
    <label>Fingertip<select aria-label="Tracked finger" value={finger} onChange={e=>choose(+e.target.value)}>
      {fingers.map((name,k)=><option value={k} key={k} disabled={!sample.traces?.[k]}>{name}</option>)}
    </select></label>
    <label>Time range<select value={range} onChange={e=>{setRange(+e.target.value);scrub(0)}}>
      <option value="1">1 second</option><option value=".5">0.5 seconds</option>
    </select></label>
    <button className="cal" disabled={!held&&!valid} onClick={held?resume:pause}>{held?'Return to live':'Pause display'}</button>
   </div>
   {held&&<p role="status">Display paused at {clock(performance.timeOrigin+end*1000)}. Tracking runs independently.</p>}
   <h3>Fingertip movement</h3>
   <p className="traceKey"><span>Raw</span><span>Filtered</span></p>
   <small>Vertical distance from the wrist in palm lengths, positive downward. Time in seconds relative to the last sample.</small>
   {!valid?<p>{unavailable}</p>:<>
    <svg className="trace" viewBox="0 0 506 178" role="img" aria-label="Synchronized raw and filtered fingertip movement">
     <Grid high={-limit} low={limit} labels={[0,.25,.5,.75,1].map(f=>((t[0]-end)*(1-f)).toFixed(2))}/>
     {[a,b].map((data,n)=><polyline key={n} points={data.map((v,k)=>x(k)+','+y(v)).join(' ')} stroke={n?'var(--trace)':'var(--accent)'} strokeWidth="2.5" strokeDasharray={n?'none':'6 4'} fill="none"/>)}
     <line x1={x(i)} x2={x(i)} y1="12" y2="148" stroke="currentColor" opacity=".6"/>
     {[a,b].map((data,n)=><circle key={n} cx={x(i)} cy={y(data[i])} r="4" fill={n?'var(--trace)':'var(--accent)'}/>)}
    </svg>
    <input type="range" aria-label="Sample cursor" min="0" max={t.length-1} value={i}
      aria-valuetext={num(t[i]-end)+' seconds, raw '+num(a[i])+', filtered '+num(b[i])+' palm lengths'}
      onChange={e=>{if(!held)pause();scrub(t.length-1-Number(e.target.value))}}/>
    <output>{clock(selectedTime)} · {num(t[i]-end)} s · Raw {num(a[i])} · Filtered {num(b[i])}</output>
    <p>{fingers[finger]} · {sample.sampleRate.toFixed(1)} source frames/s, resampled to 30 Hz. Filtered range {num(Math.min(...b))} to {num(Math.max(...b))} palm lengths.</p>
   </>}
   <h3>Residual frequency spectrum</h3>
   <small>One-second FFT, all three axes of the selected fingertip. Shading marks 4–12 Hz. Power in squared palm lengths.</small>
   {!valid||!bins.length?<p>{unavailable}</p>:<>
    <svg className="trace" viewBox="0 0 506 178" role="img" aria-label="Residual movement power by frequency in Hz">
     <rect x={fX(3.5)} y={12} width={fX(12.5)-fX(3.5)} height={136} fill="var(--trace)" opacity=".13"/>
     <Grid high={maxPower} low={0} labels={['0','3','6','9','12','15 Hz']}/>
     {bins.map((v,k)=><rect key={k} x={fX(k)-5} y={148-136*v/maxPower} width={10} height={136*v/maxPower} fill={k===frequency?'var(--accent)':'var(--trace)'}/>)}
     <line x1={fX(frequency)} x2={fX(frequency)} y1={12} y2={148} stroke="currentColor" strokeDasharray="3 4"/>
    </svg>
    <input type="range" aria-label="Frequency cursor" aria-valuetext={frequency+' Hz, '+bins[frequency].toExponential(3)+' squared palm lengths'} min="0" max="15" value={frequency} onChange={e=>{if(!held)pause();hz(+e.target.value)}}/>
    <output>{frequency} Hz · {bins[frequency].toExponential(3)} · Band power {bins.slice(4,13).reduce((a,b)=>a+b,0).toExponential(3)}</output>
   </>}
   <h3>Request timeline</h3>
   {recent.length?<ol className="eventStrip">{recent.slice(0,8).map(e=><li key={e.id}>
    <time dateTime={new Date(e.stamp*1000).toISOString()}>{clock(e.stamp*1000)}</time> <strong>{e.kind}</strong> · {e.source} · {e.status}
   </li>)}</ol>:<p>No requests recorded for this patient.</p>}
 </div>
}
