import React from 'react'
export function Calibration({profile,gesture,setGesture,gestures,actions,record,progress,capture,cancel,save,live,ready,tracking,feedback}){
 const resting=record==='Resting baseline'
 const count=profile.samples[gesture]?.length||0
 const elapsed=resting?Math.min(20,progress):0
 const calibrated=profile.base.length>=20
 const available=!!live.feature&&live.connected
 return <section className="details calibration">
   <h2>Patient calibration</h2>
   <p>Automatic requests are paused during setup and validation. Keep one hand and your wrist in view.</p>
   <strong>{tracking}</strong>
   <div className="baseline">
     <div className="restClock" role="progressbar" aria-label="Recorded rest time" aria-valuemin={0} aria-valuemax={20}
       aria-valuenow={resting?Number(elapsed.toFixed(2)):calibrated?20:0}>
       <svg viewBox="0 0 100 100" aria-hidden="true">
         <circle cx="50" cy="50" r="44"/>
         <circle cx="50" cy="50" r="44" pathLength="100" strokeDasharray="100"
           strokeDashoffset={resting?100-elapsed*5:calibrated?0:100}/>
       </svg>
       <strong>{resting?(Math.ceil((20-elapsed)*10)/10).toFixed(1)+' s':calibrated?'Saved':'20 s'}</strong>
     </div>
     <div><h3>Resting baseline</h3><p>Rest for 20 seconds. A completed retake clears gesture samples and keeps your mappings.</p>
     {resting?<button className="link" onClick={cancel}>Cancel recording</button>:
       <button className="cal" disabled={!!record||!available} onClick={()=>capture(true)}>{calibrated?'Repeat baseline':'Record baseline'}</button>}
     </div>
   </div>
   <div role="status" className="captureFeedback">{feedback||(!available?'Keep the hand in frame until a full movement window is available.':'Ready to record')}</div>
   <h3>Personalize gestures</h3>
   <div className="line">
    <label>Gesture <select disabled={!!record} value={gesture} onChange={e=>setGesture(e.target.value)}>{gestures.map(g=><option key={g}>{g}</option>)}</select></label>
    <label>Request <select disabled={!!record} value={profile.map[gesture]} onChange={e=>save({...profile,map:{...profile.map,[gesture]:e.target.value}})}>{actions.map(a=><option key={a}>{a}</option>)}</select></label>
   </div>
   <p><strong>{count} / 5 samples</strong> · {count<3?'Record at least 3 one-second examples.':'Minimum met. Up to 5 examples can be saved.'}</p>
   {record&&!resting?<><progress aria-label="Sample collection" value={progress} max={1}/><button onClick={cancel}>Cancel example</button></>:
   <div className="line">
    <button className="primary" disabled={!!record||!available||!calibrated||count>=5} onClick={()=>capture(false)}>Record example</button>
    <button className="cal" disabled={!!record||!available||!count} onClick={()=>capture(false,true)}>Repeat last</button>
    <button className="link" disabled={!!record||!count} onClick={()=>save({...profile,samples:{...profile.samples,[gesture]:[]}})}>Clear samples</button>
   </div>}
   <h3>Validate recognition</h3>
   <p>{ready?'Try a saved gesture. Check the detected request before leaving calibration.':'Complete the baseline and at least three examples for one gesture.'}</p>
   <strong>{live.count===21&&live.feature?live.gesture:'Waiting for tracking'} {live.kind||''}</strong>
   <p>Match score {live.confidence==null?'—':Math.round(live.confidence*100)+'%'} · Similarity to your saved gestures has no clinical meaning.</p>
 </section>
}
