import {newTour} from '../dispatch/tour'
import {startDay,tick,act,lowFuel,leg,spec,calls,kgAboard,slowNow,seatsUsed,siteOf,postOf} from '../dispatch/front'
import {type Tour,type Day,type Event} from '../dispatch/types'
import {FLY,BURN,FUEL,MAP,STEP_S as dt} from '../tuning'
import {World,distance,type Front} from '../world/world'
import {aircraft,fly} from './flight'
import {T} from '../ui/text.en'

export function begin(front:Front,tour:Tour){
 const D=startDay(front,tour)
 return {T:tour,D,f:aircraft(D.heli,tour.heli),guide:false,target:front.sites[0].id,metres:0,busy:0,wait:0,transfer:'',notice:'Board a team. Tap a call to fly there.',until:10,low:false,log:[] as string[],phase:'play',walk:0}
}
export type Run=ReturnType<typeof begin>
export const fresh=(front:Front,seed:string)=>begin(front,newTour({front:front.key,seed,season:'autumn'}))
export const pumps=(w:World,t:Tour,d:Day)=>w.front.sites.filter(s=>d.fuel[s.id]>=1&&leg(w.front,t,d,d.heli,s).litres<=d.heli.fuelL).sort((a,b)=>distance(d.heli,a)-distance(d.heli,b))
export function say(r:Run,msg:string){
 r.until=r.D.t+5;r.notice=msg;r.log.unshift(msg);r.log.length=Math.min(r.log.length,12)
}
function radio(w:World,r:Run,e:Event){
 const fn=T.radio[e.kind as keyof typeof T.radio]
 const s=e.post?siteOf(w.front,r.D,e.post)?.en:''
 if(fn)say(r,fn(e,s)+(e.pts?' +'+e.pts:''))
 if(e.kind==='contact'&&!r.guide&&e.post)r.target=e.post
}
export function service(w:World,r:Run,op:string){
 const {D,T:t,f}=r,h=D.heli
 if(!f.landed||r.busy||r.wait)return
 const fast=t.kit.includes('fast_crew')?.65:1
 if(op==='board'){
 const n=act.board(w.front,t,D)
 if(!n){say(r,'No team ready or too heavy.');return}
 r.busy=FLY.boardS*fast
 }else if(op==='fuel'){
 const n=act.refuel(w.front,t,D,spec(t).tankL)
 if(!n){say(r,'Tank full, lift limit reached or pump dry.');return}
 r.busy=n/FLY.refuelLps
 }else if(op==='unload')r.busy=fast*FLY.unboardS*Math.max(1,h.teams)
 else return
 r.transfer=op;r.wait=r.busy
}
export function step(w:World,r:Run,input:{x:number,y:number,manual:boolean}){
 const {D,T:t,f}=r,h=D.heli,front=w.front,H=spec(t)
 for(const e of tick(front,t,D,dt))radio(w,r,e)
 if(D.over)return true
 if(r.busy>0){
 r.busy=Math.max(0,r.busy-dt)
 r.walk=(r.transfer==='unload'?-1:r.transfer==='board'?1:0)*(1-r.busy/r.wait)
 if(!r.busy){
 r.wait=r.walk=0
 if(r.transfer==='unload'){
 const result=act.unload(front,t,D)
 say(r,(result.ev.length?'Promise kept':'Unloaded')+' +'+result.pts)
 }
 r.transfer=''
 }
 return false
 }
 if(r.wait>0){
 r.wait=Math.max(0,r.wait-dt)
 if(!r.wait){h.fuelL=FUEL.fieldL;say(r,'Fuel arrived. Ready to fly.')}
 return false
 }
 if(input.manual)r.guide=false
 const landed=f.landed
 const load=kgAboard(h)/H.liftKg
 if(fly(w,f,dt,input.x,input.y,load,slowNow(D))){say(r,'Border ahead. Turning back.');r.guide=false}
 h.x=f.x;h.z=f.z
 if(!f.landed){
 h.at='';r.metres+=f.speed*dt
 const rate=H.burnLps*(BURN.empty+(BURN.full-BURN.empty)*load)*(f.speed<FLY.stationMps?BURN.hover:f.low?1:BURN.high)
 if(!act.burn(D,rate*dt)){
 r.wait=FUEL.fieldS;r.guide=false
 Object.assign(f,aircraft(f,f.key));f.y=Math.max(0,w.ground(f.x,f.z))
 say(r,'Out of fuel. A van is on its way.')
 }
 }else if(!landed){
 r.guide=false
 const s=w.near(f.x,f.z,MAP.ringM)
 if(s){
 act.landed(front,t,D,s.id,r.metres);r.metres=0
 if(D.camps[s.id])act.repair(D)
 if((D.camps[s.id]||postOf(D,s.id))&&(seatsUsed(h)||h.drums))service(w,r,'unload')
 r.target=D.camps[s.id]?calls(front,t,D)[0]?.site||D.plan.posts[0]:Object.keys(D.camps).sort((a,b)=>distance(f,siteOf(front,D,a))-distance(f,siteOf(front,D,b)))[0]
 }
 }
 if(!r.low&&lowFuel(t,D)){say(r,T.radio.low_fuel());r.target=pumps(w,t,D)[0]?.id||'base'}
 r.low=lowFuel(t,D)
 return landed!==f.landed
}
