// ==UserScript==
// @name         Advanced Crime Helper (ACH)
// @namespace    BFTD.AdvancedCrimeHelper
// @version      1.1.0
// @description  Read-only Crimes 2.0 morale, scamming advice, target timers and pickpocket hints.
// @match        https://www.torn.com/loader.php?sid=crimes*
// @match        https://www.torn.com/page.php?sid=crimes*
// @run-at       document-start
// @grant        unsafeWindow
// @license      MIT
// ==/UserScript==
(function () {
'use strict';
// Independent implementation. Game response fields and reference movement ranges researched
// from tobytorn's MIT Crime Morale and Emforus's Crimes 2.0 Scamming guide.
const cells = new Set(['neutral','low','medium','high','temptation','concern','sensitivity','hesitation','fail']);
const reward = {low:1,medium:2,high:3};
const tiers = {delivery:1,family:1,prize:1,charity:20,'tech support':20,vacation:40,tax:40,'advance-fee':60,job:60,romance:80,investment:80};
const names = ['Strong forward','Soft forward','Backward','Accelerate','Capitalize'];
const riskMap = {'drunk man':'Low','drunk woman':'Low','young man':'Moderate','young woman':'Moderate',student:'Moderate','classy lady':'Moderate',laborer:'Moderate','postal worker':'Moderate','rich kid':'Elevated','sex worker':'Elevated',thug:'Elevated',businessman:'High',businesswoman:'High','gang member':'High','police officer':'High',cyclist:'Variable'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const norm=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
const validNum=x=>typeof x==='number'&&Number.isFinite(x);
function morale(db){return validNum(db?.demMod)&&db.demMod>=0&&db.demMod<=100?100-db.demMod:null;}
function remaining(ts,now=Date.now()/1000){if(!validNum(ts)||ts<=0)return 'Unknown';const s=Math.max(0,Math.floor(ts-now));if(!s)return 'Expired';return s>=86400?`${Math.floor(s/86400)}d ${Math.floor(s%86400/3600)}h`:s>=3600?`${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m`:`${Math.floor(s/60)}m ${s%60}s`;}
// Reference displacement data: tobytorn, Crime Morale v1.4.15 (MIT).
// https://greasyfork.org/en/scripts/515557-crime-morale/code
const backCommon=[[-4,-2],[-6,-3],[-7,-4],[-8,-4],[-9,-4],[-9,-5]];
const softCommon=[[3,7],[5,11],[6,13],[6,14],[7,15],[7,16]];
const displacement={
 1:[[[10,19],[15,29],[18,35],[21,39],[22,42],[23,44]],softCommon,backCommon],
 20:[[[8,15],[12,23],[15,28],[16,31],[18,33],[18,35]],softCommon,backCommon],
 40:[[[7,13],[11,20],[13,24],[14,27],[15,29],[16,30]],[[3,6],[5,9],[6,11],[6,12],[7,13],[7,14]],backCommon],
 60:[[[6,11],[9,17],[11,20],[12,23],[13,24],[14,25]],[[2,4],[3,6],[4,7],[4,8],[4,9],[5,9]],backCommon],
 80:[[[5,9],[8,14],[9,17],[10,19],[11,20],[12,21]],[[2,3],[3,5],[4,6],[4,6],[4,7],[5,7]],[[-3,-2],[-5,-3],[-6,-4],[-6,-4],[-7,-4],[-7,-5]]]
};
function methodKey(method){return norm(method).replace(/[–—−]/g,'-').replace(/\s+scam$/,'').replace(/^advance\s+fee$/,'advance-fee');}
function ranges(method,m){const tier=tiers[methodKey(method)];if(!Object.prototype.hasOwnProperty.call(displacement,tier)||!Number.isInteger(m)||m<0||m>5)return null;return displacement[tier].map(a=>a[m].slice());}
function destination(bar,p){if(bar[p]==='temptation'){for(let q=p+1;q<50;q++)if(bar[q]==='neutral'||reward[bar[q]])return q;}if(bar[p]==='sensitivity'){for(let q=p-1;q>=0;q--)if(bar[q]==='neutral')return q;}return p;}
// Suspicion is inferred, not a hidden server counter. Count contiguous red from
// the left (allowing a protected current pip). Intrinsic red cells can inflate it.
function suspicion(t,bar=t.bar){let prefix=0;while(prefix<50&&(bar[prefix]==='fail'||(prefix===t.pip&&bar[prefix+1]==='fail')))prefix++;
 const count=bar.filter(x=>x==='fail').length;const turns=Number.isInteger(t.turns)&&t.turns>=0?t.turns:null;
 const adjustment=['temptationAttempt','sensitivityAttempt','hesitationAttempt'].map(k=>t[k]===1?1:0);
 const round=turns===null?null:Math.max(0,turns-adjustment[0]-adjustment[1]+adjustment[2]);
 let inferred=0,covered=0;while(covered<prefix&&inferred<8){inferred++;covered+=inferred;}
 // Turn history is ambiguous (especially after another device or accelerations).
 const fresh=t.pip===0&&prefix===0&&(round===0||round===null||(round<=Number(t.multiplierUsed??0)));
 const stage=fresh?-1:Math.max(inferred,round===null?0:clamp(round-2,0,8));
 return {prefix,count,round,stage,fresh,confidence:fresh?'Starting board':round===null?'Board only':'Board + turn estimate'};}
function forecastGrowth(s,steps){let growth=0;for(let i=0;i<steps;i++)growth+=clamp(s.stage+i,0,8);return growth;}
function projectedBar(bar,s,steps,protectedPip){const next=bar.slice();let growth=forecastGrowth(s,steps);for(let i=0;i<50&&growth>0;i++){if(i!==protectedPip&&next[i]!=='fail'){next[i]='fail';growth--;}}return next;}
function landingStats(bar,p,range){const outcomes=[];let red=0,soft=0,good=0,high=0;const n=range[1]-range[0]+1;
 for(let d=range[0];d<=range[1];d++){const landing=clamp(p+d,0,49),kind=bar[landing],end=destination(bar,landing),critical=kind==='fail'||bar[end]==='fail',hazard=['concern','hesitation','sensitivity'].includes(kind)||(kind==='temptation'&&end===landing);if(critical)red++;else{if(hazard)soft++;if(reward[bar[end]])good++;if(bar[end]==='high')high++;}outcomes.push({landing,end,kind,critical,hazard});}
 return {outcomes,red:red/n,soft:soft/n,reward:good/n,high:high/n,landing:[clamp(p+range[0],0,49),clamp(p+range[1],0,49)]};}
function solve(t,mode='safe'){
 const bar=Array.isArray(t?.bar)?t.bar.map(norm):null,p=t?.pip,m=t?.multiplierUsed??0;
 const stop=(label,extra={})=>({label,choices:[],index:-1,...extra});
 if(!bar||bar.length!==50||!bar.every(x=>cells.has(x))||!Number.isInteger(p)||p<0||p>49)return stop('Read target / waiting for board');
 if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return stop('Target expired — refresh manually');
 if(bar[p]==='fail')return stop('Red zone — inspect target');
 if(bar[p]==='hesitation')return stop('Wait for hesitation cooldown');
 if(bar[p]==='concern')return stop('Resolve concern or abandon manually');
 const r=ranges(t.scamMethod,m),rw=reward[bar[p]]||0;
 if(!r)return stop(rw?'Capitalize available; movement model unavailable':'Movement model unavailable for this tier',{index:rw?4:-1});
 const s=suspicion(t,bar),cash=mode==='cash',limit=cash?.1:0,depth=5,cost=cash?.28:.42,penalty=cash?14:30;
 const table=displacement[tiers[methodKey(t.scamMethod)]],memo=new Map(),boards=new Map();
 const utility=k=>reward[k]?(cash?3*reward[k]:reward[k]+1):0;
 const empty={value:0,pathRisk:0,completion:0,index:-1};
 function getBoard(g,p){if(g===0)return bar;const k=g*50+p;if(!boards.has(k))boards.set(k,projectedBar(bar,s,g,p));return boards.get(k);}
 function eligible(a){return a.red<=limit+1e-10&&a.pathRisk<=limit+1e-10&&a.value>0;}
 function choose(list){return list.filter(eligible).sort((a,b)=>b.value-a.value||a.pathRisk-b.pathRisk||a.index-b.index)[0]||empty;}
 function actions(pos,stack,left,g,started){const b=getBoard(g,pos),list=[];const v=utility(b[pos]);
  if(v)list.push({index:4,value:v,red:0,soft:0,reward:1,high:b[pos]==='high'?1:0,pathRisk:0,completion:1,nerve:3});
  if(left<=0||['fail','concern','hesitation'].includes(b[pos]))return list;
  for(let index=0;index<3;index++){if(index===2&&pos===0)continue;const range=table[index][stack],stats=landingStats(b,pos,range);let value=0,pathRisk=0,completion=0;
   for(const o of stats.outcomes){if(o.critical){value-=penalty;pathRisk++;continue;}
    // Concern and hesitation require unknown future events; stop planning at them.
    if(o.kind==='concern'||o.kind==='hesitation'||(o.kind==='temptation'&&o.end===o.landing)){value-=cash?1.5:3;continue;}
    const extra=o.kind==='sensitivity'?1:0;const child=best(o.end,0,left-1,g+1+extra,true);
    value+=child.value-(o.hazard?(cash?1:2):0);pathRisk+=child.pathRisk;completion+=child.completion;
   }
   const n=stats.outcomes.length;const {outcomes,...metrics}=stats;list.push({...metrics,index,range,value:value/n-cost,pathRisk:pathRisk/n,completion:completion/n,nerve:3});
  }
  if(stack<5&&left>=2){const child=best(pos,stack+1,left-1,g+(started?1:0),started);if(child.index>=0&&child.index!==4){const follow=child.index===3?child.follow:child.index;list.push({index:3,value:child.value-cost,red:0,soft:0,reward:0,high:0,pathRisk:child.pathRisk,completion:child.completion,follow,followRed:child.index===3?child.followRed:child.red,boosts:1+(child.index===3?child.boosts:0),nerve:3});}}
  return list;}
 function best(pos,stack,left,g,started){const k=[pos,stack,left,g,started?1:0].join(':');if(!memo.has(k))memo.set(k,choose(actions(pos,stack,left,g,started)));return memo.get(k);}
 const ordered=actions(p,m,depth,0,!s.fresh).sort((a,b)=>b.value-a.value||a.pathRisk-b.pathRisk||a.index-b.index),selected=choose(ordered);
 const next=projectedBar(bar,s,1,p),nextRed=next.filter(x=>x==='fail').length;
 const meta={...s,nextRed,added:nextRed-s.count,horizon:depth,states:memo.size};
 if(selected.index<0)return stop('No sufficiently safe move in model — inspect / abandon',{choices:ordered,suspicion:meta});
 return {label:names[selected.index]+(selected.index===3?` ×${selected.boosts} then reassess (${names[selected.follow]})`:''),index:selected.index,choices:ordered,suspicion:meta,selected};
}
function requestInfo(input,init,base){try{const u=new URL(typeof input==='string'?input:input?.url??String(input),base);if(u.origin!==new URL(base).origin||u.pathname!=='/page.php'||u.searchParams.get('sid')!=='crimesData')return null;const body=init?.body;return {type:u.searchParams.get('typeID')||(typeof body?.get==='function'?body.get('typeID'):typeof body==='string'?new URLSearchParams(body).get('typeID'):null)};}catch{return null;}}
if(typeof module==='object'&&module.exports){module.exports={solve,ranges,morale,remaining,requestInfo,destination,suspicion,forecastGrowth,projectedBar,landingStats,methodKey};return;}
const w=typeof unsafeWindow!=='undefined'?unsafeWindow:window;if(w.__BFTD_ACH_110__||w.__BFTD_ACH_100__)return;w.__BFTD_ACH_110__=true;
const key='BFTD_ACH_settings_v1';let cfg={mode:'safe',theme:'auto',inline:true,collapsed:false,morale:true,scamming:true,burglary:true,pickpocket:true};try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&typeof saved==='object')cfg={...cfg,...saved};}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfg));}catch{}};
let state={morale:null,targets:[],properties:[],farms:[],cash:null,spam:{},updated:0},seq=0,last=0,root=null,settingsOpen=false;
let epoch=0,interaction=Date.now(),waiting=0,needsRefresh=false;const solutionCache=new Map();
const active=()=>document.visibilityState==='visible'&&document.hasFocus()&&new URLSearchParams(location.search).get('sid')==='crimes';
const interacting=()=>active()&&Date.now()-interaction<=15000;
function route(){const h=location.hash.toLowerCase();if(h.includes('scamming')||/typeid=12(?:\D|$)/.test(h)||document.querySelector('.scamming-root'))return '12';if(h.includes('burglary')||/typeid=7(?:\D|$)/.test(h)||document.querySelector('.burglary-root'))return '7';if(h.includes('pickpocket')||/typeid=5(?:\D|$)/.test(h)||document.querySelector('.pickpocketing-root'))return '5';return '';}
function ingest(data,type,n){if(!interacting()||n<last||n!==seq||!data?.DB)return;last=n;waiting=0;needsRefresh=false;const db=data.DB,cr=db.crimesByType??{};const v=morale(db);if(v!==null){state.morale=v;state.updated=Date.now();}
 if((String(type)==='12'||(!type&&route()==='12'))&&route()==='12'){
 state.targets=[];if(Array.isArray(cr.targets))state.targets=cr.targets.filter(x=>x&&typeof x==='object').slice(0,200).map(x=>({subID:x.subID??x.id,email:String(x.email??''),scamMethod:String(x.scamMethod??''),pip:x.pip,bar:Array.isArray(x.bar)&&x.bar.length===50?x.bar.slice():null,multiplierUsed:x.multiplierUsed,expire:x.expire,turns:x.turns,temptationAttempt:x.temptationAttempt,sensitivityAttempt:x.sensitivityAttempt,hesitationAttempt:x.hesitationAttempt}));
 if(Array.isArray(db.additionalInfo?.currentOngoing))state.farms=db.additionalInfo.currentOngoing.filter(x=>x?.type&&validNum(x.timeEnded)).map(x=>({type:String(x.type),expire:x.timeEnded}));
 if(validNum(db.user?.money))state.cash=db.user.money;
 if(Array.isArray(cr.methods)&&db.currentUserStats?.crimesByIDAttempts){const now=Date.now();for(const item of cr.methods){const id=String(item.crimeID),count=db.currentUserStats.crimesByIDAttempts[id];if(!validNum(count))continue;const old=state.spam[id];state.spam[id]={label:String(item.title??item.name??item.crimeName??`Method ${id}`),count,since:old&&count!==old.count?now:old?.since??null};}}
 }
 if((String(type)==='7'||(!type&&route()==='7'))&&route()==='7'&&Array.isArray(cr.properties))state.properties=cr.properties.filter(x=>x&&typeof x==='object').slice(0,200).map(x=>({subID:x.subID,title:String(x.title??''),mobileTitle:String(x.mobileTitle??''),expire:x.expire}));
 schedule();}
const original=w.fetch;if(typeof original==='function'){w.fetch=function(...args){
 const candidate=requestInfo(args[0],args[1],location.origin),info=interacting()?candidate:null,n=info?++seq:0,requestHash=location.hash,requestEpoch=epoch;
 if(candidate&&!info)needsRefresh=true;
 if(info){waiting=n;if(root&&active())cleanup();schedule();}const result=Reflect.apply(original,this,args);
 const stillCurrent=()=>interacting()&&location.hash===requestHash&&epoch===requestEpoch&&n===seq;
 if(info)Promise.resolve(result).then(res=>{if(stillCurrent()&&res.ok){try{res.clone().json().then(data=>{if(stillCurrent())ingest(data,info.type,n);}).catch(()=>{});}catch{}}},()=>{});return result;};}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
function style(){if(document.getElementById('ach-css'))return;const s=el('style');s.id='ach-css';s.textContent=`#ach-panel{--a-bg:#161e2a;--a-card:#202b3a;--a-fg:#e8edf6;--a-muted:#aab9ca;--a-line:#39475b;--a-green:#73d5a3;--a-warn:#f4c46d;color:var(--a-fg);background:var(--a-bg);font:13px/1.4 system-ui,sans-serif;border:1px solid var(--a-line);border-radius:9px;margin:8px 0;padding:9px;box-sizing:border-box;max-width:100%;}#ach-panel[data-theme=light]{--a-bg:#f5f7fa;--a-card:#fff;--a-fg:#172334;--a-muted:#4e6073;--a-line:#c6d0db;--a-green:#176a45;--a-warn:#8a5000}@media(prefers-color-scheme:light){#ach-panel[data-theme=auto]{--a-bg:#f5f7fa;--a-card:#fff;--a-fg:#172334;--a-muted:#4e6073;--a-line:#c6d0db;--a-green:#176a45;--a-warn:#8a5000}}#ach-panel *{box-sizing:border-box}#ach-panel button,#ach-panel select{background:var(--a-card);color:var(--a-fg);border:1px solid var(--a-line);border-radius:5px;padding:5px 8px;font:inherit;cursor:pointer}#ach-panel .ach-head{display:flex;flex-wrap:wrap;gap:7px;align-items:center}#ach-panel .ach-brand{font-weight:800;flex:1;letter-spacing:.3px}#ach-panel .ach-muted{color:var(--a-muted);font-size:11px}#ach-panel .ach-row{background:var(--a-card);border:1px solid var(--a-line);border-radius:6px;padding:7px;margin-top:6px;overflow-wrap:anywhere}#ach-panel .ach-list{max-height:330px;overflow:auto}#ach-panel .ach-good{color:var(--a-green)}#ach-panel .ach-warn{color:var(--a-warn)}#ach-panel .ach-bar{display:flex;gap:1px;height:12px;margin:5px 0}#ach-panel .ach-bar i{flex:1;min-width:0;border-radius:1px;position:relative}#ach-panel .ach-bar i[data-pip]{outline:2px solid #fff;z-index:1;box-shadow:0 0 0 3px #222}#ach-panel label{display:inline-flex;gap:4px;align-items:center;margin:4px 8px 4px 0}.ach-inline{display:block;padding:4px 8px;margin:3px 0;font:600 12px/1.4 system-ui;background:#182536;color:#a8e8c2;border-left:3px solid #65c997;border-radius:3px;overflow-wrap:anywhere}.ach-inline[data-risk=High],.ach-inline[data-risk=Elevated]{color:#ffbcaa;border-color:#e57d60}.ach-inline[data-risk=Variable],.ach-inline[data-risk=Moderate]{color:#ffe1a0;border-color:#d8b353}.ach-recommend{outline:2px solid #53c68c!important;outline-offset:-2px!important}`;(document.head||document.documentElement).append(s);}
function row(parent,title,detail,cls){const r=el('div',undefined,'ach-row');r.append(el('strong',title,cls));if(detail)r.append(el('div',detail,'ach-muted'));parent.append(r);return r;}
const color={neutral:'#64748b',low:'#82b99a',medium:'#2ca66d',high:'#096a39',temptation:'#1c83ca',concern:'#a363d1',sensitivity:'#c58452',hesitation:'#d9ba44',fail:'#d44848'};
function drawBoard(parent,t){if(!Array.isArray(t.bar)||t.bar.length!==50)return;const bar=el('div',undefined,'ach-bar');for(let i=0;i<50;i++){const c=el('i');c.style.background=color[norm(t.bar[i])]||'#aaa';c.title=`${i+1}: ${t.bar[i]}`;if(i===t.pip)c.dataset.pip='';bar.append(c);}parent.append(bar);}
function setting(parent,label,k,options){const l=el('label',label+' ');let control;if(options){control=el('select');for(const x of options){const o=el('option',x[1]);o.value=x[0];control.append(o);}control.value=cfg[k];control.onchange=()=>{cfg[k]=control.value;save();render();};}else{control=el('input');control.type='checkbox';control.checked=!!cfg[k];control.onchange=()=>{cfg[k]=control.checked;save();render();};}l.append(control);parent.append(l);}
function cleanup(){document.querySelectorAll('.ach-inline').forEach(e=>e.remove());document.querySelectorAll('.ach-recommend').forEach(e=>e.classList.remove('ach-recommend'));}
function inline(card,text,risk,index){const b=el('span',text,'ach-inline');if(risk)b.dataset.risk=risk;card.append(b);if(Number.isInteger(index)&&index>=0&&index<5){const buttons=card.querySelectorAll('.response-type-button');if(buttons.length===5){const target=buttons[index];if(!target.disabled&&!target.matches('[disabled], [aria-disabled=true], [class*=disabled___]')&&!target.closest('[aria-disabled=true]')&&target.getClientRects().length)target.classList.add('ach-recommend');}}}
const pct=v=>`${Math.round(v*1000)/10}%`;
function choiceText(x){if(x.index===4)return 'Capitalize · current reward';if(x.index===3)return `Accelerate ×${x.boosts} → ${names[x.follow]} · planned movement red ${pct(x.followRed)} · model completion ${pct(x.completion)}`;return `${names[x.index]} · cells ${x.landing[0]+1}–${x.landing[1]+1} · red ${pct(x.red)} · soft hazard ${pct(x.soft)} · reward ${pct(x.reward)} · model completion ${pct(x.completion)}`;}
function summaryText(sol){const x=sol.selected;if(!x)return sol.label;return `${sol.label} · ${x.index===3?'planned movement red '+pct(x.followRed):'current red '+pct(x.red)} · model completion ${pct(x.completion)}`;}
function targetForCard(card,items){const email=norm(card.querySelector('[class*=email___]')?.textContent);if(email){const matches=items.filter(t=>norm(t.email)===email);return matches.length===1?matches[0]:null;}return matchCard(card,items,['email']);}
function cachedAdvice(t){if(waiting||needsRefresh)return {label:'Waiting for updated board',index:-1,choices:[]};if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return {label:'Target expired — refresh manually',index:-1,choices:[]};const k=JSON.stringify([cfg.mode,t.scamMethod,t.pip,t.bar,t.multiplierUsed,t.turns,t.temptationAttempt,t.sensitivityAttempt,t.hesitationAttempt]);if(!solutionCache.has(k)){if(solutionCache.size>=300)solutionCache.delete(solutionCache.keys().next().value);solutionCache.set(k,solve(t,cfg.mode));}return solutionCache.get(k);}

function matchCard(card,items,keys){const txt=norm(card.innerText);const matches=items.filter(t=>keys.some(k=>{const v=norm(t[k]);return v.length>=3&&txt.includes(v);}));return matches.length===1?matches[0]:null;}
function render(){if(!active())return;style();const host=document.querySelector('.crimes-app-header')||document.querySelector('[class*="crimesAppHeader"]')||document.querySelector('#mainContainer .content-wrapper')||document.querySelector('#mainContainer');if(!host||!host.parentElement)return;
 if(!root||!root.isConnected){root=el('section');root.id='ach-panel';root.setAttribute('aria-label','Advanced Crime Helper');host.after(root);}
 root.dataset.theme=cfg.theme;const oldScroll=root.querySelector('.ach-list')?.scrollTop??0;root.replaceChildren();const head=el('div',undefined,'ach-head');head.append(el('span','ACH · Crime Helper','ach-brand'));if(cfg.morale){const m=state.morale;head.append(el('strong',m===null?'Morale: —':`Morale: ${Math.round(m*100)/100}%`,m===null?'ach-muted':m>=90?'ach-good':'ach-warn'));}head.append(button('Settings',()=>{settingsOpen=!settingsOpen;render();}),button(cfg.collapsed?'Expand':'Collapse',()=>{cfg.collapsed=!cfg.collapsed;save();render();}));root.append(head);cleanup();
 if(settingsOpen){const settings=el('div',undefined,'ach-row');setting(settings,'Theme','theme',[['auto','Auto'],['dark','Dark'],['light','Light']]);setting(settings,'Strategy','mode',[['safe','Conservative'],['cash','Cash focused']]);for(const [k,label] of Object.entries({inline:'Inline hints',morale:'Morale',scamming:'Scamming',burglary:'Burglary',pickpocket:'Pickpocketing'}))setting(settings,label,k);settings.append(el('div','Advisory only. No game actions or new network requests.','ach-muted'));root.append(settings);}
 const r=route(), advice=cachedAdvice;if(!cfg.collapsed){const list=el('div',undefined,'ach-list');root.append(list);if(r==='12'&&cfg.scamming){if(state.cash!==null&&state.cash<10000)row(list,'Low cash for email farming','Less than $10,000 on hand.','ach-warn');for(const f of state.farms)row(list,`${f.type}: ${remaining(f.expire)}`);for(const s of Object.values(state.spam))if(s.since)row(list,s.label,`Last observed attempt change: ${Math.floor((Date.now()-s.since)/60000)}m ago (local observation)`);
 if(!state.targets.length)row(list,'Waiting for scamming data','Open or interact with a target normally.');for(const t of state.targets){const sol=advice(t);const c=row(list,`${t.scamMethod||'Target'} · ${sol.label}`,`Expires: ${remaining(t.expire)} · ${t.email||'Target '+String(t.subID??'')}`,sol.index<0?'ach-warn':'ach-good');drawBoard(c,t);if(sol.suspicion)c.append(el('div',`Red cells: ${sol.suspicion.count}/50 · next response estimate: +${sol.suspicion.added} · ${sol.suspicion.confidence} · ${t.multiplierUsed??0}/5 boosts`, 'ach-muted'));if(sol.choices.length){const details=el('details');details.append(el('summary','Compare actions & estimated risks'));for(const x of sol.choices)details.append(el('div',`${x.index===sol.index?'✓ ':''}${choiceText(x)} · path red ${pct(x.pathRisk)}`, 'ach-muted'));c.append(details);}}}
 else if(r==='7'&&cfg.burglary){if(!state.properties.length)row(list,'Waiting for burglary data','Open the burglary page normally.');for(const p of [...state.properties].sort((a,b)=>(a.expire??Infinity)-(b.expire??Infinity)))row(list,p.title||p.mobileTitle||'Property',`Expires: ${remaining(p.expire)}`);}
 else if(r==='5'&&cfg.pickpocket)row(list,'Pickpocketing difficulty','Relative target-type hints, not measured success odds.');else row(list,'Crime assistance active','Open Scamming, Burglary or Pickpocketing for contextual assistance.');
 list.append(el('div',`v1.1.0 · ${state.updated?'Morale last observed '+new Date(state.updated).toLocaleTimeString():'Waiting for a live crime response'} · Suspicion and risk are model estimates.`, 'ach-muted'));list.scrollTop=oldScroll;}
 if(cfg.inline&&interacting()){const cards=[...document.querySelectorAll('.crime-option')];for(const card of cards){if(!card.getClientRects().length)continue;if(r==='12'&&cfg.scamming){const t=targetForCard(card,state.targets);if(t){const s=advice(t);inline(card,`${summaryText(s)} · ${remaining(t.expire)}`,s.index<0?'Elevated':s.selected?.red>0||s.selected?.pathRisk>0?'Moderate':null,s.index);}}else if(r==='7'&&cfg.burglary){const p=matchCard(card,state.properties,['title','mobileTitle']);if(p)inline(card,`Expires in ${remaining(p.expire)}`);}else if(r==='5'&&cfg.pickpocket){const text=norm(card.innerText);const found=Object.keys(riskMap).sort((a,b)=>b.length-a.length).find(k=>new RegExp('\\b'+k+'\\b').test(text));if(found)inline(card,`Relative difficulty: ${riskMap[found]}`,riskMap[found]);}}}}
let pending=false;function schedule(){if(pending||!active())return;pending=true;setTimeout(()=>{pending=false;if(active())render();},120);}
function start(){schedule();const obs=new MutationObserver(records=>{if(!interacting())return;if(records.some(x=>{const e=x.target.nodeType===1?x.target:x.target.parentElement;return !e?.closest('#ach-panel,.ach-inline')&&[...x.addedNodes,...x.removedNodes].some(n=>n.nodeType===1?!n.matches('#ach-panel,.ach-inline'):true);})){schedule();}});obs.observe(document.body,{childList:true,subtree:true});setInterval(()=>{if(active())schedule();},30000);}
function resetRoute(){epoch++;waiting=0;needsRefresh=false;state.targets=[];state.properties=[];state.farms=[];state.cash=null;state.spam={};last=seq+1;solutionCache.clear();}
function recordInteraction(e){if(e.isTrusted&&active()){const wasIdle=!interacting();interaction=Date.now();if(needsRefresh)resetRoute();if(wasIdle)schedule();}}
for(const type of ['pointerdown','touchstart','keydown','click','wheel'])document.addEventListener(type,recordInteraction,{capture:true,passive:true});
function suspend(){resetRoute();if(root)root.hidden=true;}
function resume(){if(!active())return;if(root)root.hidden=false;cleanup();schedule();}
window.addEventListener('blur',suspend);
window.addEventListener('hashchange',()=>{resetRoute();schedule();});window.addEventListener('focus',resume);document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')suspend();else resume();});if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
