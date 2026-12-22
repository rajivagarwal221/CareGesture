import React,{useLayoutEffect,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronLeft,ChevronRight} from 'lucide-react'

import {reduced} from './timing'
export {reduced}

function tilt(e:React.PointerEvent<HTMLButtonElement>){
 if(reduced()||e.pointerType!=='mouse'||!matchMedia('(hover:hover) and (pointer:fine)').matches)return
 const b=e.currentTarget,r=b.getBoundingClientRect(),img=b.querySelector('img')
 if(!img)return
 const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5
 img.style.setProperty('--magnet',x*5+'px')
 img.style.setProperty('--yaw',x*10+'deg')
 img.style.setProperty('--pitch',-y*8+'deg')
}
export function ModelDock({models,index,onChoose,onBrowse,visible}){
 const list=useRef<HTMLDivElement>(null)
 const [edges,setEdges]=useState([false,false])
 const [cursor,setCursor]=useState(0)
 function measure(){
   const el=list.current
   if(!el)return
   const [first,last]=[el.children[0],el.children[models.length-1]] as HTMLElement[]
   if(first&&last){
     const rect=el.getBoundingClientRect()
     setEdges([first.getBoundingClientRect().left<rect.left-1,last.getBoundingClientRect().right>rect.right+1])
   }
 }
 function center(i,animate=true){
   const el=list.current!,b=el.children[i] as HTMLElement
   if(!b||!el.clientWidth)return
   el.scrollTo({left:b.offsetLeft+(b.offsetWidth-el.clientWidth)/2,behavior:animate&&!reduced()?'smooth':'instant'})
 }
 useLayoutEffect(()=>{
   const el=list.current!
   const place=(animate=false)=>{
     const b=el.children[index] as HTMLElement
     if(!b||!el.clientWidth)return
     el.style.setProperty('--inset',models.length*(b.offsetWidth+8)-8>el.clientWidth?
       (el.clientWidth-b.offsetWidth)/2+'px':'0px')
     el.style.setProperty('--leading',index===0?'2px':'var(--inset)')
     el.style.setProperty('--marker',b.offsetLeft+b.offsetWidth/2+'px')
     center(index,animate)
     measure()
   }
   setCursor(index)
   place(true)
   let width=el.clientWidth
   const observer=new ResizeObserver(()=>{if(width!==el.clientWidth){width=el.clientWidth;place()}})
   observer.observe(el)
   return ()=>observer.disconnect()
 },[models,index,visible])
 function navigate(e,i){
   const last=models.length-1
   const next={ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(last,i+1),Home:0,End:last}[e.key]
   if(next===undefined)return
   e.preventDefault()
   setCursor(next)
   ;(list.current.children[next] as HTMLElement).focus({preventScroll:true})
   center(next)
 }
 return <section className="library"><h2>Anatomy library <span className="dockControls">
 {[-1,1].map((dir,k)=><button key={dir} disabled={!edges[k]} title={dir<0?'Previous models':'More models'} onClick={()=>{
   const el=list.current!
   el.scrollBy({left:dir*el.clientWidth*.72,behavior:reduced()?'instant':'smooth'})
 }}>{dir<0?<ChevronLeft size={17}/>:<ChevronRight size={17}/>}</button>)}
 <button className="link" onClick={onBrowse}>View all <ArrowUpRight size={15}/></button></span></h2>
 <div ref={list} className="dock" role="toolbar" aria-label="Anatomical models" onScroll={measure}
 data-left={edges[0]} data-right={edges[1]}>
 {models.map((m,i)=><button aria-pressed={index===i} aria-label={m.title} tabIndex={cursor===i?0:-1}
 onPointerMove={tilt} onPointerLeave={e=>e.currentTarget.querySelector('img')?.removeAttribute('style')} title={m.title} key={m.key} onFocus={()=>setCursor(i)} onKeyDown={e=>navigate(e,i)}
 onClick={e=>{onChoose(i,e.currentTarget);if(index===i)center(i)}} className={index===i?'chosen':''}>
 {m.thumb?<img alt="" draggable="false" src={m.thumb}/>:<Box/>}
 <span>{m.title.replace('Digestive tract','Digestive').replace(' reproductive system','')}</span></button>)}
 </div></section>
}
