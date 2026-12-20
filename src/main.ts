import {Timer} from 'three'
import './ui/pixel.css'
import './ui/game.css'
import {World,fronts} from './world/world'
import {Scene} from './render/scene'
import {STEP_S} from './tuning'
import {hud,screen,btn,panel,prepareMap} from './ui/parts'
import {updateHud} from './ui/hud'
import {panelCss} from './ui/pixel'
import {controls,steer,keys} from './ui/input'
import * as ui from './ui/screens'
import {step,service,fresh,begin,type Run} from './sim/run'
import {siteOf} from './dispatch/front'
import {summary,endDay,takeCard} from './dispatch/tour'
import {newSeed} from './dispatch/rng'
import {makeSaves,autosave} from './dispatch/save'

document.head.appendChild(document.createElement('style')).textContent=panelCss()
const w=new World(),saves=makeSaves(),timer=new Timer()
let view:Scene,r:Run,last:Run['f'],render:Run['f'],acc=0,update=0,mode='loading'
const save=autosave(saves,()=>r&&mode!=='loading'&&!r.T.over?r:null)
function display(m:string,s=''){
 mode=m;screen.className=m;screen.innerHTML=s
 hud.hidden=!['play','map','pause'].includes(m)
 keys.clear()
}
function title(){display('title-screen',ui.title(saves))}
function play(){update=0;display('play')}
function pause(){
 display('pause',panel(ui.heading('Paused')+btn('Resume','play','mustard')+btn('Flight map','map')+btn('Save and quit','quit')+r.log.slice(0,4).join('<br>')))
}
async function enter(run:Run){
 display('loading',panel('Preparing the flight…'))
 try{
 view??=new Scene(w)
 w.season=run.T.season
 await Promise.all([w.prepareFront(fronts.find(f=>f.key===run.T.front)!),w.prepare(run.f.x,run.f.z)])
 r=run;last={...r.f};render={...r.f}
 await view.init(r.f)

 prepareMap(w)
 view.draw(r.f,r.D.t,r.walk,r.D.heli.teams)
 if(r.phase==='report')display('report',ui.report(r))
 else play()
 save.now()
 }catch(e){console.error(e);display('failed',panel('Unable to load flight. Check WebGL and your connection.'+btn('Title','title')))}
}
function act(a:string){
 if(mode==='loading')return
 if(a==='title'||a==='quit'){save.now();title();return}
 if(a==='new'){void enter(fresh(fronts.find(f=>f.key==='chengi')!,newSeed()));return}
 if(a==='resume'){void enter(saves.loadRun() as Run);return}
 if(a==='how'){display(a,ui.how());return}
 if(a==='about'){display(a,ui.about());return}
 if(a==='past'){
 display(a,panel(ui.heading('Past tours')+(saves.runs().map((s,i)=>btn(s.score+' · '+s.days+' days · Fly again','again'+i)).join('')||'No finished tours yet.')+btn('Export','export')+btn('Import history','import')+btn('Back','title','mustard')));return
 }
 if(a==='import'||a==='export'){
 display(a,panel(ui.heading(a==='export'?'Copy your save':'Add past tours')+'Safari may clear saves after seven days away. Keep a copy.<textarea aria-label="Save code" rows="4"></textarea>'+(a==='import'?btn('Add tours','add','mustard'):'')+btn('Back','past')))
 if(a==='export'){const area=document.querySelector('textarea')!;area.value=saves.exportAll();area.select()}
 return
 }
 if(a==='add'){
 const res=saves.importAll(document.querySelector('textarea')!.value)
 display(a,panel((res.ok?res.added+' tours added':'Invalid save code')+btn('Back','past')));return
 }
 if(a.startsWith('again')){
 const row=saves.runs()[+a.slice(5)]
 if(typeof row.seed==='string'&&/^[a-z0-9-]{1,32}$/i.test(row.seed))void enter(fresh(w.front,row.seed))
 return
 }
 if(!r)return
 if(a==='share'){
 const text=`Pokkhiraj | ${r.T.score} points · ${r.T.stats.held} posts held · https://tanzir71.github.io/pokkhiraj/`
 if(navigator.share)void navigator.share({text}).catch(()=>{})
 else display(a,panel(text+btn('Back','past')))
 return
 }
 if(a==='cards'){display(a,ui.upgrades(r));return}
 if(a.startsWith('card')){
 takeCard(r.T,ui.choices(r)[+a.slice(4)]);r.T.day++
 void enter(begin(w.front,r.T));return
 }
 if(a==='play'||(a==='pause'&&['pause','map'].includes(mode))){play();return}
 if(a==='map'&&['pause','play','map'].includes(mode)){
 if(mode==='map'){play();return}
 display('map',panel(ui.heading('Pick a destination')+w.front.sites.filter(s=>s.kind!=='post'||r.D.plan.posts.includes(s.id)).map(s=>btn(s.en+' · '+(s.kind==='post'?'Post':Math.floor(r.D.fuel[s.id])+' L'),'to:'+s.id,'paper')).join('')+btn('Back','play','mustard')));return
 }
 if(a.startsWith('to:')){r.target=a.slice(3);r.guide=true;play();return}
 if(mode!=='play')return
 if(a==='pause')pause()
 if(a==='height')r.f.high=!r.f.high
 if(a==='guide')r.guide=!r.guide
 if(a==='board'||a==='fuel')service(w,r,a)
}
function frame(){
 timer.update()
 if(mode==='play'&&!document.hidden){
 const {D,T,f}=r
 acc+=Math.min(.1,timer.getDelta())
 while(acc>=STEP_S&&mode==='play'){
 acc-=STEP_S;Object.assign(last,f)
 const input=steer(f,r.guide?siteOf(w.front,D,r.target):undefined)
 const changed=step(w,r,input)
 if(D.over){
 if(T.over){saves.addRun(summary(T,Date.now()));saves.clearRun();display('over',ui.over(r,w.front))}
 else{endDay(T,D);r.phase='report';display('report',ui.report(r));save.now()}
 }else if(changed)save.now()
 }
 w.stream(f.x,f.z,f.yaw)
 Object.assign(render,f)
 for(const k of ['x','y','z','yaw','bank','pitch','view'] as const)render[k]=last[k]+(f[k]-last[k])*acc/STEP_S
 view.draw(render,D.t,r.walk,D.heli.teams,v=>v.signals(D))
 if(D.t>=update){update=D.t+.1;updateHud(w,r)}
 }
 requestAnimationFrame(frame)
}
controls(act)
timer.connect(document)
document.fonts.load('700 20px "Anek Bangla"').then(title)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()})
frame()
