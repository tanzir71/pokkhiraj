import {Timer} from 'three'
import './ui/pixel.css'
import './ui/game.css'
import {World,distance} from './world/world'
import {Scene} from './render/scene'
import {aircraft,fly} from './sim/flight'
import {STEP_S,FLY,MAP} from './tuning'
import {hud,screen,html,btn,panel,instruments,prepareMap,nearestSite} from './ui/parts'
import {panelCss} from './ui/pixel'
import {controls,steer} from './ui/input'
document.head.appendChild(document.createElement('style')).textContent=panelCss()
const w=new World()
async function start(){
 const view=new Scene(w),f=aircraft(w.front.sites[0]),last={...f},render={...f}
 await Promise.all([w.prepareFront(w.front),document.fonts.load('700 14px "Anek Bangla"')])
 await view.init(f)
 prepareMap(w)
 screen.innerHTML='';hud.hidden=false
 let target=w.front.sites[1],guide=false,aboard=0,walk=0,t=0,acc=0,update=0,radio='Pick up a team at Dighinala'
 controls(a=>{
 if(a==='height')f.high=!f.high
 if(a==='guide')guide=!guide
 if(a==='map')screen.innerHTML=screen.innerHTML?'':panel('<span class="t-head">Set destination</span>'+w.front.sites.map(s=>btn(s.en+' · '+s.kind,s.id,'teal')).join('')+btn('Back','map'))
 const s=w.front.sites.find(p=>p.id===a)
 if(s){target=s;guide=true;screen.innerHTML=''}
 })
 const timer=new Timer();timer.connect(document)
 function frame(){
 timer.update();acc+=Math.min(.1,timer.getDelta())
 while(acc>=STEP_S){
 acc-=STEP_S;t+=STEP_S;Object.assign(last,f)
 const input=steer(f,guide?target:undefined)
 if(input.manual)guide=false
 if(fly(w,f,STEP_S,input.x,input.y,aboard/10)){radio='Border ahead. Turning back.';guide=false}
 if(distance(f,target)<4&&f.landed)guide=false
 const site=w.near(f.x,f.z,MAP.ringM)
 if(f.landed&&site&&((!aboard&&site.kind==='camp')||(aboard&&site.kind==='post'))){
 walk+=STEP_S*(aboard?-1/FLY.unboardS:1/FLY.boardS)
 radio=aboard?'Team leaving':'Team boarding'
 if(Math.abs(walk)>=1){
 aboard=aboard?0:5;walk=0;target=nearestSite(w,f,aboard?'post':'camp')
 radio=aboard?'Take the team to a post':'Team delivered. Pick up another at camp.'
 }
 }else walk=0
 }
 w.stream(f.x,f.z,f.yaw)
 Object.assign(render,f)
 for(const k of ['x','y','z','yaw','bank','pitch','view'] as const)render[k]=last[k]+(f[k]-last[k])*acc/STEP_S
 view.draw(render,t,walk,aboard)
 if(t>=update){update=t+.1;instruments(w,f,target,guide,aboard);html('radio',panel(radio))}
 requestAnimationFrame(frame)
 }
 frame()
}
start().catch(e=>{console.error(e);screen.textContent='Could not prepare the valley. Reload with WebGL enabled and a network connection.'})

