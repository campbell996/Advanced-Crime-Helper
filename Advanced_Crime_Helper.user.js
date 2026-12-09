// ==UserScript==
// @name         Advanced Crime Helper (ACH)
// @namespace    BFTD.AdvancedCrimeHelper
// @version      1.0.0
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
function ranges(method,m){const tier=tiers[norm(method)];if(![1,20].includes(tier)||!Number.isInteger(m)||m<0||m>5)return null;
 const strong=tier===1?[[10,19],[15,29],[18,35],[21,39],[22,42],[23,44]]:[[8,15],[12,23],[15,28],[16,31],[18,33],[18,35]];
 const soft=[[3,7],[5,11],[6,13],[6,14],[7,15],[7,16]],back=[[-4,-2],[-6,-3],[-7,-4],[-8,-4],[-9,-4],[-9,-5]];return [strong[m],soft[m],back[m]];}
function destination(bar,p){if(bar[p]==='temptation'){for(let q=p+1;q<50;q++)if(bar[q]==='neutral'||reward[bar[q]])return q;}if(bar[p]==='sensitivity'){for(let q=p-1;q>=0;q--)if(bar[q]==='neutral')return q;}return p;}
function solve(t,mode='safe'){
 const bar=Array.isArray(t.bar)?t.bar.map(norm):null,p=t.pip,m=t.multiplierUsed??0;
 if(!bar||bar.length!==50||!bar.every(x=>cells.has(x))||!Number.isInteger(p)||p<0||p>49)return {label:'Read target / waiting for board',choices:[],index:-1};
 if(bar[p]==='fail')return {label:'Red zone — inspect target',choices:[],index:-1};
 if(bar[p]==='hesitation')return {label:'Wait for hesitation cooldown',choices:[],index:-1};
 if(bar[p]==='concern')return {label:'Resolve concern or abandon manually',choices:[],index:-1};
 const r=ranges(t.scamMethod,m);const rw=reward[bar[p]]||0;
 if(!r)return {label:rw?'Capitalize available; movement model unavailable':'Movement model unavailable for this tier',choices:[],index:rw?4:-1};
 // Finite-horizon approximate expected utility; red cells known now, future suspicion not predicted.
 const penalty=mode==='cash'?14:30, hazard=mode==='cash'?2:5;
 const values=bar.map(x=>reward[x]?(mode==='cash'?reward[x]*3:reward[x]+1):x==='fail'?-penalty:0);
 function evaluate(pos,range,prev){let total=0,red=0,soft=0,good=0;const n=range[1]-range[0]+1;
 for(let d=range[0];d<=range[1];d++){const landing=clamp(pos+d,0,49),end=destination(bar,landing),kind=bar[landing];if(kind==='fail'||bar[end]==='fail'){red++;total-=penalty;continue;}if(['concern','hesitation','sensitivity'].includes(kind)){soft++;total-=hazard;}if(reward[bar[end]])good++;total+=Math.max(0,prev[end]);}
 return {value:total/n-.55,red:red/n,soft:soft/n,reward:good/n};}
 let prev=values.slice();const base=ranges(t.scamMethod,0);
 for(let h=0;h<3;h++){prev=bar.map((x,i)=>x==='fail'?-penalty:Math.max(values[i],0,...base.filter((_,j)=>j!==2||i>0).map(range=>evaluate(i,range,prev).value)));}
 const choices=r.map((range,index)=>({...evaluate(p,range,prev),index,range})).filter(x=>x.index!==2||p>0);
 if(m<5){const next=ranges(t.scamMethod,m+1).map((range,i)=>({...evaluate(p,range,prev),follow:i,range})).filter(x=>x.follow!==2||p>0).sort((a,b)=>b.value-a.value)[0];choices.push({...next,index:3,value:next.value-.9});}
 if(rw)choices.push({index:4,value:values[p],red:0,soft:0,reward:1});
 const ordered=choices.sort((a,b)=>b.value-a.value);let best=ordered.find(x=>x.red===0&&x.value>0);if(mode==='cash')best=ordered.find(x=>x.red<=.1&&x.value>0);if(!best)return {label:'No sufficiently safe move in model — inspect / abandon',index:-1,choices:ordered};
 return {label:names[best.index]+(best.index===3?` then reassess (${names[best.follow]})`:''),index:best.index,choices:ordered};}
function requestInfo(input,init,base){try{const u=new URL(typeof input==='string'?input:input?.url??String(input),base);if(u.origin!==new URL(base).origin||u.pathname!=='/page.php'||u.searchParams.get('sid')!=='crimesData')return null;const body=init?.body;return {type:u.searchParams.get('typeID')||(typeof body?.get==='function'?body.get('typeID'):typeof body==='string'?new URLSearchParams(body).get('typeID'):null)};}catch{return null;}}
if(typeof module==='object'&&module.exports){module.exports={solve,ranges,morale,remaining,requestInfo,destination};return;}
const w=typeof unsafeWindow!=='undefined'?unsafeWindow:window;if(w.__BFTD_ACH_100__)return;w.__BFTD_ACH_100__=true;
const key='BFTD_ACH_settings_v1';let cfg={mode:'safe',theme:'auto',inline:true,collapsed:false,morale:true,scamming:true,burglary:true,pickpocket:true};try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&typeof saved==='object')cfg={...cfg,...saved};}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfg));}catch{}};
let state={morale:null,targets:[],properties:[],farms:[],cash:null,spam:{},updated:0},seq=0,last=0,root=null,settingsOpen=false;
const active=()=>document.visibilityState==='visible'&&document.hasFocus()&&new URLSearchParams(location.search).get('sid')==='crimes';
function route(){const h=location.hash.toLowerCase();if(h.includes('scamming')||/typeid=12(?:\D|$)/.test(h)||document.querySelector('.scamming-root'))return '12';if(h.includes('burglary')||/typeid=7(?:\D|$)/.test(h)||document.querySelector('.burglary-root'))return '7';if(h.includes('pickpocket')||/typeid=5(?:\D|$)/.test(h)||document.querySelector('.pickpocketing-root'))return '5';return '';}
function ingest(data,type,n){if(!active()||n<last||!data?.DB)return;last=n;const db=data.DB,cr=db.crimesByType??{};const v=morale(db);if(v!==null){state.morale=v;state.updated=Date.now();}
 if((String(type)==='12'||(!type&&route()==='12'))&&route()==='12'){
 if(Array.isArray(cr.targets))state.targets=cr.targets.filter(x=>x&&typeof x==='object').slice(0,200).map(x=>({subID:x.subID,email:String(x.email??''),scamMethod:String(x.scamMethod??''),pip:x.pip,bar:Array.isArray(x.bar)?x.bar.slice(0,50):null,multiplierUsed:x.multiplierUsed,expire:x.expire,turns:x.turns}));
 if(Array.isArray(db.additionalInfo?.currentOngoing))state.farms=db.additionalInfo.currentOngoing.filter(x=>x?.type&&validNum(x.timeEnded)).map(x=>({type:String(x.type),expire:x.timeEnded}));
 if(validNum(db.user?.money))state.cash=db.user.money;
 if(Array.isArray(cr.methods)&&db.currentUserStats?.crimesByIDAttempts){const now=Date.now();for(const item of cr.methods){const id=String(item.crimeID),count=db.currentUserStats.crimesByIDAttempts[id];if(!validNum(count))continue;const old=state.spam[id];state.spam[id]={label:String(item.title??item.name??item.crimeName??`Method ${id}`),count,since:old&&count!==old.count?now:old?.since??null};}}
 }
 if((String(type)==='7'||(!type&&route()==='7'))&&route()==='7'&&Array.isArray(cr.properties))state.properties=cr.properties.filter(x=>x&&typeof x==='object').slice(0,200).map(x=>({subID:x.subID,title:String(x.title??''),mobileTitle:String(x.mobileTitle??''),expire:x.expire}));
 schedule();}
const original=w.fetch;if(typeof original==='function'){w.fetch=function(...args){const info=active()?requestInfo(args[0],args[1],location.origin):null;const n=info?++seq:0;const requestHash=location.hash;const result=Reflect.apply(original,this,args);if(info)Promise.resolve(result).then(res=>{if(active()&&location.hash===requestHash&&res.ok){try{res.clone().json().then(data=>{if(location.hash===requestHash)ingest(data,info.type,n);}).catch(()=>{});}catch{}}},()=>{});return result;};}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
function style(){if(document.getElementById('ach-css'))return;const s=el('style');s.id='ach-css';s.textContent=`#ach-panel{--a-bg:#161e2a;--a-card:#202b3a;--a-fg:#e8edf6;--a-muted:#aab9ca;--a-line:#39475b;--a-green:#73d5a3;--a-warn:#f4c46d;color:var(--a-fg);background:var(--a-bg);font:13px/1.4 system-ui,sans-serif;border:1px solid var(--a-line);border-radius:9px;margin:8px 0;padding:9px;box-sizing:border-box;max-width:100%;}#ach-panel[data-theme=light]{--a-bg:#f5f7fa;--a-card:#fff;--a-fg:#172334;--a-muted:#4e6073;--a-line:#c6d0db;--a-green:#176a45;--a-warn:#8a5000}@media(prefers-color-scheme:light){#ach-panel[data-theme=auto]{--a-bg:#f5f7fa;--a-card:#fff;--a-fg:#172334;--a-muted:#4e6073;--a-line:#c6d0db;--a-green:#176a45;--a-warn:#8a5000}}#ach-panel *{box-sizing:border-box}#ach-panel button,#ach-panel select{background:var(--a-card);color:var(--a-fg);border:1px solid var(--a-line);border-radius:5px;padding:5px 8px;font:inherit;cursor:pointer}#ach-panel .ach-head{display:flex;flex-wrap:wrap;gap:7px;align-items:center}#ach-panel .ach-brand{font-weight:800;flex:1;letter-spacing:.3px}#ach-panel .ach-muted{color:var(--a-muted);font-size:11px}#ach-panel .ach-row{background:var(--a-card);border:1px solid var(--a-line);border-radius:6px;padding:7px;margin-top:6px;overflow-wrap:anywhere}#ach-panel .ach-list{max-height:330px;overflow:auto}#ach-panel .ach-good{color:var(--a-green)}#ach-panel .ach-warn{color:var(--a-warn)}#ach-panel .ach-bar{display:flex;gap:1px;height:12px;margin:5px 0}#ach-panel .ach-bar i{flex:1;min-width:0;border-radius:1px;position:relative}#ach-panel .ach-bar i[data-pip]{outline:2px solid #fff;z-index:1;box-shadow:0 0 0 3px #222}#ach-panel label{display:inline-flex;gap:4px;align-items:center;margin:4px 8px 4px 0}.ach-inline{display:block;padding:4px 8px;margin:3px 0;font:600 12px/1.4 system-ui;background:#182536;color:#a8e8c2;border-left:3px solid #65c997;border-radius:3px;overflow-wrap:anywhere}.ach-inline[data-risk=High],.ach-inline[data-risk=Elevated]{color:#ffbcaa;border-color:#e57d60}.ach-inline[data-risk=Variable],.ach-inline[data-risk=Moderate]{color:#ffe1a0;border-color:#d8b353}.ach-recommend{outline:2px solid #53c68c!important;outline-offset:-2px!important}`;(document.head||document.documentElement).append(s);}
function row(parent,title,detail,cls){const r=el('div',undefined,'ach-row');r.append(el('strong',title,cls));if(detail)r.append(el('div',detail,'ach-muted'));parent.append(r);return r;}
const color={neutral:'#64748b',low:'#82b99a',medium:'#2ca66d',high:'#096a39',temptation:'#1c83ca',concern:'#a363d1',sensitivity:'#c58452',hesitation:'#d9ba44',fail:'#d44848'};
function drawBoard(parent,t){if(!Array.isArray(t.bar)||t.bar.length!==50)return;const bar=el('div',undefined,'ach-bar');for(let i=0;i<50;i++){const c=el('i');c.style.background=color[norm(t.bar[i])]||'#aaa';c.title=`${i+1}: ${t.bar[i]}`;if(i===t.pip)c.dataset.pip='';bar.append(c);}parent.append(bar);}
function setting(parent,label,k,options){const l=el('label',label+' ');let control;if(options){control=el('select');for(const x of options){const o=el('option',x[1]);o.value=x[0];control.append(o);}control.value=cfg[k];control.onchange=()=>{cfg[k]=control.value;save();render();};}else{control=el('input');control.type='checkbox';control.checked=!!cfg[k];control.onchange=()=>{cfg[k]=control.checked;save();render();};}l.append(control);parent.append(l);}
function cleanup(){document.querySelectorAll('.ach-inline').forEach(e=>e.remove());document.querySelectorAll('.ach-recommend').forEach(e=>e.classList.remove('ach-recommend'));}
function inline(card,text,risk,index){const b=el('span',text,'ach-inline');if(risk)b.dataset.risk=risk;card.append(b);if(Number.isInteger(index)&&index>=0&&index<5){const buttons=card.querySelectorAll('.response-type-button');if(buttons.length===5&&!buttons[index].disabled&&buttons[index].getAttribute('aria-disabled')!=='true')buttons[index].classList.add('ach-recommend');}}
function matchCard(card,items,keys){const txt=norm(card.innerText);const matches=items.filter(t=>keys.some(k=>{const v=norm(t[k]);return v.length>=3&&txt.includes(v);}));return matches.length===1?matches[0]:null;}
function render(){if(!active())return;style();const host=document.querySelector('.crimes-app-header')||document.querySelector('[class*="crimesAppHeader"]')||document.querySelector('#mainContainer .content-wrapper')||document.querySelector('#mainContainer');if(!host||!host.parentElement)return;
 if(!root||!root.isConnected){root=el('section');root.id='ach-panel';root.setAttribute('aria-label','Advanced Crime Helper');host.after(root);}
 root.dataset.theme=cfg.theme;const oldScroll=root.querySelector('.ach-list')?.scrollTop??0;root.replaceChildren();const head=el('div',undefined,'ach-head');head.append(el('span','ACH · Crime Helper','ach-brand'));if(cfg.morale){const m=state.morale;head.append(el('strong',m===null?'Morale: —':`Morale: ${Math.round(m*100)/100}%`,m===null?'ach-muted':m>=90?'ach-good':'ach-warn'));}head.append(button('Settings',()=>{settingsOpen=!settingsOpen;render();}),button(cfg.collapsed?'Expand':'Collapse',()=>{cfg.collapsed=!cfg.collapsed;save();render();}));root.append(head);cleanup();
 if(settingsOpen){const settings=el('div',undefined,'ach-row');setting(settings,'Theme','theme',[['auto','Auto'],['dark','Dark'],['light','Light']]);setting(settings,'Strategy','mode',[['safe','Conservative'],['cash','Cash focused']]);for(const [k,label] of Object.entries({inline:'Inline hints',morale:'Morale',scamming:'Scamming',burglary:'Burglary',pickpocket:'Pickpocketing'}))setting(settings,label,k);settings.append(el('div','Advisory only. No game actions or new network requests.','ach-muted'));root.append(settings);}
 const r=route(), solutions=new Map();const advice=t=>{if(!solutions.has(t))solutions.set(t,solve(t,cfg.mode));return solutions.get(t);};if(!cfg.collapsed){const list=el('div',undefined,'ach-list');root.append(list);if(r==='12'&&cfg.scamming){if(state.cash!==null&&state.cash<10000)row(list,'Low cash for email farming','Less than $10,000 on hand.','ach-warn');for(const f of state.farms)row(list,`${f.type}: ${remaining(f.expire)}`);for(const s of Object.values(state.spam))if(s.since)row(list,s.label,`Last observed attempt change: ${Math.floor((Date.now()-s.since)/60000)}m ago (local observation)`);
 if(!state.targets.length)row(list,'Waiting for scamming data','Open or interact with a target normally.');for(const t of state.targets){const sol=advice(t);const c=row(list,`${t.scamMethod||'Target'} · ${sol.label}`,`Expires: ${remaining(t.expire)} · ${t.email||'Target '+String(t.subID??'')}`,sol.index<0?'ach-warn':'ach-good');drawBoard(c,t);if(sol.choices.length)c.append(el('div',sol.choices.map(x=>`${names[x.index]}: ${Math.round(x.red*100)}% current red exposure`).join(' · '),'ach-muted'));}}
 else if(r==='7'&&cfg.burglary){if(!state.properties.length)row(list,'Waiting for burglary data','Open the burglary page normally.');for(const p of [...state.properties].sort((a,b)=>(a.expire??Infinity)-(b.expire??Infinity)))row(list,p.title||p.mobileTitle||'Property',`Expires: ${remaining(p.expire)}`);}
 else if(r==='5'&&cfg.pickpocket)row(list,'Pickpocketing difficulty','Relative target-type hints, not measured success odds.');else row(list,'Crime assistance active','Open Scamming, Burglary or Pickpocketing for contextual assistance.');
 list.append(el('div',`v1.0.0 · ${state.updated?'Morale last observed '+new Date(state.updated).toLocaleTimeString():'Waiting for a live crime response'} · Estimates exclude future suspicion.`, 'ach-muted'));list.scrollTop=oldScroll;}
 if(cfg.inline){const cards=[...document.querySelectorAll('.crime-option')];for(const card of cards){if(!card.getClientRects().length)continue;if(r==='12'&&cfg.scamming){const t=matchCard(card,state.targets,['email']);if(t){const s=advice(t);inline(card,`${s.label} · ${remaining(t.expire)}`,null,s.index);}}else if(r==='7'&&cfg.burglary){const p=matchCard(card,state.properties,['title','mobileTitle']);if(p)inline(card,`Expires in ${remaining(p.expire)}`);}else if(r==='5'&&cfg.pickpocket){const text=norm(card.innerText);const found=Object.keys(riskMap).sort((a,b)=>b.length-a.length).find(k=>new RegExp('\\b'+k+'\\b').test(text));if(found)inline(card,`Relative difficulty: ${riskMap[found]}`,riskMap[found]);}}}}
let pending=false;function schedule(){if(pending||!active())return;pending=true;setTimeout(()=>{pending=false;if(active())render();},120);}
function start(){schedule();const obs=new MutationObserver(records=>{if(records.some(x=>{const e=x.target.nodeType===1?x.target:x.target.parentElement;return !e?.closest('#ach-panel,.ach-inline')&&[...x.addedNodes,...x.removedNodes].some(n=>n.nodeType===1?!n.matches('#ach-panel,.ach-inline'):true);})){schedule();}});obs.observe(document.body,{childList:true,subtree:true});setInterval(()=>{if(active())schedule();},30000);}
function resetRoute(){state.targets=[];state.properties=[];state.farms=[];state.cash=null;state.spam={};last=seq+1;}
window.addEventListener('hashchange',()=>{resetRoute();schedule();});window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',schedule);if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
