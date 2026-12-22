import {Calibration} from './Calibration'
import {Notifications,PlaybackIcon,ripple,useDialog,useRequestFeedback} from './Interactions'
import {installTiming,systemMotion} from './timing'
import {ModelDock,reduced} from './ModelDock'
import {transfer} from './reveal'
import {Analysis} from './Analysis'
import {description,duration} from './motion'
import {CircleCheck,Unplug,Loader,Clock,TriangleAlert,Play,Pause,Settings2,UserRound,ChevronLeft,RotateCcw as Replay,Aperture,Camera} from 'lucide-react'
import React,{useState as state,useRef as ref,useEffect as effect} from 'react'
import {createRoot} from 'react-dom/client'
import {Eye,EyeOff,Hand,Rotate3d,MousePointer2,HandHeart,LayoutDashboard,ScanLine,ChartNoAxesCombined,History,Video,VideoOff,Maximize,RotateCcw,Plus,Minus,ChevronRight,ChevronDown,SlidersHorizontal,BellRing,Droplet,Utensils,Armchair,HeartPulse,Inbox,Activity,Clock3,Layers,Box,X,Pencil,Check,ArrowUpRight,Grid2X2,Radio,Focus,Move3d} from 'lucide-react'
import {mount} from './viewer'
import {track} from './camera'
const actions=['Assistance','Water','Food','Comfort','Discomfort'],icons=[BellRing,Droplet,Utensils,Armchair,HeartPulse],gestures=['Open palm','Thumbs up','Pinch','Palm down','Closed fist','Index lift','Thumb tap','Middle lift','Slow curl','Double lift']
installTiming()
function useGlassHighlight(){
 effect(()=>{
   const fine=matchMedia('(hover: hover) and (pointer: fine)')
   let current:HTMLElement|null=null
   function clear(){
     current?.style.removeProperty('--gx')
     current?.style.removeProperty('--gy')
     current=null
   }
   function move(e:PointerEvent){
     if(reduced()||!fine.matches||e.pointerType==='touch'||e.buttons)return clear()
     const target=(e.target as Element).closest<HTMLElement>('nav,.tools,.poses,.motion,.scrub,.library,.selection')
     if(current!==target)clear()
     if(!target)return
     current=target
     const rect=target.getBoundingClientRect()
     const offset=target.matches('nav')?4+Number(target.style.getPropertyValue('--tab'))*(target.clientWidth-8)/4:0
     target.style.setProperty('--gx',(e.clientX-rect.left-offset)+'px')
     target.style.setProperty('--gy',(e.clientY-rect.top-(target.matches('nav')?4:0))+'px')
   }
   document.addEventListener('pointermove',move)
   document.documentElement.addEventListener('pointerleave',clear)
   return()=>{clear();document.removeEventListener('pointermove',move);document.documentElement.removeEventListener('pointerleave',clear)}
 },[])
}
const defaults=()=>({base:[],samples:{},map:Object.fromEntries(gestures.map((g,i)=>[g,actions[i%5]]))})
const clock=t=>new Date(t*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const pct=x=>x==null?'—':Math.round(x*100)+'%'
const hosted=!!(window as any).carePages
const demo=hosted||new URLSearchParams(location.search).get('demo')==='1'
const practice=[]
async function api(path,body,method='POST'){
 if(demo && path.startsWith('events')){
   if(!body)return practice.map(row=>({...row}))
   if(method==='PATCH'){
     const row=practice.find(e=>e.id===Number(path.split('/')[1]))
     if(!row)throw Error('Unknown practice request')
     Object.assign(row,body)
     return true
   }
   const stamp=Date.now()/1000
   if(practice.some(e=>e.kind===body.kind&&stamp-e.stamp<30))return false
   practice.unshift({source:'Manual',...body,id:practice.length+1,stamp,status:'Pending'})
   return true
 }
 const r=await fetch('/'+path,body?{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok)throw Error('Service unavailable')
 return r.json()
}
function Plot({data,other=[],title}){
 const all=[...data,...other],min=Math.min(...all),max=Math.max(...all)
 return <div className="plot"><strong>{title}</strong>{data.length?<svg viewBox="0 0 400 95" preserveAspectRatio="none">{[data,other].map((a,i)=><polyline key={i} fill="none" stroke={i?'var(--trace)':'var(--accent)'} strokeWidth="2" points={a.map((v,k)=>[k*400/(a.length-1),90-85*(v-min)/Math.max(max-min,.002)].join(',')).join(' ')}/>)}</svg>:<p>Waiting for hand movement</p>}</div>
}
function App(){
 useGlassHighlight()
 const [prefs,setPrefs]=state(()=>{
   const saved=JSON.parse(localStorage.getItem('cg.visual')||'{}')
   // Apply the new light palette once. Keep subsequent explicit theme choices.
   return saved?.paletteVersion===1?saved:{...saved,theme:'Light',paletteVersion:1}
 })
 const [source,setSource]=state("All sources"),[day,setDay]=state("")
 const [connection,connectionSet]=state(''),[feedback,feedbackSet]=state(''),[ghost,ghostSet]=state(false)
 const [toolsOpen,toolsSet]=state(false)
 const [statusFilter,setStatusFilter]=state('All'),[drawer,setDrawer]=state(''),[quietView,setQuietView]=state(false)
 effect(()=>{if(quietView){show(false);setPlaying(false);showTimeline(false)}},[quietView])
 const lastPaint=ref(0),recording=ref(null),currentProfile=ref(null)
 const [lens,setLens]=state(false),[camError,showError]=state("")
 const [osReduce,setOSReduce]=state(systemMotion.matches)
 const quiet=!!prefs.reduce||osReduce
 effect(()=>{
   const update=()=>setOSReduce(systemMotion.matches)
   systemMotion.addEventListener('change',update)
   return()=>systemMotion.removeEventListener('change',update)
 },[])
 const [playing,setPlaying]=state(()=>!prefs.reduce&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const seen=ref(false),cancelTransfer=ref(null),[retry,reload]=state(0)
 const [revealing,setRevealing]=state(false),[slow,setSlow]=state(false)

 const [timeline,showTimeline]=state(false)
 const [present,show]=state(false),[canRebuild,allowRebuild]=state(false)
 const [compact,setCompact]=state(false),[flow,setFlow]=state(false),[rate,setRate]=state(1),[amount,setAmount]=state(.9)
 const [bookmarks,bookmark]=state({}),[tour,startTour]=state(false)
 const touchStart=ref(0)
 const [speed,setSpeed]=state(1)
 const [style,styleSet]=state('Solid'),[axis,axisSet]=state('Off'),[plane,planeSet]=state(0)
 const [region,regionSet]=state(''),[useModel,setUseModel]=state(false)
 const [tool,setTool]=state('Rotate'),[notes,setNotes]=state(false),[apart,setApart]=state(false)
 const [review,setReview]=state(null),[saving,setSaving]=state(false)
 const reportBox=ref(null)
 const hasReport=ref(false)
 const chooseMesh=i=>{
   S(i)
   if(hasReport.current){setReview(null);setUseModel(i>=0);regionSet('')}
 }
 const [opacity,setOpacity]=state(100)
 const [models,M]=state([]),[idx,I]=state(0),[selected,S]=state(-1),[loading,L]=state('Loading…'),[panel,P]=state(''),[query,Q]=state(''),[pose,A]=state(0),[page,N]=state(0),[events,E]=state([]),[patient,U]=state(demo?'Practice':localStorage.patient||'Patient 01'),[msg,T]=state(''),[target,B]=state(null),[filter,F]=state('All'),[live,D]=state({}),[profile,H]=state(()=>demo?defaults():JSON.parse(localStorage.getItem('profile:'+patient)||'null')||defaults()),[cam,C]=state('off'),[record,R]=state(''),[progress,G]=state(0),[gesture,J]=state(gestures[0]),[results,V]=state([]),[speech,W]=state(false),[online,O]=state<boolean|null>(null)
 const view=ref(null),el=ref(null),video=ref(null),canvas=ref(null),tracker=ref(null),timer=ref(null),latest=ref({}),active=ref(true),interval=ref(null)
 const busy=!!loading&&!loading.includes('unavailable')
 effect(()=>{
   setSlow(false)
   if(!busy)return
   const timer=setTimeout(()=>setSlow(true),1500)
   return ()=>clearTimeout(timer)
 },[busy,retry,idx])
 const model=models[idx],ready=profile.base.length>=20&&Object.values(profile.samples).some((a:any)=>a.length>=3)
 currentProfile.current=profile
 active.current=(!demo||hosted)&&page!==1&&ready&&!record
 effect(()=>{
 const root=document.documentElement
 const media=matchMedia('(prefers-color-scheme: dark)')
 const update=()=>{root.dataset.theme=prefs.theme==='System'?(media.matches?'Dark':'Light'):(prefs.theme||'Light')}
 update();media.addEventListener('change',update)
 for(const key of ['large','contrast','opaque','reduce'])root.dataset[key]=String(!!prefs[key])
 root.dataset.reduce=String(quiet)
 if(quiet){
   setPlaying(false);show(false);cancelTransfer.current?.();view.current?.skip()
   document.querySelectorAll('.requestWave,.queue .entry,.notificationCount,.requestStatus svg').forEach(n=>n.getAnimations().forEach(a=>a.cancel()))
 }
 localStorage.setItem('cg.visual',JSON.stringify(prefs))
 return()=>media.removeEventListener('change',update)
 },[prefs,quiet])

 function toast(t){T(t);clearTimeout(timer.current);timer.current=setTimeout(()=>T(''),3500)}
 const revision=ref(0),applied=ref(0)
 async function refresh(){
   const n=++revision.current
   try{
     const rows=await api('events?patient='+encodeURIComponent(patient))
     if(n<=applied.current)return
     applied.current=n;E(rows);O(true)
   }catch{if(n>applied.current){applied.current=n;O(false)}}
 }
 effect(()=>{api('catalog').then(M).catch(()=>L('Catalog unavailable'));api('evaluation').then(V).catch(()=>toast('Evaluation unavailable'));refresh();const id=setInterval(refresh,2500);return()=>clearInterval(id)},[])
 effect(()=>{if(!model)return;setFlow(false);setCompact(false);setTool('Rotate');setNotes(false);setApart(false);S(-1);A(0);setOpacity(100);styleSet("Solid");axisSet("Off");planeSet(0)
 try{view.current=mount(el.current,model,chooseMesh,L,{seen,reduce:reduced,running:setRevealing,particles:allowRebuild,pause:()=>{setPlaying(false);show(false)}})}catch{L('3D unavailable')}
 return()=>{view.current?.dispose();view.current=null}},[model,retry])
 effect(()=>{view.current?.tool(tool)},[model,retry,tool])
 effect(()=>{view.current?.labels(notes)},[model,retry,notes])
 effect(()=>{view.current?.whole(!!target&&useModel&&selected<0&&!loading)},[target,useModel,selected,model,loading])
 effect(()=>{view.current?.present(present&&!target&&!panel&&page===0)},[present,model,retry,target,panel,page])
 effect(()=>{if(target)view.current?.seek(-1)
 view.current?.playback(playing&&!panel&&page===0&&!target?speed:0)},[playing,speed,panel,page,target,model,retry,prefs.reduce,loading,present])
 effect(()=>{if(!loading)view.current?.inspect(style,axis,plane)},[style,axis,plane,loading])
 const returnFocus=ref(null)
 useDialog(panel,returnFocus,()=>open(''))
 effect(()=>{view.current?.quality(({Economy:1,Balanced:1.25,High:2,Ultra:2.5})[prefs.quality]??1.6)},[prefs.quality,model,retry])
 effect(()=>{
 if(!present)return
 function leave(e){if(!e.target.closest?.('[title="Stop orbit"],.cinema'))show(false)}
 for(const event of ['pointerdown','keydown','wheel','touchstart'])window.addEventListener(event,leave,true)
 return()=>{for(const event of ['pointerdown','keydown','wheel','touchstart'])window.removeEventListener(event,leave,true)}
 },[present])
 const seenPending=ref(new Set())
 effect(()=>{
   const ids=new Set(events.filter(e=>e.status==='Pending').map(e=>e.id))
   if([...ids].some(id=>!seenPending.current.has(id))){
     show(false);toolsSet(false);setDrawer('requests')
     if(document.fullscreenElement)document.exitFullscreen()
     if(panel&&panel!=='notifications')open('')
   }
   seenPending.current=ids
 },[events])
 effect(()=>{
   function leave(e){if(e.key==='Escape'){toolsSet(false);setDrawer('')}}
   document.addEventListener('keydown',leave)
   return()=>document.removeEventListener('keydown',leave)
 },[])
 function open(p){toolsSet(false);if(p&&!panel)returnFocus.current=document.activeElement;if(document.fullscreenElement)document.exitFullscreen();Q('');P(p)}
 effect(()=>{
   if(!present){startTour(false);return}
   if(!tour||quiet||loading||!models.length)return
   const id=setTimeout(()=>{L('Loading.');I((idx+1)%models.length)},8500)
   return()=>clearTimeout(id)
 },[tour,present,quiet,loading,idx,models])
 effect(()=>{
   if(!loading)view.current?.circulation(flow&&!target,rate,amount)
 },[flow,rate,amount,loading,target])
 effect(()=>{
   function keys(e){
     if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||panel||target||page||loading||e.target.closest?.('input,select,textarea,[contenteditable]'))return
     const v=view.current
     if(!v)return
     if(e.key==='0'){v.view();A(0)}
     if(e.key==='+'||e.key==='=')v.zoom(.8)
     if(e.key==='-')v.zoom(1.25)
     if(e.key==='?'||e.key==='l')open('layers')
     if(e.key==='f'&&selected>=0)v.focus()
   }
   window.addEventListener('keydown',keys)
   return()=>window.removeEventListener('keydown',keys)
 },[page,panel,target,loading,selected])
 function change(i,button){
 if(target){setReview(null);regionSet('');setUseModel(true)}
 if(idx===i&&target){view.current?.all();setUseModel(true);view.current?.whole(true)}
 if(idx!==i){
   cancelTransfer.current?.()
   const source=button.querySelector('img')
   if(source&&!reduced()&&page===0)cancelTransfer.current=transfer(el.current,source)
   L('Loading.')
   I(i)
 }else if(loading.includes('unavailable'))reload(n=>n+1)
 open('')
 }
 function nav(i){if(record)return toast('Finish or cancel recording first');if(target)return toast('Confirm or cancel the reported location first');if(i===1)active.current=false;setDrawer(i===1?'camera':'');N(i);open('');window.scrollTo(0,0)}
 function notify(kind){if(speechRef.current&&window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(kind+' requested'))}
 const speechRef=ref(false);speechRef.current=speech
 async function request(kind){
 try{const ok=await api('events',{patient,kind});refresh();toast(ok?kind+' requested':'Merged with recent '+kind.toLowerCase()+' request')}catch{toast('Request could not be saved')}}
 async function update(id,data){try{await api('events/'+id,data,'PATCH');refresh();if(data.status)toast("Request "+data.status.toLowerCase());return true}catch{toast('Update failed');return false}}
 function cancel(reason?){
   clearInterval(interval.current)
   if(recording.current)feedbackSet(typeof reason==='string'?reason:'Recording canceled. No changes saved.')
   recording.current=null;R('');G(0)
 }
 function off(){
   cancel();tracker.current?.stop();tracker.current=null;C('off');D({});latest.current={};connectionSet('')
 }
 function receive(r){
   if(r.send&&hosted&&active.current)api('events',{patient,kind:r.kind,gesture:r.gesture,source:'Gesture',confidence:r.confidence}).then(()=>refresh())
   else if(r.send)refresh()
   if(r.stale)return
   const now=performance.now(),prev=latest.current
   latest.current=r
   if(r.count!==prev.count||r.connected!==prev.connected||r.gesture!==prev.gesture||now-lastPaint.current>=95){
     D(r);lastPaint.current=now
   }
   recording.current?.(r)
 }
 async function camera(){
   if(cam==='on')return off()
   showError('');C('starting');connectionSet('Waiting for camera permission')
   try{
     tracker.current=await track(video.current,canvas.current,profile,patient,receive,e=>{off();showError(e)},()=>active.current,connectionSet)
     if(profile!==currentProfile.current)tracker.current.reset(currentProfile.current)
     C('on')
   }catch(e){
     off()
     showError(e.name==='NotAllowedError'?'Camera access denied. Allow camera access in browser settings and retry.':e.message?.startsWith('Hand model')?e.message:'Camera unavailable. Check the device and retry.')
   }
 }
 effect(()=>()=>{clearInterval(interval.current);clearTimeout(timer.current);tracker.current?.stop()},[])
 function save(p){
   if(!demo)localStorage.setItem('profile:'+patient,JSON.stringify(p));H(p);tracker.current?.reset(p)
   latest.current={};D({});feedbackSet('')
 }
 function capture(base,repeat=false){
   const start=performance.now(),initial=latest.current
   if(!initial.feature||start-initial.at>400||!initial.connected)return feedbackSet('Wait for a full movement window.')
   const frames=[],noise=[],limit=base?20:1
   let last=initial.at,painted=0
   R(base?'Resting baseline':gesture);G(0);feedbackSet(base?'Keep the hand at rest.':'Perform the selected gesture.')
   const interrupted=()=>cancel('Tracking interrupted. Previous recordings were kept. Repeat when ready.')
   recording.current=r=>{
     if(!r.feature||!r.connected||r.at-last>220)return interrupted()
     last=r.at
     const elapsed=(r.at-start)/1000
     if(r.at-painted>=65){G(Math.min(limit,Math.max(0,elapsed)));painted=r.at}
     if(elapsed<frames.length+1)return
     frames.push(r.feature);noise.push(r.motion)
     if(frames.length!==limit)return
     const old=profile.samples[gesture]||[]
     const rows=repeat?old.slice(0,-1):old
     cancel()
     save(base?{...profile,base:frames,noise:Math.max(...noise),samples:{}}:
       {...profile,samples:{...profile.samples,[gesture]:[...rows,frames[0]]}})
     feedbackSet(base?'20-second baseline saved.':gesture+' example saved.')
   }
   interval.current=setInterval(()=>{if(performance.now()-last>400)interrupted()},100)
 }
 const hand=live.count===21
 const light=live.light==null?'':live.light<50?'Poor lighting · Add light':live.light>225?'Glare · Reduce light':'Lighting adequate'
 const tracking=camError||(cam==='off'?'Camera off':cam==='starting'?connection:!live.connected?connection:
   live.lost?'Tracking lost · Show your hand':!hand?'No hand detected':!live.feature?'Hand tracked · Collecting window':'Hand tracked')
 const trackSummary=[tracking,light,hand?'21 / 21 landmarks':''].filter(Boolean).join(' · ')
 useRequestFeedback(events,online,notify)
 const pendingCount=events.filter(e=>e.status==='Pending').length
 const inbox=ref<HTMLDivElement>(null)
 const pending=events.filter(e=>e.status!=='Resolved').sort((a,b)=>Number(b.status==='Pending')-Number(a.status==='Pending'))
 effect(()=>{if(inbox.current)inbox.current.scrollTop=0},[pending[0]?.id])
 const historyRows=events.filter(e=>(filter==='All'||filter===e.kind)&&(statusFilter==='All'||statusFilter===e.status)&&(source==='All sources'||source===e.source)&&(!day||new Date(e.stamp*1000).toLocaleDateString('sv-SE')===day))
 function resetSurface(){
   setCompact(false);setFlow(false);view.current?.compact(false)
   setApart(false);setNotes(false);styleSet('Solid');axisSet('Off');planeSet(0);setOpacity(100)
   if(apart)view.current?.separate(false);view.current?.opacity(1);view.current?.all();if(!loading)view.current?.view();A(0)
 }
 function report(e){
   if(target||record)return
   nav(0);setDrawer('');show(false);showTimeline(false);setPlaying(false)
   view.current?.skip();view.current?.playback(0);view.current?.seek(-1)
   resetSurface();setTool('Inspect');hasReport.current=true
   B(e.id);setReview(null);regionSet(e.location||'');setUseModel(false)
   requestAnimationFrame(()=>reportBox.current?.focus())
 }
 function leaveReport(){
   setDrawer('requests');hasReport.current=false;B(null);setReview(null);regionSet('');setUseModel(false)
   view.current?.whole(false);view.current?.all();setTool('Rotate')
   requestAnimationFrame(()=>{
     const item=document.querySelector('.queue [data-request="'+target+'"]')
     const dest=item||document.querySelector('.queue')
     dest?.scrollIntoView({block:'nearest'});(dest as HTMLElement)?.focus({preventScroll:true})
   })
 }
 const reported=useModel?(!loading&&model?model.title+(selected>=0?' / '+model.labels[selected]:''):''):region.trim()
 async function confirmReport(){
   if(!review||saving||review.id!==target||review.label!==reported)return
   setSaving(true)
   const ok=await update(review.id,{location:review.label,patient})
   setSaving(false)
   if(ok){leaveReport();toast('Reported location saved')}
 }
 function row(e){return <div className="entry" tabIndex={-1} data-request={e.id} data-status={e.status} key={e.id}><strong>{e.kind}</strong> <small className="requestStatus">{e.status==='Pending'?<Clock size={14}/>:<CircleCheck size={14}/>}{e.status}</small><p>{new Date(e.stamp*1000).toLocaleDateString()} · {clock(e.stamp)} · {e.source} {e.gesture} {e.confidence!=null&&pct(e.confidence)}</p>{e.location&&<p>Reported location · {e.location}</p>}<div className="line">{e.status!=='Resolved'&&<button className="link" onClick={()=>update(e.id,{status:e.status==='Pending'?'Acknowledged':'Resolved'})}>{e.status==='Pending'?'Acknowledge':'Resolve'}</button>}{e.kind==='Discomfort'&&<button className="link" disabled={!!target||!!record} onClick={()=>report(e)}>{e.location?'Correct location':'Specify location'}</button>}</div></div>}
 const matches=(s)=>s.toLowerCase().includes(query.trim().toLowerCase())
 const manual=<section className="manual"><h2>Quick requests</h2>{actions.map((a,i)=>{const Icon=icons[i];return <button key={a} onClick={e=>{ripple(e);request(a)}}><span className={'icon c'+i}><Icon/></span>{a}<ChevronRight size={17}/></button>})}</section>
 return <>{demo&&<div className="demoNotice">Demo · Temporary requests · {hosted?"This tab only":"Automatic sending off"}</div>}<header><div className="brand"><span><HandHeart size={26}/></span>CareGesture <em>Micro</em></div><nav style={{"--tab":page} as React.CSSProperties}>{['Overview','Calibration','Analysis','History'].map((label,i)=>{const Icon=[LayoutDashboard,ScanLine,ChartNoAxesCombined,History][i];return <button key={i} aria-current={i===page?"page":undefined} className={i===page?'active':''} onClick={()=>nav(i)}><Icon size={17}/>{label}</button>})}</nav><div className="line"><small className={'connection '+(online===null?'waiting':online?'connected':'offline')}>{online===null?<Loader size={15}/>:online?<CircleCheck size={15}/>:<Unplug size={15}/>}{online===null?'Connecting':online?(hosted?'On device':'Connected'):'Disconnected'}</small><button className="notifications" aria-haspopup="dialog" title="Notifications" aria-label={'Notifications, '+pendingCount+' pending'} onClick={()=>open('notifications')}><BellRing size={19}/>{pendingCount>0&&<span className="notificationCount">{pendingCount}</span>}</button><button title="Patient settings" aria-label="Patient settings" onClick={()=>open('patient')}><Settings2 size={21}/></button></div></header>
 <main className={quietView&&page===0?'quietOverview':''}>
 <div className="railSwitch">
 <button aria-controls="trackingRail" aria-expanded={drawer==='camera'} onClick={()=>setDrawer(drawer==='camera'?'':'camera')}><Video size={17}/> Camera</button>
 <button aria-controls="requestRail" aria-expanded={drawer==='requests'} onClick={()=>setDrawer(drawer==='requests'?'':'requests')}><Inbox size={17}/> Requests · {pendingCount} pending</button>
 </div>
 <div className="grid" data-drawer={drawer}>
 <aside className="left" id="trackingRail">
 <section className="profile"><div className="avatar">{patient.split(' ').map(s=>s[0]).join('').slice(0,2)}</div><div><h2>{patient}</h2><small>Current patient</small></div><button title="Edit patient" onClick={()=>open('patient')}><Pencil size={16}/></button></section>
 <section className="cameraCard">
 <h2>Camera {cam==='on'&&<small className="connected"><Radio size={16}/>Live</small>}</h2>
 <div className={'feed '+cam}>
 <video ref={video} muted playsInline/><canvas aria-label="Mirrored hand tracking" ref={canvas}/>
 {cam!=='on'&&<>{camError?<TriangleAlert size={28}/>:<VideoOff size={28}/>}<span role={camError?'alert':'status'}>{camError||(cam==='starting'?'Waiting for camera access…':'Camera off')}</span></>}
 {cam==='on'&&<div className="feedInfo"><span>{tracking}{light&&light!=='Lighting adequate'?' · '+light:''}</span></div>}
 </div>
 <button className="primary" disabled={cam==='starting'} onClick={camera}><Video size={18}/>{cam==='on'?'Stop camera':camError?'Retry camera':cam==='starting'?'Connecting…':'Start camera'}</button>
 </section>
 <section className="metrics"><h2>Gesture tracking <Activity color="var(--accent)" size={19}/></h2>
 {Object.entries({'Gesture':live.gesture||'—','Confidence':pct(live.confidence),'Movement':live.kind?gestures.indexOf(live.gesture)<5?'Large':'Micro':'—','Landmarks':live.count==null?'—':live.count+' / 21','Tremor peak':live.hz?live.hz+' Hz':'—'}).map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}
 {cam==='on'&&<small className="scoreNote">Gesture similarity only · No clinical meaning</small>}
 <button className="cal" onClick={()=>nav(1)}><ScanLine size={17}/>{ready?'Calibrated':'Set up calibration'}<ChevronRight size={16}/></button></section></aside>
 <div className="middle" hidden={page!==0}>
 {target&&<section className="reportBox" ref={reportBox} tabIndex={-1} aria-label="Patient-reported discomfort">
 <h2>Patient-reported discomfort <small>Request #{target}</small></h2>
 {review?<><p>Confirm reported location</p><strong>{review.label}</strong>
 <div className="line"><button disabled={saving} className="primary" onClick={confirmReport}>Confirm location</button><button disabled={saving} onClick={()=>setReview(null)}>Correct</button><button disabled={saving} onClick={leaveReport}>Cancel</button></div></>:<>
 <div className="line"><input aria-label="Reported body region" placeholder="Type a body region" value={region} maxLength={240} onChange={e=>{view.current?.all();setUseModel(false);regionSet(e.target.value)}}/>
 <button className="link" onClick={()=>open('models')}>Choose model</button>
 <button className="link" disabled={!!loading} onClick={()=>open('layers')}>Choose structure</button></div>
 <div className="line"><span aria-live="polite">{reported||'Type a region or select a location on the model.'}</span>
 <button className="primary" disabled={!reported} onClick={()=>setReview({id:target,label:reported})}>Review</button><button onClick={leaveReport}>Cancel</button></div>
 </>}</section>}
 <section className={present?"viewer present":"viewer"}><button className="fullWater" onClick={()=>{document.exitFullscreen();request("Water")}}><Droplet size={16}/>Water</button><div className="stage" ref={el}/>{demo&&<b className="demoFull">Demo</b>}<div className="top"><button className="title" onClick={()=>open('models')}>{model?.title||'Anatomy'}<ChevronDown size={18}/></button><small>{model?.category}</small>
 {model&&description(model.key)&&<div className="motion">
 <button title={target?'Paused for selection':playing?'Pause animation':'Play animation'} aria-label={target?'Paused for selection':playing?'Pause animation':'Play animation'} disabled={!!target||apart} onClick={()=>setPlaying(!playing)}><PlaybackIcon playing={playing&&!target}/></button>
 <span>{description(model.key)}<small>{target?'Illustration paused':'Illustration'}</small></span>
 <select aria-label="Animation speed" value={speed} disabled={!!target||apart} onChange={e=>setSpeed(+e.target.value)}>{[.25,.5,1,1.5,2].map(x=><option key={x} value={x}>{x}×</option>)}</select>
 <button title="Playback timeline" aria-expanded={timeline} onClick={()=>showTimeline(!timeline)} disabled={!!target||apart}><SlidersHorizontal size={14}/></button>
 </div>}{timeline&&!target&&!apart&&<div className="scrub"><button title="Rest pose" onClick={()=>{setPlaying(false);view.current.playback(0);view.current.seek(-1)}}>Rest</button><input aria-label="Illustration time in seconds" type="range" min="0" max={duration} defaultValue={view.current?.time()||0} step=".01" onChange={e=>{setPlaying(false);view.current.playback(0);view.current.seek(+e.target.value)}}/><button title="Replay" onClick={()=>{view.current.seek(0);setPlaying(true)}}><Replay size={15}/></button></div>}</div>
 {!loading&&<button className="sheetTrigger" aria-expanded={toolsOpen} aria-controls="viewerTools" onClick={()=>toolsSet(!toolsOpen)}><SlidersHorizontal size={17}/>{toolsOpen?'Close':'Tools'}</button>}
 <div id="viewerTools" data-open={toolsOpen} className="tools"
 onTouchStart={e=>touchStart.current=e.touches[0].clientY}
 onTouchMove={e=>{if(toolsOpen)e.currentTarget.style.translate='0 '+Math.max(0,e.touches[0].clientY-touchStart.current)+'px'}}
 onTouchCancel={e=>e.currentTarget.style.translate=''}
 onTouchEnd={e=>{e.currentTarget.style.translate='';if(e.changedTouches[0].clientY-touchStart.current>55)toolsSet(false)}} onClick={e=>{if((e.target as Element).closest('button'))toolsSet(false)}} role="group" aria-label="Viewer controls" hidden={!!loading}>
 {[[Rotate3d,'Rotate'],[Hand,'Pan'],[MousePointer2,'Inspect']].map(([Icon,name]:any)=><button title={name} key={name} aria-pressed={tool===name} onClick={()=>{setTool(name);if(name==='Inspect'){view.current?.playback(0);setPlaying(false);show(false)}}}><Icon size={18}/></button>)}
 {[[Maximize,'Fullscreen',()=>document.fullscreenElement?document.exitFullscreen():el.current.parentElement.requestFullscreen()],[Plus,'Zoom in',()=>view.current.zoom(.8)],[Minus,'Zoom out',()=>view.current.zoom(1.25)],[RotateCcw,'Reset camera',()=>{view.current.view();A(0)}],[Layers,'Structures',()=>open('layers')],...(!apart&&!target&&!pending.some(e=>e.status==='Pending')?[[Move3d,present?'Stop orbit':'Presentation orbit',()=>show(!present)]]:[])].map(([Icon,label,click]:any)=><button key={label} title={label} onClick={click}><Icon size={18}/></button>)}</div>
 {loading&&<div className="loading" role="status"><span>{model?.title} {loading}{seen.current&&seen.current!==model?.title&&<small style={{display:'block'}}>Showing {seen.current}</small>}</span>
 {busy&&<progress aria-label="Model loading" max={100} value={loading.includes('%')?parseInt(loading.split(' ')[1]):undefined}/>}
 {(!busy||slow)&&<button className="link" onClick={()=>model?reload(n=>n+1):location.reload()}>Retry</button>}</div>}
 {revealing&&<button className="skipReveal" onClick={()=>{cancelTransfer.current?.();view.current?.skip()}}>Skip animation</button>}
 {axis!=='Off'&&<button className="cutNotice" onClick={()=>{axisSet('Off');planeSet(0)}}>Open cut · Reset</button>}
 {selected>=0&&<button className="selection" title="Inspect selected structure" onClick={()=>open('layers')}>{model?.labels[selected]} <SlidersHorizontal size={16}/></button>}
 {present&&!loading&&<div className="cinema">
   {!quiet&&<><button disabled={!canRebuild} title={canRebuild?'Replay particle assembly':'Requires supported graphics above Economy'} onClick={()=>view.current.reconstruct()}>Reconstruct</button>
   <button aria-pressed={tour} onClick={()=>startTour(!tour)}>{tour?'End tour':'Start tour'}</button></>}
   <button onClick={()=>show(false)}>Exit</button>
 </div>}
 <div className="poses" hidden={!!loading}>{model&&description(model.key)&&['Front','Back','Side'].map((s,i)=><button key={s} className={i===pose?'active':''} onClick={()=>{A(i);view.current.view([0,Math.PI,Math.PI/2][i])}}>{s}</button>)}</div>

 </section>
 <ModelDock models={models} index={idx} onChoose={change} visible={page===0} onBrowse={()=>open('models')}/></div>
 
 {page===1&&<Calibration {...{profile,gesture,gestures,actions,record,progress,capture,cancel,save,live,ready,feedback}} setGesture={J} tracking={trackSummary}/>}
 {page===2&&<section className="details analytics"><h2>Motion analysis</h2>
 <div className="handAnalysis">
 {cam==='on'&&<canvas data-lens={lens} data-ghost={ghost} aria-label="Mirrored camera with index fingertip overlay"/>}
 <div><strong>{trackSummary}</strong><p>{cam==='on'?connection:'Start the camera to view live movement.'}</p>
 {hand&&<><label><input type="checkbox" checked={lens} onChange={e=>setLens(e.target.checked)}/> Magnify index tip</label>
 <label><input type="checkbox" disabled={!profile.base.length} checked={ghost} onChange={e=>ghostSet(e.target.checked)}/> Resting index marker</label>
 <small>{profile.base.length?'Dashed ring marks the calibrated position relative to your wrist.':'Record a baseline to enable the resting marker.'}</small></>}
 {cam!=='on'&&<button className="cal" disabled={cam==='starting'} onClick={camera}>{camError?'Retry camera':'Start camera'}</button>}</div></div>
 <Analysis live={live} events={events}/><h3>Model evaluation</h3>{!results.length&&<p>No evaluation results available for Temporal CNN, KNN, Random Forest or GRU.</p>}{results.map(r=><article key={r.model}><h3>{r.model}</h3>{['accuracy','precision','recall','macroF1','missedRequests','falseAlertsPerHour'].map(k=><p key={k}>{k} · {r[k]??'—'}</p>)}Confusion matrix<pre>{r.matrix?.map(row=>row.join('  ')).join('\n')}</pre></article>)}</section>}
 {page===3&&<section className="details history"><h2>Request history</h2><div className="filters"><label>Request type<select value={filter} onChange={e=>F(e.target.value)}>{['All',...actions].map(a=><option key={a}>{a}</option>)}</select></label><label>Status<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>{['All','Pending','Acknowledged','Resolved'].map(v=><option key={v}>{v}</option>)}</select></label><label>Source<select aria-label="Request source" value={source} onChange={e=>setSource(e.target.value)}>{['All sources','Manual','Gesture'].map(v=><option key={v}>{v}</option>)}</select></label><label>Date<input type="date" aria-label="Request date" value={day} onChange={e=>setDay(e.target.value)}/></label><button onClick={()=>{setStatusFilter('All');F('All');setDay('');setSource('All sources')}}>Clear filters</button></div>{historyRows.map(row)}{!historyRows.length&&<p>No matching requests</p>}</section>}
 <aside className="right"><section id="requestRail" tabIndex={-1} className={pending.length?"queue busy":"queue"} aria-live="polite"><h2>Incoming requests {pendingCount>0&&<span className="count" aria-label={pendingCount+" pending"}>{pendingCount}</span>}</h2>{pending.length?<div className="inbox" ref={inbox} tabIndex={0} role="region" aria-label="Open requests">{pending.map(row)}</div>:<div className="empty"><Inbox size={27}/><strong>{online===null?'Checking requests…':online?'No pending requests':'Requests unavailable'}</strong></div>}<button className="link" onClick={()=>nav(3)}>View history <ChevronRight size={16}/></button></section>{manual}</aside>
 </div>
 {page===0&&<div className="bottom"><section><h2>Intentional movement <button className="link" onClick={()=>nav(2)}>Analysis <ArrowUpRight size={15}/></button></h2><Plot title="" data={live.filtered||[]}/></section><section><h2>Gesture timeline</h2>{events.filter(e=>e.source==='Gesture').slice(0,3).map(e=><p key={e.id}>{clock(e.stamp)} · {e.gesture} · {pct(e.confidence)}</p>)}{!events.some(e=>e.source==='Gesture')&&<p>No gestures recorded</p>}</section><section><h2>Request history</h2>{events.slice(0,3).map(e=><p key={e.id}>{clock(e.stamp)} · {e.kind} · {e.status}</p>)}{!events.length&&<p>No requests recorded</p>}</section></div>}
 <footer>Assistive communication research prototype. Not for emergency alerts or clinical diagnosis.</footer></main>
 {panel&&<div className="back" onClick={()=>open('')}><section role="dialog" aria-modal="true" aria-labelledby="dialogTitle" className={panel==='layers'?'dialog layerDrawer':panel==='notifications'?'dialog notificationDrawer':'dialog'} onClick={e=>e.stopPropagation()}><h2><span id="dialogTitle">{panel==='notifications'?'Notifications':panel==='models'?'Anatomy library':panel==='patient'?'Patient settings':'Structures'}</span><button title="Close" onClick={()=>open('')}><X/></button></h2>
 {panel==='notifications'?<Notifications feedback={msg} events={events} count={pendingCount} online={online} update={update}/>:panel==='patient'?<form onSubmit={e=>{e.preventDefault();const name=new FormData(e.currentTarget).get('patient').toString().trim();if(!demo&&name&&name!==patient){off();localStorage.patient=name;location.reload()}else open('')}}><p>Use a local patient identifier. Switching profiles stops the camera.</p><input data-initial readOnly={demo} aria-label="Patient identifier" name="patient" required maxLength={22} defaultValue={patient}/><label><input type="checkbox" checked={speech} onChange={e=>{W(e.target.checked);if(!e.target.checked)window.speechSynthesis?.cancel()}}/> Speak new requests on this device</label><button className="primary">Save</button>
 <h3>Display preferences</h3>
 <label><input type="checkbox" checked={quietView} onChange={e=>setQuietView(e.target.checked)}/> Quiet overview · Hide secondary charts and pause illustrations</label>
 <div className="line">{[['theme','Theme',['Light','System','Dark']],['quality','Graphics',['Auto','Ultra','High','Balanced','Economy']]].map(([key,title,values]:any)=><label key={key}>{title} <select value={prefs[key]||values[0]} onChange={e=>setPrefs({...prefs,[key]:e.target.value})}>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
 {[['contrast','Higher contrast'],['large','Larger text'],['opaque','Reduce transparency'],['reduce','Reduce motion']].map(([key,title])=><label key={key}><input type="checkbox" checked={!!prefs[key]} onChange={e=>setPrefs({...prefs,[key]:e.target.checked})}/> {title}</label>)}
 </form>:<>
 <input data-initial aria-label="Search anatomy" placeholder="Search anatomy" onKeyDown={e=>{
 if(panel==='layers'&&['ArrowDown','Enter'].includes(e.key)){
   e.preventDefault();const first=document.querySelector<HTMLButtonElement>('.mesh')
   if(e.key==='Enter')first?.click();else first?.focus()
 }
 }} value={query} onChange={e=>Q(e.target.value)}/>
 {panel==='models'?<div className="catalog">{!models.some(m=>matches([m.title,m.category,...m.labels].join(" ")))&&<p>No matching models</p>}{models.map((m,i)=>matches([m.title,m.category,...m.labels].join(' '))&&<button key={m.key} onClick={e=>change(i,e.currentTarget)}>{m.thumb?<img src={m.thumb}/>:<Box/>}{m.title}</button>)}</div>:<>
 <div className="line">
 <label>Surface <select aria-label="Surface" value={style} onChange={e=>styleSet(e.target.value)}>{['Solid','Wireframe','X-ray'].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Clip axis <select aria-label="Clip axis" value={axis} onChange={e=>axisSet(e.target.value)}>{['Off','X','Y','Z'].map(t=><option key={t}>{t}</option>)}</select></label></div>
 {style==='X-ray'&&<p>Illustrative X-ray shading only. No medical imaging data is used.</p>}
 {axis!=='Off'&&<><label>Open cut surface<input aria-label="Cut position" type="range" min="-1" max="1" step=".01" value={plane} onChange={e=>planeSet(+e.target.value)}/></label>
 <p>Clipping exposes the mesh interior. It does not show an anatomical cross-section.</p>
 <button className="link" onClick={()=>{axisSet('Off');planeSet(0)}}>Reset cut</button></>}
 <label><input type="checkbox" checked={notes} onChange={e=>{setNotes(e.target.checked);if(e.target.checked)setPlaying(false)}}/> Label visible structures</label>
 {!target&&view.current?.canSeparate()&&<label><input type="checkbox" checked={apart} onChange={e=>{setApart(e.target.checked);view.current.separate(e.target.checked);A(e.target.checked?2:0)}}/> Separate cornea and iris layers</label>}
 <label>Opacity <input type="range" min="15" max="100" value={opacity} onChange={e=>{setOpacity(+e.target.value);view.current.opacity(+e.target.value/100)}}/></label>
 <div className="line"><button disabled={selected<0} onClick={()=>{open('');view.current.focus()}}><Focus size={16}/>Focus</button><button onClick={()=>view.current.save()}><Camera size={16}/>Save model image</button></div>
 <div className="line">{['Isolate / restore','Hide','Show all'].map((s,i)=><button className="link" key={s} disabled={selected<0&&i!==2} onClick={()=>{view.current[['isolate','hide','all'][i]]();open('')}}>{s}</button>)}</div>
 <button className="link" onClick={resetSurface}>Restore view and layers</button>
 {!target&&model?.title==='Heart'&&<label><input type="checkbox" checked={compact} onChange={e=>{setCompact(e.target.checked);view.current.compact(e.target.checked)}}/> Compact heart · Hide vessel branches</label>}
 {!target&&model?.key==='Male_Reproductive_System'&&<button className="cal" onClick={()=>{open('');view.current.urinary()}}>Bladder &amp; distal ureters</button>}
 {!target&&view.current?.flowCount()>0&&<fieldset className="circulation">
   <legend>Illustrative blood flow</legend>
   <label><input type="checkbox" checked={flow} onChange={e=>{setFlow(e.target.checked);if(e.target.checked&&!quiet)setPlaying(true)}}/> Show particles</label>
   <small>Solid view only. Dots travel along exported arterial paths. Direction and speed are illustrative.</small>
   <label>Flow speed <select value={rate} onChange={e=>setRate(+e.target.value)}>{[1,2,3].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>
   <label>Visibility <input type="range" min=".2" max="1" step=".05" value={amount} onChange={e=>setAmount(+e.target.value)}/></label>
 </fieldset>}
 <div className="line"><button onClick={()=>bookmark({...bookmarks,[model.key]:view.current.mark()})}>{bookmarks[model.key]?'Replace bookmark':'Bookmark view'}</button>
 <button disabled={!bookmarks[model.key]} onClick={()=>{view.current.recall(bookmarks[model.key]);open('')}}>Recall view</button></div>
 <details className="hotkeys"><summary>Viewer shortcuts</summary><p>+ / − Zoom · 0 Reset · F Focus · L Layers · Esc Close</p><p>Double-tap a structure to focus. In Inspect mode, hover to preview.</p></details>
 {!model.labels.some(s=>matches(s))&&<p>No matching structures</p>}
 {model.labels.map((s,i)=>matches(s)&&<button className="mesh" onKeyDown={e=>{
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
 e.preventDefault()
 const items=Array.from(document.querySelectorAll<HTMLButtonElement>('.mesh')),at=items.indexOf(e.currentTarget)
 items[e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus()
 }} key={i} onClick={()=>{setPlaying(false);if(s==="Vessel branches")setCompact(false);view.current.pick(i);open('')}}>{s}{selected===i&&<Check size={15}/>}</button>)}</>}</>}
 </section></div>}
 {msg&&panel!=='notifications'&&<div role="status" className="toast"><Check size={16} hidden={!/acknowledged|resolved|saved|requested/.test(msg)}/>{msg}</div>}</>}
createRoot(document.getElementById('root')).render(<App/>)

