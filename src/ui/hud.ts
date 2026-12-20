import {html,instruments,btn,panel} from './parts'
import {calls,clock,spec,seatsUsed,siteOf} from '../dispatch/front'
import {type Call} from '../dispatch/types'
import {type World} from '../world/world'
import {T} from './text.en'
import {type Run,pumps} from '../sim/run'
import {C,icon} from './pixel'
export const tone=(c:Call)=>c.late?C.red:c.leftS-c.flyS<35?C.mustard:C.mint
export function row(c:Call,i:number,r:Run){
 const k=tone(c),flag=r.D.promises.some(q=>q.post===c.site),need=c.kind==='reinforce'?c.teams+' team'+(c.teams===1?'':'s'):c.kind==='wounded'?c.people+' hurt':c.kind==='pull_out'?'Evacuate':c.kind.replaceAll('_',' ')
 return `<button class="row g8 call" data-do="to:${c.site}" style="--tone:${k}"><i></i>${icon(flag?'flag':c.kind==='reinforce'?'post':'human',24,k)}<span class="t-title">${c.en}</span><span class="mut">${need}</span>${c.hold!==undefined?`<span style="width:22px;background:var(--raise)"><i style="display:block;height:6px;background:var(--tone);width:${c.hold}%"></i></span>`:""}<span class="spacer"></span><span>${T.time(c.flyS)}</span><span class="t-title time">${T.time(c.leftS)}</span><span class="sr">${i+1}</span></button>`
}
export function updateHud(w:World,r:Run){
 const {T:t,D:d,f}=r,h=d.heli,H=spec(t),list=calls(w.front,t,d),target=siteOf(w.front,d,r.target)||w.front.sites[0]
 const c=list.find(p=>p.site===target.id)
 instruments(w,f,target,r.guide,seatsUsed(h),`${t.score.toLocaleString()} <span class="t-body must">×${t.streak.toFixed(1)} · ${t.marks}/3</span>`,`Day ${t.day} · ${clock(d)} · ${Math.ceil(h.fuelL)} L`,h.fuelL/H.tankL,h.hull,'',c?tone(c):C.mint)
 html('calls',list.length?`<div class="p-ink board"><div class="row sp mut"><span>${icon('radio')} Calls</span><span>Flight　 Left</span></div>${list.slice(0,5).map((q,i)=>row(q,i,r)).join('')}${list.length>5?'+'+(list.length-5)+' more':''}</div>`:'')
 html('radio',r.until>d.t?panel(r.notice):'')
 const camp=d.camps[h.at],post=d.posts.find(p=>p.id===h.at)
 let action=''
 if(r.wait)action=panel((r.transfer||'Fuel van')+' · '+Math.ceil(r.busy||r.wait)+' s')
 else if(f.landed){
 if(camp)action+=btn('Board · '+camp.ready+' ready','board','mustard')
 if(d.fuel[h.at]!==undefined)action+=btn('Refuel · '+Math.floor(d.fuel[h.at])+' L','fuel')
 if(post)action+=panel(post.lost?'Post left':`${post.teams.length} teams · ${Math.ceil(post.hold)}% held`)
 }
 html('action',action)
 html('alerts',r.low?panel('Low fuel · '+(pumps(w,t,d).map(s=>btn(s.en+' '+Math.floor(d.fuel[s.id])+' L','to:'+s.id)).join('')||'Land for assistance')):'')
}
