import React,{useLayoutEffect,useRef,useState} from 'react'
import {CircleCheck,Clock,ChevronDown} from 'lucide-react'
import {timing,entrance,reduced} from './timing'

export function PlaybackIcon({playing}){
 return <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" className="playShape" data-playing={playing}>
   <path d="M3 2 H17 V18 H3 Z"/><path d="M3 2 H17 V18 H3 Z"/>
 </svg>
}

export function ripple(e:React.MouseEvent<HTMLButtonElement>){
 if(reduced())return
 const b=e.currentTarget,r=b.getBoundingClientRect(),size=2*Math.hypot(r.width,r.height)
 const x=e.detail?e.clientX-r.left:r.width/2,y=e.detail?e.clientY-r.top:r.height/2
 const wave=document.createElement('i')
 wave.className='requestWave'
 wave.setAttribute('aria-hidden','true')
 Object.assign(wave.style,{width:size+'px',height:size+'px',left:x-size/2+'px',top:y-size/2+'px'})
 b.append(wave)
 const a=wave.animate([{transform:'scale(.02)',opacity:.16},{transform:'scale(1)',opacity:0}],{duration:timing.drawer,easing:entrance})
 a.onfinish=a.oncancel=()=>wave.remove()
}

export function useDialog(panel,origin,close){
 useLayoutEffect(()=>{
   if(!panel)return
   const dialog=document.querySelector<HTMLElement>('.dialog')!
   const opener=origin.current
   const background=Array.from(document.querySelectorAll<HTMLElement>('#root > header,#root > main'))
   background.forEach(el=>el.inert=true)
   function items(){
     return Array.from(dialog.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,[tabindex="0"]'))
       .filter(n=>!n.closest('[inert]')&&n.getClientRects().length)
   }
   const first=()=>dialog.querySelector<HTMLElement>('[data-initial]')||items()[0]
   first()?.focus({preventScroll:true})
   function contain(e:FocusEvent){
     if(!dialog.contains(e.target as Node))first()?.focus({preventScroll:true})
   }
   function key(e:KeyboardEvent){
     if(e.key==='Escape'){e.preventDefault();close();return}
     if(e.key!=='Tab')return
     const stops=items(),i=stops.indexOf(document.activeElement as HTMLElement)
     if(i<0||(e.shiftKey?i===0:i===stops.length-1)){
       e.preventDefault()
       ;(e.shiftKey?stops.at(-1):stops[0])?.focus()
     }
   }
   document.addEventListener('keydown',key)
   document.addEventListener('focusin',contain)
   return ()=>{
     document.removeEventListener('keydown',key)
     document.removeEventListener('focusin',contain)
     background.forEach(el=>el.inert=false)
     const fallback=document.querySelector<HTMLElement>('nav [aria-current=page]')
     ;(opener?.isConnected&&opener.getClientRects().length&&!opener.disabled?opener:fallback)?.focus({preventScroll:true})
   }
 },[panel])
}

// Only transitions between server snapshots earn feedback. A poll, sort,
// history filter or dialog remount never replays an old request.
export function useRequestFeedback(events,online,notify){
 const previous=useRef<Map<number,string>|null>(null)
 useLayoutEffect(()=>{
   if(!online)return
   const old=previous.current
   previous.current=new Map(events.map(e=>[e.id,e.status]))
   if(!old)return
   let fresh=false
   for(const e of events){
     if(old.get(e.id)===e.status)continue
     const row=document.querySelector<HTMLElement>('.queue [data-request="'+e.id+'"]')
     if(!old.has(e.id)&&e.status==='Pending'){
       fresh=true
       notify(e.kind)
       if(!reduced())row?.animate([{opacity:.35,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:timing.drawer,easing:entrance})
     }
     if(old.get(e.id)==='Pending'&&e.status==='Acknowledged'&&!reduced()){
       document.querySelectorAll('[data-request="'+e.id+'"] .requestStatus svg').forEach(icon=>
         icon.animate([{opacity:.3,transform:'scale(.65)'},{opacity:1,transform:'none'}],{duration:timing.hover,easing:entrance}))
     }
   }
   if(fresh&&!reduced())document.querySelector('.notificationCount')?.animate(
     [{transform:'scale(.8)'},{transform:'scale(1.14)',offset:.52},{transform:'scale(1)'}],
     {duration:timing.drawer,easing:entrance})
 },[events,online])
}

export function Notifications({events,count,online,update,feedback}){
 const [expanded,setExpanded]=useState<number|null>(null)
 return <>
   <p role="status">{online===false?'Disconnected · Last known requests':online===null?'Connecting…':count+' pending · '+events.length+' total'}</p>
   <div role="status" className="noticeFeedback">{feedback}</div>
   {!events.length&&online&&<p>No requests yet.</p>}
   {events.map(e=>{
     const open=expanded===e.id
     return <article className="notice" key={e.id} data-request={e.id} data-status={e.status}>
       <button className="noticeTitle" aria-expanded={open} aria-controls={'note-'+e.id} onClick={()=>setExpanded(open?null:e.id)}>
         <strong>{e.kind}</strong>
         <span className="requestStatus">{e.status==='Pending'?<Clock size={15}/>:<CircleCheck size={15}/>}{e.status}</span>
         <time dateTime={new Date(e.stamp*1000).toISOString()}>{new Date(e.stamp*1000).toLocaleString()}</time>
         <ChevronDown size={16}/>
       </button>
       <div id={'note-'+e.id} className="noticeBody" aria-hidden={!open} ref={n=>{if(n)n.inert=!open}}>
        <div><p>{e.source}{e.gesture?' · '+e.gesture:''}{e.confidence!=null?' · '+Math.round(e.confidence*100)+'% confidence':''}</p>
        {e.location&&<p>Reported location · {e.location}</p>}
        {e.status!=='Resolved'&&<button className="link" onClick={ev=>{
          ev.currentTarget.closest('article')?.querySelector('button')?.focus()
          update(e.id,{status:e.status==='Pending'?'Acknowledged':'Resolved'})
        }}>{e.status==='Pending'?'Acknowledge':'Resolve'}</button>}</div>
       </div>
     </article>
   })}
 </>
}
