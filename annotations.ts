import * as T from 'three'

// Read the frontmost structure IDs after clipping and deformation. Pick an
// occupied pixel near the centroid, even on concave surfaces and hollow rings.
export function annotations(el:HTMLElement,labels:string[],renderIDs){
 const layer=document.createElement('div')
 layer.className='meshNotes'
 layer.setAttribute('aria-hidden','true')
 el.append(layer)
 const target=new T.WebGLRenderTarget(1,1)
 let timer=0,bytes=new Uint8Array()
 function place(selected:number,all:boolean){
   const w=el.clientWidth,h=el.clientHeight
   if(!w||!h)return
   const scale=Math.min(1,640/w,560/h)
   const W=Math.round(w*scale),H=Math.round(h*scale)
   target.setSize(W,H)
   if(bytes.length!==W*H*4)bytes=new Uint8Array(W*H*4)
   renderIDs(target,bytes)
   const ids=new Map()
   for(let k=0;k<bytes.length;k+=4){
     const i=bytes[k]+256*bytes[k+1]-1
     if(!labels[i]||(!all&&i!==selected))continue
     if(!ids.has(i))ids.set(i,{i,x:0,y:0,n:0,best:Infinity})
     const m=ids.get(i)
     m.x+=(k/4)%W;m.y+=Math.floor(k/4/W);m.n++
   }
   const candidates=[...ids.values()].sort((a,b)=>a.i===selected?-1:b.i===selected?1:b.n-a.n).slice(0,8)
   for(let k=0;k<bytes.length;k+=4){
     const m=ids.get(bytes[k]+256*bytes[k+1]-1)
     if(!m)continue
     const x=k/4%W,y=Math.floor(k/4/W)
     const d=(x-m.x/m.n)**2+(y-m.y/m.n)**2
     if(d<m.best){m.best=d;m.ax=(x+.5)*w/W;m.ay=h-(y+.5)*h/H}
   }
   const rect=el.getBoundingClientRect()
   const blocked=[...el.parentElement!.querySelectorAll('.tools,.top,.poses,.selection,.fullWater,.skipReveal,.loc,.cutNotice')].map(e=>e.getBoundingClientRect()).filter(r=>r.width)
   const clear=(x,y,width,height)=>x>=5&&y>=5&&x+width<w-5&&y+height<h-5&&!blocked.some(r=>
     x+rect.left<r.right+6&&x+width+rect.left>r.left-6&&y+rect.top<r.bottom+6&&y+height+rect.top>r.top-6)
   let count=0
   for(const {i,ax,ay} of candidates){
     if(!clear(ax,ay,1,1))continue
     const tag=document.createElement('span')
     tag.textContent=labels[i].split(' | ')[0]
     layer.append(tag)
     const tw=tag.offsetWidth,th=tag.offsetHeight
     let placed=false
     outer:for(const offset of [-36,36,-72,72,0,-110,110]){
       for(const sign of ax<w/2?[-1,1]:[1,-1]){
         const left=sign===1?ax+30:ax-30-tw,top=ay+offset-th/2
         if(!clear(left,top,tw,th))continue
         const dx=30*sign,dy=offset
         if(![.25,.5,.75].every(t=>clear(ax+t*dx,ay+t*dy,1,1)))continue
         Object.assign(tag.style,{left:left+'px',top:top+'px'})
         const line=document.createElement('i')
         Object.assign(line.style,{left:ax+'px',top:ay+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'})
         layer.append(line)
         blocked.push(tag.getBoundingClientRect(),line.getBoundingClientRect())
         placed=true;count++;break outer
       }
     }
     if(!placed)tag.remove()
     if(count>=(w<480?1:3))break
   }
 }
 return {
   update(i,all){
     clearTimeout(timer)
     layer.replaceChildren()
     if(i>=0||all)timer=window.setTimeout(()=>place(i,all),95)
   },
   dispose(){clearTimeout(timer);target.dispose();layer.remove()}
 }
}
