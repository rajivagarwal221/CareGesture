export const timing={press:120,hover:190,drawer:280,camera:520}
export const entrance='cubic-bezier(.22,1,.36,1)'
export const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
export const reduced=()=>systemMotion.matches||document.documentElement.dataset.reduce==='true'
export function installTiming(){
 const style=document.documentElement.style
 for(const [name,ms] of Object.entries(timing))style.setProperty('--'+name,ms+'ms')
 style.setProperty('--enter',entrance)
}
// Invert the cubic's x component to use the same timing curve in Three.js.
export function ease(t:number){
 if(t<=0||t>=1)return t
 let lo=0,hi=1
 for(let i=0;i<14;i++){
   const u=(lo+hi)/2,v=1-u
   if(3*v*v*u*.22+3*v*u*u*.36+u*u*u<t)lo=u
   else hi=u
 }
 return 1-(1-(lo+hi)/2)**3
}
