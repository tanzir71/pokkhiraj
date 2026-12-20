import {clamp,distance,type Point} from '../world/world'
import type {Flight} from '../sim/flight'
import {$} from './parts'
export const keys=new Set<string>()
let sx=0,sy=0
export function controls(act:(action:string)=>void){
 addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return
 if(e.code==='Space')e.preventDefault()
 if(e.repeat)return
 keys.add(e.code)
 act(({ShiftLeft:'height',ShiftRight:'height',Escape:'pause',KeyM:'map',Space:'space',KeyE:'act',KeyQ:'drop',KeyL:'lamp'} as Record<string,string>)[e.code]||e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>keys.clear())
 document.addEventListener('click',e=>{const action=(e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;if(action)act(action)})
 const el=$('stick')
 const move=(e:PointerEvent)=>{
 if(!el.hasPointerCapture(e.pointerId))return
 const box=el.getBoundingClientRect()
 sx=clamp((e.clientX-box.left-55)/38,-1,1);sy=clamp((e.clientY-box.top-55)/38,-1,1)
 el.firstElementChild!.setAttribute('style',`transform:translate(${sx*32}px,${sy*32}px)`)
 }
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e)}
 el.onpointermove=move
 el.onlostpointercapture=()=>{sx=sy=0;el.firstElementChild!.removeAttribute('style')}
}
export function steer(f:Flight,goal?:Point){
 const has=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
 let x=sx+has('KeyD','ArrowRight')-has('KeyA','ArrowLeft'),y=sy+has('KeyS','ArrowDown')-has('KeyW','ArrowUp')
 const manual=!!(x||y||keys.has('Space'))
 if(keys.has('Space'))x=y=0
 else if(goal&&!manual){
 const d=distance(f,goal),u=goal.x-f.x,v=goal.z-f.z
 if(d>4){
 const k=clamp((d-2)/100)/d
 x=(u-v)*Math.SQRT1_2*k;y=(u+v)*Math.SQRT1_2*k
 }
 }
 return {x,y,manual}
}
export const trigger={held:false,mouse:false,x:0,y:0}
addEventListener('pointerdown',e=>{
 const fire=(e.target as HTMLElement).closest('[data-do="fire"]')
 if(fire||(e.pointerType==='mouse'&&e.button===0&&!(e.target as HTMLElement).closest('button,a,.box'))){
 trigger.held=true;trigger.mouse=!fire;trigger.x=e.clientX;trigger.y=e.clientY
 }
})
addEventListener('pointermove',e=>{if(trigger.mouse){trigger.x=e.clientX;trigger.y=e.clientY}})
for(const ev of ['pointerup','pointercancel','blur'])addEventListener(ev,()=>{trigger.held=trigger.mouse=false})

