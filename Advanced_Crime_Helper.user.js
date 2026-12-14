// ==UserScript==
// @name         Advanced Crime Helper (ACH)
// @namespace    BFTD.AdvancedCrimeHelper
// @version      1.2.50
// @description  Highlight Torn's native Scamming actions, Arson materials and Pickpocketing targets.
// @match        https://www.torn.com/loader.php*
// @match        https://www.torn.com/page.php*
// @match        https://torn.com/loader.php*
// @match        https://torn.com/page.php*
// @run-at       document-start
// @grant        none
// @inject-into  page
// @sandbox      raw
// @license      MIT
// ==/UserScript==
/*
Crime Morale v1.4.15, tobytorn [1617955], MIT; https://github.com/tobytorn/crime-morale
ACH dynamic-programming adaptation; original source identifies author and MIT licence.
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(function achBootstrap(){
'use strict';
const achOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const achMicrotask=typeof queueMicrotask==='function'?queueMicrotask.bind(globalThis):fn=>Promise.resolve().then(fn);
const achBrowser=typeof window!=='undefined'&&typeof document!=='undefined';
let achTouchUntil=0;
let achFocusLost=false;
let achPageSuspended=false;
let achUpdateHelp;
let achCrimeJournal;
let achPickHistoryContext;
let achRefreshScamAdvice;
const achScamGoalKey='BFTD_ACH_scamming_goal_v1';
let achScamGoal='payout';
function getScamGoal(){return achScamGoal;}
function applyScamGoal(mode){if(!['payout','experience'].includes(mode)||mode===achScamGoal)return;achScamGoal=mode;achRefreshScamAdvice?.();achUpdateHelp?.();}
function setScamGoal(mode){if(!['payout','experience'].includes(mode))return;try{achPage?.localStorage.setItem(achScamGoalKey,mode);}catch{}applyScamGoal(mode);}

const achVisible=()=>achBrowser&&document.visibilityState==='visible'&&!document.hidden;
const achTouchActive=()=>achVisible()&&!achFocusLost&&Date.now()<achTouchUntil;
// Native PDA foreground state, from the app's documented injected cache and events.
const achPage=achBrowser?(typeof unsafeWindow!=='undefined'?unsafeWindow:window):null;
// Claim the page before registering any of the three advisors or shared listeners.
if(achBrowser){
 const guard='__BFTD_ACH_1211__';
 if(achPage[guard]||Object.keys(achPage).some(key=>/^__BFTD_ACH_\d+__$/.test(key)&&achPage[key]===true)){
  console.warn('[ACH 1.2.50] Another ACH instance is active; disable old copies and reload.');
  return;
 }
 achPage[guard]=true;
}
if(achBrowser){try{if(achPage.localStorage.getItem(achScamGoalKey)==='experience')achScamGoal='experience';}catch{}window.addEventListener('storage',e=>{if(e.key!==achScamGoalKey&&e.key!==null)return;try{if(e.storageArea!==achPage.localStorage)return;}catch{return;}applyScamGoal(e.newValue==='experience'?'experience':'payout');});}
const achValidPdaState=s=>s&&typeof s.isActiveTab==='boolean'&&typeof s.isWebViewVisible==='boolean'&&(s.isOnScreen===undefined||typeof s.isOnScreen==='boolean');
let achPdaState=achValidPdaState(achPage?.__tornpda?.tab?.state)?achPage.__tornpda.tab.state:null;
let achPdaEventSeen=false;
function achPdaForeground(){
 const cached=achPage?.__tornpda?.tab?.state;
 if(!achPdaEventSeen&&achValidPdaState(cached))achPdaState=cached;
 return achPdaState===null?null:achPdaState.isActiveTab&&achPdaState.isWebViewVisible&&achPdaState.isOnScreen!==false;
}
const achActive=()=>achVisible()&&!achPageSuspended&&(achPdaForeground()??(!achFocusLost&&(document.hasFocus()||achTouchActive())));
const achParam=(part,name)=>{const p=new URLSearchParams(part);for(const [key,value] of p)if(key.toLowerCase()===name.toLowerCase())return value;return null;};
const achCrimes=()=>achParam(location.search,'sid')?.toLowerCase()==='crimes';
const achAtCrimeIndex=()=>!location.hash||location.hash==='#'||location.hash==='#/';
const achRoute=()=>{
 if(!achCrimes())return null;
 const h=location.hash.toLowerCase(), ids={12:'scamming',13:'arson',5:'pickpocketing'};
 for(const [id,name] of Object.entries(ids))if(new RegExp('(?:^|[/#?&=])'+name+'(?:[/?&#]|$)|(?:^|[?&#])typeid='+id+'(?:[&#/]|$)','i').test(h))return name;
 if(achAtCrimeIndex())return ids[achParam(location.search,'typeID')]||null;
 return null;
};
if(achBrowser){
 // An actual touch on the visible page is foreground-interaction evidence on WebViews
 // where DOM focus is not yet reported. Never spoof focus, and revoke immediately on exit.
 const stop=()=>{achTouchUntil=0;achFocusLost=true;};
 const touch=e=>{if(!e.isTrusted||!achVisible()||!achCrimes()||achPageSuspended||achPdaForeground()===false)return;if(e.type==='touchstart'||e.type==='pointerdown'&&e.pointerType==='touch'){achFocusLost=false;achTouchUntil=Date.now()+60000;}};
 for(const type of ['touchstart','pointerdown'])document.addEventListener(type,touch,{capture:true,passive:true});
 const suspendPage=()=>{achPageSuspended=true;stop();};
 window.addEventListener('blur',()=>{if(achPdaForeground()!==true)stop();});
 window.addEventListener('pagehide',suspendPage);
 document.addEventListener('freeze',suspendPage);
 document.addEventListener('resume',()=>{achPageSuspended=false;if(achVisible()&&document.hasFocus())achFocusLost=false;});
 window.addEventListener('tornpda:tabState',e=>{if(!achValidPdaState(e.detail))return;achPdaEventSeen=true;achPdaState=e.detail;if(achPdaForeground()&&achVisible())achFocusLost=false;else stop();});
 window.addEventListener('focus',()=>{if(achVisible())achFocusLost=false;});
 document.addEventListener('visibilitychange',()=>{if(!achVisible())stop();else if(document.hasFocus()||achPdaForeground()===true)achFocusLost=false;});
 window.addEventListener('pageshow',()=>{achPageSuspended=false;if(achVisible()&&(document.hasFocus()||achPdaForeground()===true))achFocusLost=false;});
}

(function () {
'use strict';
// Independent implementation. Game response fields and reference movement ranges researched
// from tobytorn's MIT Crime Morale and Emforus's Crimes 2.0 Scamming guide.
const cells = new Set(['neutral','low','medium','high','temptation','concern','sensitivity','hesitation','fail']);
const reward = {low:1,medium:2,high:3};
const prohibitedScamZone=k=>['fail','sensitivity','hesitation','concern'].includes(k);
const prohibitedLanding=stats=>stats.outcomes.some(o=>o.critical||o.hazard);
// Compare reward tier, probability of that tier, completion, then shortest modeled action count.
const payoutTier=x=>x.highPayout>0?3:x.mediumPayout>0?2:x.completion>0?1:0;
const diff=(a,b)=>Math.abs(a-b)<1e-9?0:a-b;
const payoutCompare=(a,b)=>payoutTier(b)-payoutTier(a)||diff(b.highPayout,a.highPayout)||diff(b.completion,a.completion)||diff(b.mediumPayout,a.mediumPayout)||diff(a.expectedSteps,b.expectedSteps)||a.maxSteps-b.maxSteps;
// No published exact CE formula: use completed scams per modeled nerve as a transparent proxy.
const scamSkillRate=x=>x?.expectedSteps>0?(x.completion||0)/(3*x.expectedSteps):0;
const experienceCompare=(a,b)=>diff(scamSkillRate(b),scamSkillRate(a))||diff(b.completion,a.completion)||payoutCompare(a,b);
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
 // At a confirmed untouched opening, intrinsic red cells are not accumulated suspicion.
 const fresh=t.pip===0&&(turns===0||prefix===0&&(round===0||round===null||(round<=Number(t.multiplierUsed??0))));
 let stage=fresh?-1:Math.max(inferred,round===null?0:clamp(round-2,0,8));
 const sample=t.calibration;const observed=!fresh&&sample&&Number.isInteger(sample.last)&&sample.last>=0&&sample.last<=49&&Number.isInteger(sample.n)&&sample.n>0;
 if(observed)stage=Math.max(stage,Math.min(49,sample.last+1));
 return {prefix,count,round,stage,fresh,samples:observed?sample.n:0,confidence:observed?'Board + observed growth':fresh?'Starting board':round===null?'Board only':'Board + turn estimate'};}
function forecastGrowth(s,steps){let growth=0;for(let i=0;i<steps;i++)growth+=clamp(s.stage+i,0,s.samples?49:8);return growth;}
function projectedBar(bar,s,steps,protectedPip){const next=bar.slice();let growth=forecastGrowth(s,steps);for(let i=0;i<50&&growth>0;i++){if(i!==protectedPip&&next[i]!=='fail'){next[i]='fail';growth--;}}return next;}
function landingStats(bar,p,range){const outcomes=[];let red=0,soft=0,good=0,high=0;const n=range[1]-range[0]+1;
 for(let d=range[0];d<=range[1];d++){const landing=clamp(p+d,0,49),kind=bar[landing],end=destination(bar,landing),critical=kind==='fail'||bar[end]==='fail'||(['temptation','sensitivity'].includes(kind)&&end===landing),hazard=['concern','hesitation','sensitivity'].includes(kind)||(kind==='temptation'&&end===landing);if(critical)red++;else{if(hazard)soft++;if(reward[bar[end]])good++;if(bar[end]==='high')high++;}outcomes.push({landing,end,kind,critical,hazard});}
 return {outcomes,red:red/n,soft:soft/n,reward:good/n,high:high/n,landing:[clamp(p+range[0],0,49),clamp(p+range[1],0,49)]};}

const events=['temptation','sensitivity','concern','hesitation'];
const bit=k=>{const i=events.indexOf(k);return i<0?0:1<<i;};
const pop=m=>events.filter(k=>m&bit(k)).length;
const eventMask=t=>((Number.isInteger(t.observedMask)?t.observedMask:0)|(Number.isInteger(t.manualMask)?t.manualMask:0)|(t.temptationAttempt===1?1:0)|(t.sensitivityAttempt===1?2:0)|(t.hesitationAttempt===1?8:0))&15;
const goodBoard=b=>Array.isArray(b)&&b.length===50&&b.every(k=>cells.has(norm(k)));
function sameTarget(a,b){return !!a&&!!b&&a.subID!=null&&b.subID!=null&&String(a.subID)===String(b.subID)&&!!a.email&&norm(a.email)===norm(b.email)&&methodKey(a.scamMethod)===methodKey(b.scamMethod)&&validNum(a.expire)&&a.expire>0&&a.expire===b.expire&&Number.isInteger(a.turns)&&Number.isInteger(b.turns)&&b.turns>=a.turns&&!(b.turns===0&&a.turns>0);}
function observeTarget(old,t){const out={...t,observedMask:eventMask(t),manualMask:0,calibration:null};if(!sameTarget(old,t)||!goodBoard(old.bar)||!goodBoard(t.bar))return out;
 const before=old.bar.map(norm),after=t.bar.map(norm),delta=t.turns-old.turns;
 // Keep a bounded history of confirmed states only; used to avoid exploratory loops.
 const signature=x=>JSON.stringify([x.bar,x.pip,x.multiplierUsed??0]);
 out.recentScamStates=[...new Set([...(old.recentScamStates||[]),signature(old)])].slice(-12);
 out.observedMask|=old.observedMask||0;out.manualMask=old.manualMask||0;out.calibration=old.calibration||null;out.manualAffluent=old.manualAffluent===true;
 if(delta<=1&&Number.isInteger(old.pip)&&old.pip>=0&&old.pip<50&&t.pip===old.pip){const k=before[old.pip];if((k==='concern'||k==='hesitation')&&after[t.pip]==='neutral')out.observedMask|=bit(k);}
 // Consecutive regular turns only; do not calibrate from boosts or special transitions.
 if(delta>0){let add=0,removed=0;for(let i=0;i<50;i++){if(before[i]!=='fail'&&after[i]==='fail')add++;if(before[i]==='fail'&&after[i]!=='fail')removed++;}
 const ordinary=delta===1&&before[old.pip]==='neutral'&&after[t.pip]==='neutral'&&old.pip!==t.pip&&(old.multiplierUsed??0)===0&&(t.multiplierUsed??0)===0&&['temptationAttempt','sensitivityAttempt','hesitationAttempt','concernAttempt'].every(k=>old[k]===t[k]);
 const expected=before.slice();let left=add;for(let i=0;i<50&&left;i++){if(i!==t.pip&&expected[i]!=='fail'){expected[i]='fail';left--;}}const consistent=expected.every((k,i)=>(k==='fail')===(after[i]==='fail'));
 if(ordinary&&!removed&&add>0&&consistent)out.calibration={last:add,n:Math.min(20,(out.calibration?.n||0)+1)};else out.calibration=null;
 }
 return out;}
function griftEligible(t){return ['romance','investment'].includes(methodKey(t.scamMethod))&&(t.visibleAffluent===true||t.manualAffluent===true);}
function meritInfo(t,mode,bar=t.bar){if(mode==='decep'){const mask=eventMask(t),missing=events.filter(k=>!(mask&bit(k))),absent=missing.filter(k=>!bar.includes(k));return {mode,mask,missing,absent,eligible:absent.length===0,text:`Decepticon ${pop(mask)}/4 recorded · ${missing.length?'Need '+missing.join(', '):'capitalize to finish'}${absent.length?' · missing zones: '+absent.join(', '):''}`};}
 if(mode==='grift'){const eligible=griftEligible(t);return {mode,eligible,text:eligible?'Grift Horse · affluent target · medium/high reward goal ($1m candidate)':['romance','investment'].includes(methodKey(t.scamMethod))?'Grift Horse · confirm visible Affluent label first':'Grift Horse · Romance/Investment candidates only'};}return null;}
function clearZone(bar,p){const b=bar.slice(),kind=b[p];if(!['concern','hesitation'].includes(kind))return b;let i=p;while(i>0&&b[i-1]===kind)i--;for(;i<b.length&&b[i]===kind;i++)b[i]='neutral';return b;}
// Scenario rather than a fabricated concern-success distribution. 1–3 attempts
// are examples, not a maximum. A cleared zone is assumed neutral in forecasts.
function concernScenarios(t,mode,s,bar){const now=Date.now()/1000;return [1,2,3].map(attempts=>{const b=clearZone(projectedBar(bar,s,attempts,t.pip),t.pip),red=b.filter(k=>k==='fail').length,remainingRewards=b.filter(k=>reward[k]).length;
 const next={...t,bar:b,observedMask:eventMask(t)|bit('concern'),turns:Number.isInteger(t.turns)?t.turns+attempts:undefined,calibration:null};const plan=remainingRewards?solveCore(next,mode,{depth:3}):null;
 return {attempts,nerve:attempts*3,red,remainingRewards,action:plan?.label||'No reward remains',viable:!!plan?.selected,expired:validNum(t.expire)&&t.expire<=now};});}
function solve(t,mode='safe'){if(mode==='cash')return dpScam(t);let result=solveCore(t,mode);
 if(!result.suspicion)return result;for(const x of result.choices){
 if(x.index<4){const steps=x.index===3?x.boosts:0,index=x.index===3?x.follow:x.index,stack=x.index===3?(t.multiplierUsed??0)+x.boosts:(t.multiplierUsed??0),r=ranges(t.scamMethod,stack)?.[index];if(r){const b=t.bar.map(norm),s=result.suspicion;const stress=projectedBar(b,{...s,stage:s.stage+2,samples:Math.max(1,s.samples||0)},steps+1,t.pip);x.stressRed=landingStats(stress,t.pip,r).red;}}}
 return result;}


// Strict payout dynamic programming, inspired by tobytorn [1617955], Crime Morale
// v1.4.15 (MIT, https://github.com/tobytorn/crime-morale). Movement tables and
// round-based suspicion reference are adapted; the policy and state model below
// are ACH's own. See embedded MIT notice and ACH_LICENSE.txt.
const dpSuspicionBaseline=[0,0,0,0,2,5,8,11,16,23,34,50];
const dpSearchBudget=12000;
const dpAlternateReserve=4000;
function dpSuspicionAt(s,round,elapsed){
 if(!elapsed)return s.fresh?0:s.prefix;
 const initial=s.fresh?0:s.prefix;
 const reference=dpSuspicionBaseline[round]??50;
 const exponential=Math.floor(initial*1.5**elapsed);
 return Math.min(50,Math.max(reference,exponential));
}
function dpScamModel(t,options={}){
 const allowRisk=options.caution===true;const goal=options.goal==='experience'?'experience':'payout';
 const stop=(reason,label,extra={})=>({index:-1,choices:[],reason,label,engine:'dp',...extra});
 if(!goodBoard(t?.bar)||!Number.isInteger(t.pip)||t.pip<0||t.pip>49)return stop('Read board','Read target / waiting for board');
 if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return stop('Expired','Target expired — refresh manually');
 const initial=t.bar.map(norm),p=t.pip,m=t.multiplierUsed??0,s=suspicion(t,initial),table=displacement[tiers[methodKey(t.scamMethod)]];
 if(prohibitedScamZone(initial[p]))return stop('Off-limits pip','Current pip is off limits — inspect manually',{suspicion:s});
 if(!table||!ranges(t.scamMethod,m))return stop('Unknown movement','Movement model unavailable',{suspicion:s});
 if(!initial.some(k=>reward[k]))return stop('No reward','No reward zone remains',{suspicion:s});
 const startRound=Math.max(0,s.round??0),horizon=Math.min(24,Math.max(2,options.depth??12)),budget=options.budget??dpSearchBudget;
 const incrementalStage=s.samples?t.calibration.last+1:s.stage;
 const memo=new Map(),growthCache=new Map(),statsCache=new Map();let hits=0,expanded=0,truncated=false,blocked=0;
 const zero={index:-1,value:0,completion:0,highPayout:0,mediumPayout:0,expectedSteps:0,maxSteps:0,deadEnd:1,red:0,soft:0,pathRisk:0,hazardRisk:0,immediateRisk:0};
 const cash=k=>({...zero,index:4,value:3*reward[k],completion:1,highPayout:k==='high'?1:0,mediumPayout:k==='medium'?1:0,expectedSteps:1,maxSteps:1,deadEnd:0,reward:1,high:k==='high'?1:0,nerve:3});
 const cmp=(a,b)=>(allowRisk?diff(a.pathRisk,b.pathRisk)||diff(a.red,b.red):0)||(goal==='experience'?experienceCompare(a,b):payoutCompare(a,b))||(allowRisk?diff(a.hazardRisk,b.hazardRisk):0)||a.index-b.index;
 const codes=new WeakMap();const code=b=>{if(!codes.has(b))codes.set(b,b.join('|'));return codes.get(b);};
 // Persist actual red changes along each branch; never restore a covered cell.
 // The post-action occupied pip is protected. Acceleration protects current pip.
 function grow(b,pos,g){const key=code(b)+':'+pos+':'+g;if(growthCache.has(key))return growthCache.get(key);
  if(options.staticBoard)return b;
  const next=options.alternate?projectedBar(b,{...s,stage:incrementalStage+g-1},1,pos):b.slice();
  if(!options.alternate){const cut=dpSuspicionAt(s,startRound+g,g);
   for(let i=0;i<cut;i++)if(i!==pos)next[i]='fail';
   if(s.samples){let extra=clamp(s.stage+g-1,0,49);for(let i=0;i<50&&extra;i++)if(i!==pos&&b[i]!=='fail'){next[i]='fail';extra--;}}
  }
  growthCache.set(key,next);return next;
 }
 function stats(b,pos,stack,index){const key=code(b)+':'+pos+':'+stack+':'+index;if(!statsCache.has(key))statsCache.set(key,landingStats(b,pos,table[index][stack]));return statsCache.get(key);}
 function actions(b,pos,stack,g,left,root=false){const list=[];if(prohibitedScamZone(b[pos]))return list;
  if(reward[b[pos]])list.push(cash(b[pos]));
  if(b[pos]==='high'||goal==='experience'&&reward[b[pos]]||left<=1)return list;
  for(let index=0;index<3;index++){
   if(index===2&&pos===0)continue;
   const st=stats(b,pos,stack,index);
   if(st.outcomes.every(o=>o.end===pos)||!allowRisk&&(prohibitedLanding(st)||st.outcomes.some(o=>prohibitedScamZone(b[o.end])))){blocked++;continue;}
   let completion=0,highPayout=0,mediumPayout=0,steps=0,maxSteps=0,value=0,red=0,soft=0,pathRisk=0,hazardRisk=0;
   // Several rolls may resolve to one pip via temptation or the board edge.
   // Evaluate that future once and retain the original probability of landing there.
   const endpoints=new Map();
   for(const outcome of st.outcomes){
    const {kind,end,landing}=outcome;
    const failure=kind==='fail'||b[end]==='fail';
    const sensitive=kind==='sensitivity'&&end!==landing&&b[end]==='neutral';
    if(allowRisk&&failure){red++;pathRisk++;continue;}
    if(allowRisk&&(outcome.hazard||outcome.critical||prohibitedScamZone(b[end]))){
     soft++;hazardRisk++;
     // A sensitivity jump has a known neutral destination. Concern and
     // hesitation require further native interaction before replanning.
     if(!sensitive)continue;
    }
    const counts=endpoints.get(end)||{rolls:0,clean:0};
    counts.rolls++;
    if(!sensitive)counts.clean++;
    endpoints.set(end,counts);
   }
   for(const [end,{rolls,clean}] of endpoints){const child=best(grow(b,end,g+1),end,0,g+1,left-1);
    completion+=rolls*child.completion;highPayout+=rolls*child.highPayout;mediumPayout+=rolls*child.mediumPayout;steps+=rolls*child.expectedSteps;maxSteps=Math.max(maxSteps,child.maxSteps);value+=rolls*child.value;
    pathRisk+=rolls*child.pathRisk;hazardRisk+=clean*child.hazardRisk;
   }
   const n=st.outcomes.length,{outcomes,...metrics}=st;
   if(completion>0)list.push({...zero,...metrics,index,range:table[index][stack].slice(),red:red/n,soft:soft/n,pathRisk:pathRisk/n,hazardRisk:hazardRisk/n,immediateRisk:(red+soft)/n,completion:completion/n,highPayout:highPayout/n,mediumPayout:mediumPayout/n,expectedSteps:1+steps/n,maxSteps:1+maxSteps,value:value/n-.02,deadEnd:1-completion/n,nerve:3});
   // A guaranteed high payout in two actions cannot be improved from this state.
   if(!root&&goal==='payout'&&list.some(c=>c.highPayout===1&&c.expectedSteps===2&&c.hazardRisk===0))return list;
  }
  if(stack<5&&left>=3&&!list.some(c=>c.highPayout===1&&c.expectedSteps<=2)){
   const child=best(grow(b,pos,g+1),pos,stack+1,g+1,left-1,true);
   if(child.index>=0&&child.index!==4&&child.completion>0)list.push({...child,index:3,range:undefined,landing:undefined,high:0,reward:0,expectedSteps:child.expectedSteps+1,maxSteps:child.maxSteps+1,value:child.value-.02,follow:child.index===3?child.follow:child.index,boosts:1+(child.index===3?child.boosts:0),followRed:child.red,nerve:3});
  }
  return list;
 }
 function best(b,pos,stack,g,left,requireMove=false){
  if(prohibitedScamZone(b[pos]))return zero;
  if(b[pos]==='high'&&!requireMove)return cash('high');
  const key=code(b)+':'+pos+':'+stack+':'+g+':'+left+':'+Number(requireMove);
  if(memo.has(key)){hits++;return memo.get(key);}
  if(expanded>=budget){truncated=true;return !requireMove&&reward[b[pos]]?cash(b[pos]):zero;}
  expanded++;const choices=actions(b,pos,stack,g,left).filter(c=>!requireMove||c.index!==4);const out=choices.sort(cmp)[0]||zero;memo.set(key,out);return out;
 }
 const ordered=actions(initial,p,m,0,horizon,true).filter(c=>allowRisk||c.index!==3||scamSafeMovement(initial,p,t.scamMethod,m+c.boosts,c.follow)).sort(cmp),selected=ordered[0];
 const meta={...s,horizon,states:expanded,cacheHits:hits,boardStates:growthCache.size,blocked,truncated,forecast:options.staticBoard?'Unchanged board scenario (future suspicion unknown)':options.alternate?'ACH incremental-growth scenario + occupied pip':'Crime Morale round curve + observed growth + occupied pip'};
 if(!selected){const reason=truncated?'Search limit':blocked?'No safe route':'No payout route';return stop(reason,truncated?'Search limit reached — no safe payout established':'No safe payout route — inspect / abandon',{suspicion:meta});}
 const fallback=selected.completion<1-1e-9||truncated||options.staticBoard===true;
 return {engine:'dp',index:selected.index,selected,choices:ordered,suspicion:meta,fallback,recovery:fallback,label:names[selected.index]+(selected.index===3?` ×${selected.boosts} then reassess (${names[selected.follow]})`:'')+(fallback?' (conditional plan)':''),reason:fallback?'Conditional payout route':null};
}
// A lower primary cashout must not hide a high-payout plan on the incremental
// suspicion forecast. Both searches use the same strict current-board checks.
function scamSafeMovement(board,p,method,stack,index){const r=ranges(method,stack)?.[index];if(!r)return false;const st=landingStats(board,p,r);return st.outcomes.some(o=>o.end!==p)&&st.outcomes.every(o=>!o.critical&&!o.hazard&&!prohibitedScamZone(board[o.landing])&&!prohibitedScamZone(board[o.end]));}
function dpScam(t,options={}){
 if(options.alternate||options.budget!==undefined||options.depth!==undefined||options.caution||options.staticBoard||options.goal==='experience')return dpScamModel(t,options);
 const hasHigh=Array.isArray(t?.bar)&&t.bar.some(k=>norm(k)==='high');
 const primary=dpScamModel(t,{budget:hasHigh?dpSearchBudget-dpAlternateReserve:dpSearchBudget});
 if(!primary.suspicion?.states||primary.selected?.highPayout>0||primary.index>=0&&!hasHigh)return primary;
 const remainingBudget=dpSearchBudget-primary.suspicion.states;
 if(remainingBudget<=0)return primary;
 const alternative=dpScamModel(t,{alternate:true,budget:remainingBudget});
 const metrics={
  states:primary.suspicion.states+(alternative.suspicion?.states||0),
  cacheHits:primary.suspicion.cacheHits+(alternative.suspicion?.cacheHits||0),
  boardStates:primary.suspicion.boardStates+(alternative.suspicion?.boardStates||0),
  truncated:primary.suspicion.truncated||alternative.suspicion?.truncated===true
 };
 const improvesTier=alternative.index>=0&&(primary.index<0||alternative.selected.highPayout>0);
 if(improvesTier)return {...alternative,alternateForecast:true,fallback:true,recovery:true,reason:'Forecasts disagree; recheck after each action',label:alternative.label+' (conditional forecast)',suspicion:{...alternative.suspicion,...metrics,primaryForecast:primary.suspicion.forecast}};
 if(primary.index<0&&metrics.truncated)return {...primary,reason:'Search limit',label:'Search limit reached — no safe payout established',suspicion:{...primary.suspicion,...metrics}};
 return {...primary,suspicion:{...primary.suspicion,...metrics}};
}
// Search the current board independently of speculative future suspicion.
// Reverse shortest-distance map over all six stacks, including backward moves.
// Every edge must have entirely safe landing outcomes. Distances are optimistic
// (at least one branch reaches a reward); they are never a payout guarantee.
function scamNextMoves(target,goal='payout'){
 const b=target.bar.map(norm),p=target.pip,m=target.multiplierUsed??0;
 const graph=Array.from({length:300},()=>[]),rev=Array.from({length:300},()=>[]);
 const key=(pos,stack)=>pos*6+stack;
 const edges=(pos,stack)=>graph[key(pos,stack)];
 for(let pos=0;pos<50;pos++)for(let stack=0;stack<6;stack++){
  if(prohibitedScamZone(b[pos]))continue;
  for(let index=0;index<3;index++)if(scamSafeMovement(b,pos,target.scamMethod,stack,index)){
   const st=landingStats(b,pos,ranges(target.scamMethod,stack)[index]);
   edges(pos,stack).push({index,to:st.outcomes.map(o=>key(o.end,0))});
  }
  if(stack<5)edges(pos,stack).push({index:3,to:[key(pos,stack+1)]});
  for(const e of edges(pos,stack))for(const dest of new Set(e.to))rev[dest].push(key(pos,stack));
 }
 function distances(highOnly){const dist=Array(300).fill(Infinity),q=[];for(let pos=0;pos<50;pos++)if(highOnly?b[pos]==='high':reward[b[pos]])for(let stack=0;stack<6;stack++){const k=key(pos,stack);dist[k]=1;q.push(k);}for(let i=0;i<q.length;i++)for(const prev of rev[q[i]])if(dist[prev]===Infinity){dist[prev]=dist[q[i]]+1;q.push(prev);}return dist;}
 const hi=distances(true),any=distances(false),root=key(p,m),out=[];
 const visited=new Set(target.recentScamStates||[]);
 for(const e of edges(p,m)){
  if(e.to.every(k=>visited.has(JSON.stringify([b,Math.floor(k/6),k%6]))))continue;
  // Do not boost without a safe follow-up within the remaining stacks.
  let boostCount=0,follow=null;
  if(e.index===3){for(let stack=m+1;stack<6;stack++){const candidate=edges(p,stack).filter(x=>x.index<3).sort((a,z)=>Math.min(...a.to.map(k=>(goal==='experience'?any:hi)[k]))-Math.min(...z.to.map(k=>(goal==='experience'?any:hi)[k])))[0];if(candidate){boostCount=stack-m;follow=candidate.index;break;}}if(follow===null)continue;}
  const d=goal==='experience'?any:hi,score=e.to.map(k=>d[k]),alt=e.to.map(k=>any[k]);
  const finite=score.filter(Number.isFinite),reachable=alt.filter(Number.isFinite);
  const distance=finite.length?finite.reduce((a,z)=>a+z,0)/finite.length:Infinity;
  const rewardDistance=reachable.length?reachable.reduce((a,z)=>a+z,0)/reachable.length:Infinity;
  const progress=Number.isFinite(d[root])&&finite.some(x=>x<d[root])||Number.isFinite(any[root])&&reachable.some(x=>x<any[root]);
  out.push({index:e.index,follow,boosts:boostCount,red:0,soft:0,immediateRisk:0,pathRisk:0,hazardRisk:0,completion:0,highPayout:0,mediumPayout:0,expectedSteps:1,maxSteps:1,nerve:3,distance,rewardDistance,progress,reachableFraction:finite.length/score.length});
 }
 // Prefer moves leading toward a reachable payout, not repeated no-progress boosts.
 return out.sort((a,z)=>Number(z.progress)-Number(a.progress)||z.reachableFraction-a.reachableFraction||(a.distance===z.distance?0:a.distance-z.distance)||(a.rewardDistance===z.rewardDistance?0:a.rewardDistance-z.rewardDistance)||(a.index===3)-(z.index===3)||a.index-z.index);
}
function scamAdvice(t,goal=getScamGoal()){
 const strict=dpScam(t,goal==='experience'?{goal,depth:12,budget:12000}:{});
 const current=norm(t?.bar?.[t?.pip]);
 if(strict.reason==='Off-limits pip'){
  if(current==='concern')return {...strict,concern:[{viable:true}],label:'Resolve concern to continue',reason:'Resolve concern'};
  if(current==='hesitation')return {...strict,label:'Wait for hesitation cooldown',reason:'Hesitation cooldown'};
  if(current==='sensitivity')return {...strict,label:'Read / waiting for board',reason:'Waiting for sensitivity move'};
  return {...strict,label:'Skip this target',reason:'Target failed'};
 }
 if(strict.index>=0)return strict;
 if(strict.index<0&&!['No safe route','No payout route','Search limit'].includes(strict.reason))return strict;
 // An unchanged-board search is a conditional hypothesis, not knowledge of future red growth.
 const staticPlan=dpScamModel(t,{goal,staticBoard:true,depth:18,budget:3500});
 const meta={...strict.suspicion,states:(strict.suspicion?.states||0)+(staticPlan.suspicion?.states||0),cacheHits:(strict.suspicion?.cacheHits||0)+(staticPlan.suspicion?.cacheHits||0),truncated:strict.suspicion?.truncated||staticPlan.suspicion?.truncated===true};
 if(staticPlan.index>=0&&(strict.index<0||goal==='payout'&&staticPlan.selected.highPayout>0))return {...staticPlan,caution:'Conditional',fallback:true,reason:'Future suspicion unconfirmed',label:staticPlan.label+'; reassess after each reply',suspicion:{...meta,forecast:staticPlan.suspicion.forecast}};
 if(strict.index>=0)return strict;
 const choices=scamNextMoves(t,goal),next=choices[0];
 if(next)return {...strict,index:next.index,selected:next,choices,caution:'Explore',fallback:true,reason:'Payout route unconfirmed',label:names[next.index]+' (safe next step; payout unconfirmed)',suspicion:meta};
 return {...strict,label:'No safe new movement on confirmed board',reason:'No viable response',suspicion:meta};
}
function solveCore(t,mode='safe',opts={}){
 const bar=Array.isArray(t?.bar)?t.bar.map(norm):null,p=t?.pip,m=t?.multiplierUsed??0;
 const stop=(label,extra={})=>({label,choices:[],index:-1,...extra});
 if(!bar||bar.length!==50||!bar.every(x=>cells.has(x))||!Number.isInteger(p)||p<0||p>49)return stop('Read target / waiting for board');
 if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return stop('Target expired — refresh manually');
 if(bar[p]==='fail')return stop('Red zone — inspect target');
 if(mode==='cash'&&prohibitedScamZone(bar[p]))return stop('Off-limits zone — inspect manually');
 const info=meritInfo(t,mode,bar);
 if(bar[p]==='hesitation')return stop(validNum(t.expire)&&t.expire-Date.now()/1000<7200?'Hesitation: expiry may precede cooldown; reassess manually':'Wait for hesitation cooldown; reassess after removal',{merit:info});
 if(bar[p]==='concern'){const sc=concernScenarios(t,mode,suspicion(t,bar),bar);return stop(sc.some(x=>x.viable)?'Resolve concern manually, then reassess':'Concern: no viable modeled recovery — consider abandon',{concern:sc,merit:info});}
 if(info&&!info.eligible)return stop(info.text,{merit:info});
 if(info&&!bar.some(k=>mode==='grift'?reward[k]>=2:!!reward[k]))return stop('No qualifying reward zone remains',{merit:info});
 const r=ranges(t.scamMethod,m),rw=reward[bar[p]]||0;
 if(!r)return stop(rw&&!info?'Capitalize available; movement model unavailable':'Movement model unavailable for this tier',{index:rw&&!info?4:-1,merit:info});
 const s=suspicion(t,bar),decep=mode==='decep',grift=mode==='grift',merit=decep||grift,cash=mode==='cash',limit=merit?.10:0,depth=opts.depth??5,cost=merit?.08:cash?.28:.42,penalty=merit?20:cash?14:30;
 const initialMask=eventMask(t);const groupMasks=bar.map((k,i)=>{if(!['concern','hesitation'].includes(k))return 0n;let a=i,z=i;while(a>0&&bar[a-1]===k)a--;while(z<49&&bar[z+1]===k)z++;let mask=0n;for(let j=a;j<=z;j++)mask|=1n<<BigInt(j);return mask;});
 const expiry=validNum(t.expire)&&t.expire>0?t.expire-Date.now()/1000:null;
 const table=displacement[tiers[methodKey(t.scamMethod)]],memo=new Map(),boards=new Map();
 const utility=(k,mask)=>reward[k]?(decep?(mask===15?25:0):grift?(reward[k]>=2?25+reward[k]/10:0):cash?3*reward[k]:reward[k]+1):0;
 const empty={value:0,pathRisk:0,completion:0,highPayout:0,mediumPayout:0,hazardRisk:0,progress:0,index:-1,expectedSteps:0,maxSteps:0};
 function getBoard(g,p,cleared){if(g===0&&cleared===0n)return bar;const k=`${g}:${p}:${cleared}`;if(!boards.has(k)){const b=cleared?bar.map((v,i)=>(cleared&(1n<<BigInt(i)))?'neutral':v):bar;boards.set(k,projectedBar(b,s,g,p));}return boards.get(k);}
 function eligible(a){return a.red<=limit+1e-10&&a.pathRisk<=limit+1e-10&&(cash?a.completion>0&&a.hazardRisk===0:a.value>0);}
 function byValue(a,b){return b.value-a.value||a.pathRisk-b.pathRisk||a.index-b.index;}
 // Prefer shortest routes among equally reliable paths to the same reward.
 function byPayout(a,b){return payoutCompare(a,b)||byValue(a,b);}
 const compare = cash ? byPayout : byValue;
 function choose(list){return list.filter(eligible).sort(compare)[0]||empty;}
 function actions(pos,stack,left,g,started,mask,cleared,waits){const b=getBoard(g,pos,cleared),list=[];const v=utility(b[pos],mask);
  if(v)list.push({index:4,value:v,red:0,soft:0,reward:1,high:b[pos]==='high'?1:0,pathRisk:0,completion:1,highPayout:b[pos]==='high'?1:0,mediumPayout:b[pos]==='medium'?1:0,hazardRisk:0,progress:0,nerve:3,expectedSteps:1,maxSteps:1});
  if(left<=0||(cash?prohibitedScamZone(b[pos]):['fail','concern','hesitation'].includes(b[pos])))return list;
  for(let index=0;index<3;index++){if(index===2&&pos===0)continue;const range=table[index][stack],stats=landingStats(b,pos,range);let value=0,pathRisk=0,completion=0,highPayout=0,mediumPayout=0,hazardRisk=0,progress=0,steps=0,maxSteps=0;
   if(cash&&(prohibitedLanding(stats)||prohibitedLanding(landingStats(getBoard(g+1,pos,cleared),pos,range))||stats.outcomes.every(o=>o.end===pos)))continue;
   for(const o of stats.outcomes){if(o.critical){value-=penalty;pathRisk++;continue;}
    if(o.hazard)hazardRisk++;
    const flag=bit(o.kind),newFlag=decep&&flag&&!(mask&flag),nextMask=mask|flag;
    // Merit-only continuation scenarios: concern clears after two modeled attempts; hesitation clears after a modeled wait. Not empirical probabilities.
    if(o.kind==='concern'||o.kind==='hesitation'){if(!merit){value-=cash?1.5:3;continue;}const attempts=o.kind==='concern'?2:0;if(o.kind==='hesitation'&&(expiry===null||expiry<(waits+1)*7200)){continue;}if(left<1+attempts){continue;}const child=best(o.end,0,left-1-attempts,g+1+attempts,true,nextMask,cleared|groupMasks[o.landing],waits+(o.kind==='hesitation'?1:0));value+=child.value+(newFlag?1:0)-attempts*cost;pathRisk+=child.pathRisk;completion+=child.completion;highPayout+=child.highPayout;mediumPayout+=child.mediumPayout;progress+=(newFlag?1:0)+child.progress;continue;}
    const extra=o.kind==='sensitivity'?1:0;const child=best(o.end,0,left-1,g+1+extra,true,nextMask,cleared,waits);
    if(!o.hazard)hazardRisk+=child.hazardRisk||0;
    steps+=child.expectedSteps||0;maxSteps=Math.max(maxSteps,child.maxSteps||0);
    value+=child.value+(newFlag?1:0)-(o.hazard?(merit?.1:cash?1:2):0);pathRisk+=child.pathRisk;completion+=child.completion;highPayout+=child.highPayout;mediumPayout+=child.mediumPayout;progress+=(newFlag?1:0)+child.progress;
   }
   const n=stats.outcomes.length;const {outcomes,...metrics}=stats;list.push({...metrics,index,range,value:value/n-cost,pathRisk:pathRisk/n,completion:completion/n,highPayout:highPayout/n,mediumPayout:mediumPayout/n,hazardRisk:hazardRisk/n,progress:progress/n,nerve:3,expectedSteps:1+steps/n,maxSteps:1+maxSteps});
  }
  if(stack<5&&left>=2){const child=best(pos,stack+1,left-1,g+(started?1:0),started,mask,cleared,waits);if(child.index>=0&&child.index!==4){const follow=child.index===3?child.follow:child.index;list.push({index:3,value:child.value-cost,red:0,soft:0,reward:0,high:0,pathRisk:child.pathRisk,completion:child.completion,highPayout:child.highPayout,mediumPayout:child.mediumPayout,hazardRisk:child.hazardRisk,progress:child.progress,expectedSteps:1+child.expectedSteps,maxSteps:1+child.maxSteps,follow,followRed:child.index===3?child.followRed:child.red,boosts:1+(child.index===3?child.boosts:0),nerve:3});}}
  return list;}
 function best(pos,stack,left,g,started,mask,cleared,waits){const k=[pos,stack,left,g,started?1:0,decep?mask:0,cleared,waits].join(':');if(!memo.has(k))memo.set(k,choose(actions(pos,stack,left,g,started,mask,cleared,waits)));return memo.get(k);}
 const ordered=actions(p,m,depth,0,!s.fresh,initialMask,0n,0).sort(compare),selected=choose(ordered);
 const next=projectedBar(bar,s,1,p),nextRed=next.filter(x=>x==='fail').length;
 const meta={...s,nextRed,added:nextRed-s.count,horizon:depth,states:memo.size};
 if(selected.index<0)return stop('No sufficiently safe move in model — inspect / abandon',{choices:ordered,suspicion:meta,merit:info});
 return {label:names[selected.index]+(selected.index===3?` ×${selected.boosts} then reassess (${names[selected.follow]})`:''),index:selected.index,choices:ordered,suspicion:meta,merit:info,selected};
}
function requestInfo(input, init, base) {
 try {
  const url = new URL(typeof input === 'string' ? input : input?.url ?? String(input), base);
  if (url.origin !== new URL(base).origin || !['/page.php', '/loader.php'].includes(url.pathname) || achParam(url.search,'sid')?.toLowerCase() !== 'crimesdata') return null;
  const body = init?.body;
  const fields = typeof body?.get === 'function' ? body : typeof body === 'string' ? new URLSearchParams(body) : null;
  const typeOf=p=>{if(!p)return null;const direct=p.get('typeID');if(direct!=null)return String(direct);if(typeof p.entries==='function')for(const [k,v] of p.entries())if(String(k).toLowerCase()==='typeid')return String(v);return null;};
  return {type: typeOf(url.searchParams) || typeOf(fields) || null};
 } catch {
  return null;
 }
}
// Read just the native action fields. Request headers, tokens, and raw bodies
// are never included in the journal.
function crimeHistoryRequest(input,init,base){
 try{
  const url=new URL(typeof input==='string'?input:input?.url??String(input),base);
  if(url.origin!==new URL(base).origin||!['/page.php','/loader.php'].includes(url.pathname)||norm(achParam(url.search,'sid'))!=='crimesdata')return null;
  const body=init?.body;
  const fields=typeof body==='string'?new URLSearchParams(body):body;
  const get=key=>achParam(url.search,key)??(typeof fields?.entries==='function'?[...fields.entries()].find(([k])=>norm(k)===key)?.[1]:null);
  const readId=key=>{
   const value=get(key);
   return typeof value==='string'&&/^[1-9]\d{0,11}$/.test(value)?Number(value):null;
  };
  if(norm(get('step'))!=='attempt')return null;
  const typeId=readId('typeid'),crimeId=readId('crimeid');
  if(!typeId||typeId>9999||!crimeId)return null;
  return {typeId,crimeId,targetId:readId('value1'),materialId:typeId===13?readId('value2'):null};
 }catch{return null;}
}
function crimeHistoryResult(payload){
 if(payload?.error)return null;
 const kind=norm(payload?.DB?.outcome?.result).replace(/[^a-z]/g,'');
 if(kind==='success')return 'success';
 if(kind==='fail'||kind==='failure')return 'failure';
 if(['criticalfailure','criticalfail','critical','crit'].includes(kind))return 'critical failure';
 return null;
}
async function requestType(copy) {
 try {
  const contentType = copy.headers.get('content-type') || '';
  const fields=/^multipart\/form-data\b/i.test(contentType) ? await copy.formData() : new URLSearchParams(await copy.text());
  for(const [key,value] of fields)if(key.toLowerCase()==='typeid')return String(value);
  return null;
 } catch {
  return null;
 }
}
// UI-only adapter. Do not guess an index when the native layout is incomplete.
function visible(e){return !!e&&e.isConnected!==false&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).display!=='none'&&!e.closest('[hidden], [aria-hidden=true]');}
function usable(e){return visible(e)&&!e.disabled&&!e.matches('[disabled], [aria-disabled=true], [class*=disabled___]')&&!e.closest('[disabled], [aria-disabled=true], [inert], [class*=disabled___]');}
function actionLabel(e){return [e.getAttribute('aria-label'),e.getAttribute('title'),e.textContent].map(norm).filter(Boolean);}
const scamRows = '.crime-option, [class*=crimeOptionWrapper___]';
const scamResponse = '.response-type-button';
const scamChoiceControls = '.response-type-button,[class*="responseTypeButton"],[class*="responseButton___"]';
const scamNativeCompactControl = `${scamChoiceControls},[class*="responseIcon"],[class*="responseOption"],[class*="responseType"]`;
const scamNativeCompactPanel = '[class*="responsePopup" i],[class*="responsePopover" i],[class*="responseOptions" i],[class*="responseSelector" i],[class*="responseTypes" i],[class*="responseMenu" i],[class*="responseDropdown" i],[role="menu"],[role="listbox"],[role="dialog"]';
const scamControls = 'button, [role=button]';
const scamPanelRefs = '[aria-controls], [aria-owns]';
const scamSelectedLabel=/^(?:selected|current) (?:response|action)\s*:/;
const scamMoveLabels = new Map(names.map((name, index) => [norm(name), index]));
scamMoveLabels.set('resolve concern', 5);
function scamReferences(element, ...attributes){
 return attributes.flatMap(attribute => (element.getAttribute?.(attribute) || '').trim().split(/\s+/).filter(Boolean));
}
function scamLinkedPanels(card){
 const doc = card.ownerDocument;
 if (!doc) return [];
 const references = trigger => scamReferences(trigger, 'aria-controls', 'aria-owns');
 const open = trigger => trigger.getAttribute('aria-expanded') !== 'false' && visible(trigger);
 const origins = [...card.querySelectorAll(scamPanelRefs)].filter(open);
 const ids = new Set(origins.flatMap(references));
 if (!ids.size) return [];
 const openControls = [...doc.querySelectorAll(scamPanelRefs)].filter(open);
 const panels = [];
 for (const id of ids) {
  const panel = doc.getElementById(id);
  if (!panel || card.contains(panel) || panel.contains(card) || !visible(panel)) continue;
  if (openControls.some(trigger => !card.contains(trigger) && references(trigger).includes(id))) continue;
  panels.push(panel);
 }
 return panels;
}
function scamActionText(element){
 const refs = scamReferences(element, 'aria-labelledby', 'aria-describedby');
 return [...actionLabel(element), ...refs.map(id => norm(element.ownerDocument?.getElementById(id)?.textContent))];
}
function scamControlIndexes(element){
 const normalized = scamActionText(element).map(label => label
  .replace(scamSelectedLabel, '').trim()
  .replace(/\s*(?:\(\d+\s*(?:nerve|n)?\)|\s+\d+\s*(?:nerve|n)?)$/, '')
  .replace(/^(capitalize)\s+\${1,3}$/, '$1'));
 return new Set(normalized.map(label => scamMoveLabels.get(label)).filter(index => index !== undefined));
}
function scamOpensResponses(button){
 return actionLabel(button).some(label=>/^(?:\?|(?:open|select|choose|change) (?:a )?responses?|response options)$/.test(label))||
  !!button.querySelector?.('use[href="#question"],use[href="#question-mark"],[data-icon="question-mark"]');
}
function compactControlGroup(panel,owned=false){
 const selectors=owned?[scamChoiceControls]:[scamChoiceControls,scamControls,'[class*="responseIcon"],[class*="responseOption"],[class*="responseType"]'];
 for(const selector of selectors){
  const all=[...panel.querySelectorAll(selector)].filter(button=>!scamOpensResponses(button));
  const buttons=all.filter(x=>!all.some(y=>y!==x&&y.contains(x)));
  // Keep all five slots in scope. A hidden slot must not shift the response index.
  if(buttons.length!==5||buttons.some(button=>!visible(button)||!button.getBoundingClientRect))continue;
  const positioned=buttons.map(button=>({button,box:button.getBoundingClientRect()})).sort((a,b)=>a.box.left-b.box.left);
  if(positioned.some(({box},i)=>box.width<12||box.height<12||i&&box.left<=positioned[i-1].box.left)||Math.max(...positioned.map(x=>x.box.top))-Math.min(...positioned.map(x=>x.box.top))>20)continue;
  if(positioned.some(({button},i)=>[...scamControlIndexes(button)].some(v=>v!==i)))continue;
  return positioned.map(({button})=>button);
 }
 return [];
}
function nestedScamChoice(scope,index){
 const visited=new Set(),choices=new Set();
 for(const seed of scope.querySelectorAll(scamChoiceControls)){
  if(!visible(seed)||!seed.getBoundingClientRect||scamOpensResponses(seed))continue;
  for(let group=seed.parentElement;group&&group!==scope&&!visited.has(group);group=group.parentElement){
   visited.add(group);
   const buttons=compactControlGroup(group,true);
   if(buttons.length===5){choices.add(buttons[index]);break;}
  }
 }
 return choices;
}
function nativeAction(card,sol,keepWhileBusy,compactPanel=null){
 if(!sol)return null;
 const index = Number.isInteger(sol.index) && sol.index >= 0 && sol.index < names.length ? sol.index : sol.concern?.some(x=>x.viable) ? 5 : -1;
 if (index < 0) return null;
 const available = button => usable(button) || (keepWhileBusy?.(button) && visible(button));
 const linked = scamLinkedPanels(card);
 if(compactPanel&&!linked.length)linked.push(compactPanel);
 const modals = linked.filter(panel => panel.matches('[aria-modal=true], dialog[open]'));
 const scopes = modals.length ? modals : compactPanel&&linked.length===1&&linked[0]===compactPanel ? [compactPanel] : [card, ...linked];
 const nativeButtons = new Set(scopes.flatMap(scope => [...scope.querySelectorAll(scamResponse)]));
 const labelledButtons = new Set([...nativeButtons, ...scopes.flatMap(scope => [...scope.querySelectorAll(scamControls)])]);
 const explicit = [...labelledButtons].filter(button => visible(button) &&
  !actionLabel(button).some(label=>scamSelectedLabel.test(label)) && scamControlIndexes(button).has(index));
 if (explicit.length) {
  const [button] = explicit;
  return explicit.length === 1 && scamControlIndexes(button).size === 1 && available(button) ? button : null;
 }
 if (index === 5) return null;
 if(compactPanel&&scopes.includes(compactPanel)){
  const buttons=compactControlGroup(compactPanel);
  if(buttons.length===5)return available(buttons[index])?buttons[index]:null;
 }

 // The native icons vary by scam type. Their position is reliable in a complete group.
 const positional = new Set();
 for (const scope of scopes) {
  const elements = [...scope.querySelectorAll(scamResponse)].filter(button=>!scamOpensResponses(button));
  const siblings = new Map();
  for (const button of elements) {
   if (!button.parentElement) continue;
   if (!siblings.has(button.parentElement)) siblings.set(button.parentElement, []);
   siblings.get(button.parentElement).push(button);
  }
  const complete = [...siblings.values()].filter(group => group.length === names.length && group.some(visible));
  const individuallyWrapped = siblings.size === names.length && elements.length === names.length && elements.every(visible);
  const layouts = complete.length ? complete : individuallyWrapped ? [elements] : [];
  for (const buttons of layouts) {
   if (buttons.some((button, position) => [...scamControlIndexes(button)].some(value => value !== position))) continue;
   if (visible(buttons[index])) positional.add(buttons[index]);
  }
  if(!layouts.length)for(const button of nestedScamChoice(scope,index))positional.add(button);
 }
 const [button] = positional;
 return positional.size === 1 && available(button) ? button : null;
}
function syncHighlights(previous,next){for(const e of previous.keys())if(!next.has(e)){e.classList.remove('ach-recommend');e.removeAttribute?.('data-ach-next');}for(const e of next.keys()){if(!e.classList.contains('ach-recommend'))e.classList.add('ach-recommend');if(e.getAttribute('data-ach-next')!=='1')e.setAttribute?.('data-ach-next','1');}return next;}
function scamInteger(v){return typeof v==='string'&&/^\d+$/.test(v.trim())&&Number.isSafeInteger(Number(v))?Number(v):v;}
function parseTargets(data,previous=[]){const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;return raw.filter(x=>x&&typeof x==='object'&&typeof x.email==='string'&&x.email.includes('@')).slice(0,200).map(x=>{const t={subID:x.subID??x.id,email:x.email,scamMethod:String(x.scamMethod??''),pip:scamInteger(x.pip??(x.new&&goodBoard(x.bar)?0:undefined)),bar:goodBoard(x.bar)?x.bar.map(norm):null,multiplierUsed:scamInteger(x.multiplierUsed??0),expire:scamInteger(x.expire),turns:scamInteger(x.turns??0),temptationAttempt:scamInteger(x.temptationAttempt),sensitivityAttempt:scamInteger(x.sensitivityAttempt),hesitationAttempt:scamInteger(x.hesitationAttempt),concernAttempt:scamInteger(x.concernAttempt)};const matches=x.new?[]:previous.filter(old=>sameTarget(old,t));return observeTarget(matches.length===1?matches[0]:null,t);});}
function targetForCard(card, items) {
 const addresses = new Set(items.map(t => norm(t.email)));
 const emails = new Set(String(card.innerText ?? card.textContent ?? '').toLowerCase().match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/g) || []);
 const candidates = [card, ...card.querySelectorAll('[class*=email___], span, div, p, a[href^=mailto], [aria-label], [aria-labelledby], [aria-describedby], [title]')];
 for (const element of candidates) {
  if (element !== card && !visible(element)) continue;
  const refs = scamReferences(element, 'aria-labelledby', 'aria-describedby');
  const labels = [element.getAttribute?.('title'), element.getAttribute?.('aria-label'),
   ...refs.map(id => element.ownerDocument?.getElementById(id)?.textContent),
   element.getAttribute?.('href')?.match(/^mailto:([^?]+)/i)?.[1]];
  if (!element.children?.length) labels.push(element.textContent);
  for (const label of labels) {
   const email = norm(label).replace(/^e-?mail:\s*/, '');
   if (addresses.has(email)) emails.add(email);
  }
 }
 const ids = new Set(['data-sub-id', 'data-target-id'].map(attribute => card.getAttribute?.(attribute)).filter(id => /^\d+$/.test(id || '')));
 if (ids.size > 1) return null;
 const matchingEmails = items.filter(t => t.email && emails.has(norm(t.email)));
 if (new Set(matchingEmails.map(t => norm(t.email))).size > 1) return null;
 const matches = ids.size ? items.filter(t => ids.has(String(t.subID)) && (!matchingEmails.length || matchingEmails.includes(t))) : matchingEmails;
 return matches.length === 1 ? matches[0] : null;
}
function preservePartialTargets(data,previous){
 const parsed=parseTargets(data,previous);if(parsed===null)return null;
 const raw=data.DB.crimesByType.targets;
 return parsed.map(t=>{const candidates=previous.filter(o=>o.subID!=null&&t.subID!=null&&String(o.subID)===String(t.subID)&&norm(o.email)===norm(t.email));const old=candidates.length===1?candidates[0]:null;
 const x=raw.find(r=>r&&String(r.subID??r.id)===String(t.subID)&&norm(r.email)===norm(t.email));
 if(!old||!x||x.new||achOwn(x,'bar')||!old.bar)return t;
 for(const k of ['pip','turns','multiplierUsed','expire','scamMethod','temptationAttempt','sensitivityAttempt','hesitationAttempt','concernAttempt'])if(achOwn(x,k)&&x[k]!==old[k])return t;
 return old;
 });
}
function mergeScamUpdate(data,previous){
 const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;if(!raw.length)return [];
 const byId=new Map(previous.filter(t=>t.subID!=null).map(t=>[String(t.subID),t]));
 const result=new Map(previous.map(t=>[String(t.subID??t.email),t]));
 for(const x of raw){if(!x||typeof x!=='object')continue;const id=x.subID??x.id;const old=id!=null?byId.get(String(id)):null;
  if(x.removed===true||x.completed===true||x.expired===true){if(old)result.delete(String(old.subID??old.email));continue;}
  if(!x.email&&!old)continue;
  if(old&&x.email&&norm(x.email)!==norm(old.email))result.delete(String(old.subID??old.email));
  const compatible=old&&(!x.email||norm(x.email)===norm(old.email))&&!x.new;
  const v={...x,email:x.email??old?.email,subID:id??old?.subID};
  if(compatible){for(const k of ['scamMethod','pip','turns','multiplierUsed','expire','temptationAttempt','sensitivityAttempt','hesitationAttempt','concernAttempt'])if(!achOwn(v,k))v[k]=old[k];
   if(!achOwn(v,'bar')){const changed=['pip','turns','multiplierUsed','expire','scamMethod','temptationAttempt','sensitivityAttempt','hesitationAttempt','concernAttempt'].some(k=>v[k]!==old[k]);if(!changed){result.set(String(id??v.email),old);continue;}}
  }
  // Native initial board may omit pip; only default when no prior movement is reported.
  if(goodBoard(v.bar)&&v.pip==null&&scamInteger(v.turns??0)===0&&scamInteger(v.multiplierUsed??0)===0)v.pip=0;
  const t=parseTargets({DB:{crimesByType:{targets:[v]}}},compatible?[old]:[])?.[0];if(t)result.set(String(id??v.email),t);
 }
 return [...result.values()].slice(-200);
}
function scammingPayload(data,type){return String(type)==='12'||(!type&&Array.isArray(data?.DB?.crimesByType?.targets)&&data.DB.crimesByType.targets.some(t=>t&&Object.prototype.hasOwnProperty.call(tiers,methodKey(t.scamMethod))));}

// Torn Arson's native inventory labels and job requirements. The guide's counts are starter estimates.
const arsonFuels = {
 gasoline: ['Gasoline', 'liquid'], diesel: ['Diesel', 'liquid'], kerosene: ['Kerosene', 'liquid'],
 'potassium nitrate': ['Potassium Nitrate', 'solid'], 'magnesium shavings': ['Magnesium Shavings', 'solid'], thermite: ['Thermite', 'solid'],
 'oxygen tank': ['Oxygen Tank', 'gas'], 'methane tank': ['Methane Tank', 'gas'], 'hydrogen tank': ['Hydrogen Tank', 'gas'],
};
const arsonMotives = new Set(['vendetta','business','emotional','intimidation','cover-up','criminal','superstition','ideological','redevelopment','fraud']);
// Documented in-game requirements: https://www.torn.com/forums.php?p=threads&t=16510947
// Cottage / Dead Giveaway: https://www.torn.com/forums.php?p=threads&t=16454726&start=1100
// In-game suspicion deltas for the low-suspicion materials and lighter shown
// in the supplied chart. Use the budget only with a visible numeric reading.
const arsonLowKeys=new Map([['kerosene',3],['methane tank',-3],['oxygen tank',1],['potassium nitrate',3],['hydrogen tank',1]]);
const arsonLowRequirement=x=>/\binsurance\b|\baccidental cause\b/.test(x);
const arsonHighRequirement=x=>/highly suspicious|high.suspicion|suspicious fire/.test(x);
const arsonEvidenceRequirement=/\bplant (?:evidence|item)\b/;
const arsonSpecialRequirement=x=>arsonLowRequirement(x)||arsonHighRequirement(x)||arsonEvidenceRequirement.test(x)||/high.visibility|specific accelerant|accelerant requested|accelerant required/.test(x);
const visibleArsonFuels=new Set(['diesel','magnesium shavings']);
// Starter priorities from the supplied Torn guide. Require both location and story
// so a normal job at the same location retains its own requirements.
const arsonGuideStarters=new Map([
 ['barn|the bolted horse',['oxygen tank']],
 ['gas station|blown to high heaven',['oxygen tank']],
 ['pest control hub|bugging me',['oxygen tank']],
 ['bookies|improving the odds',['diesel','magnesium shavings']],
 ['clock tower|cooking time',['diesel','magnesium shavings']],
 ['firework store|sky high prices',['gasoline','potassium nitrate']]
]);
// Documented Torn forum recipes with a defined starter mix. Use a recipe
// only when every remaining item is available for this exact job and stage.
const arsonGuideRecipes=new Map([
 ['bordello|hell fire',{fuels:['gasoline','gasoline','gasoline']}],
 ['firework store|sky high prices',{fuels:['gasoline','potassium nitrate'],evidence:true,stoke:'potassium nitrate'}],
 ['pest control hub|bugging me',{fuels:['oxygen tank','oxygen tank'],stoke:'oxygen tank'}],
 ['homeless camp|bummed out',{fuels:['kerosene','kerosene','kerosene']}],
 ['fire station|stop, drop and lol',{fuels:['kerosene','thermite','kerosene','thermite','kerosene'],igniter:'flamethrower'}]
]);
function knownArsonRequirements(text,existing=[]){
 const label=norm(text),result=new Set(existing.map(norm));
 if(/\bcottage\s*dead giveaway\b/.test(label)){result.add('accidental cause requested');result.add('insurance claim required');}
 return [...result];
}
// Combine only explicitly labelled native requirements. Unknown codes are not guessed.
function arsonRequestProfile(target,visibleRequirements=[]){
 const result=new Set(visibleRequirements.map(x=>norm(x).replace(/^(?:job )?(?:requirements?|requests?|objectives?)\s*:\s*/, '')).filter(Boolean));let unread=0;
 const add=value=>{if(typeof value==='string'&&norm(value)&&!/^\d+$/.test(norm(value))){for(const line of value.split(/[;\n]+/)){const label=norm(line).replace(/^(?:job )?(?:requirements?|requests?|objectives?)\s*:\s*/, '');if(label&&!/^(?:none|no (?:requests|requirements|objectives))$/.test(label))result.add(label);}return;}
 if(value&&typeof value==='object'&&!Array.isArray(value)){const label=[value.label,value.text,value.title,value.name,value.description].find(v=>typeof v==='string'&&norm(v));if(label){add(label);for(const extra of [value.description,value.text,value.label])if(typeof extra==='string'&&extra!==label&&/^(?:insurance|accidental cause|high(?:ly)? suspicious|high suspicion|high visibility|total destruction|plant evidence|specific (?:accelerant|fuel)|damage range|minimum damage|maximum damage|(?:less|more) than|at (?:least|most)|between \d)/i.test(extra.trim()))add(extra);return;}}unread++;};
 for(const key of ['requirements','requests','objectives']){const value=target?.[key];if(value==null)continue;if(Array.isArray(value))value.forEach(add);else add(value);}
 return {requirements:knownArsonRequirements((target?.title||'')+' '+(target?.story||''),[...result]),unread};
}
function arsonBuildingProfile(target,domAreas=null,labels=[]){
 const rating=(key)=>{const v=target?.[key];const n=typeof v==='string'&&/^[1-5]$/.test(v)?Number(v):v;return Number.isInteger(n)&&n>=1&&n<=5?n:null;};
 const sizes=new Set([domAreas,...['areas','areaCount','numberOfAreas'].map(rating)].filter(n=>Number.isInteger(n)&&n>=1&&n<=5));
 const readRating=key=>{const values=new Set([rating(key),...labels.map(x=>norm(x).match(new RegExp('^'+key+'\\s*:\\s*([1-5])(?:\\s*/\\s*5)?$'))?.[1]).filter(Boolean).map(Number)].filter(n=>n!==null));return values.size===1?[...values][0]:null;};
 return {areas:sizes.size===1?[...sizes][0]:null,conflict:sizes.size>1,flammability:readRating('flammability'),rurality:readRating('rurality')};
}
function parseArsonFuel(text) {
 const match = norm(text).match(/^(.+?)\s+(\d+(?:[, ]\d{3})*)\s+owned(?:[ ,]+(recommended|requested))?$/);
 if (!match || !Object.prototype.hasOwnProperty.call(arsonFuels, match[1])) return null;
 const owned = Number(match[2].replace(/[, ]/g, ''));
 if (!Number.isSafeInteger(owned) || owned <= 0) return null;
 const [name, kind] = arsonFuels[match[1]];
 return {key:match[1], name, kind, owned, flag:match[3]};
}
function chooseArsonFuel(fuels, {requirements = [], stage, igniteReady, areas} = {}) {
 const conditions = requirements.map(norm);
 if (stage === 'place' && igniteReady && !conditions.length) return null;
 const lowSuspicion = conditions.some(arsonLowRequirement);
 const suspicious = conditions.some(text => /highly suspicious|high.suspicion/.test(text));
 const highVisibility = conditions.some(text => /high.visibility/.test(text));
 const total = conditions.some(text => /total destruction/.test(text));
 const capped = conditions.some(text => /maximum damage|damage range|less than|under \d/.test(text));
 const specific = conditions.filter(text => /accelerant/.test(text));
 const categories = specific.map(text => /\bliquids?\b/.test(text) ? 'liquid' : /\bsolids?\b/.test(text) ? 'solid' : /\b(?:gaseous|gases|gas)\b/.test(text) ? 'gas' : null);
 const options = fuels.filter(fuel => (!lowSuspicion||arsonLowKeys.has(fuel.key)) && categories.every(category => category ? fuel.kind === category : Boolean(fuel.flag)));
 if (!options.length || (lowSuspicion && suspicious)) return null;

 let priority;
 if (lowSuspicion) priority = stage === 'stoke' ? ['oxygen tank','methane tank','potassium nitrate','kerosene'] : ['kerosene','methane tank','hydrogen tank','oxygen tank','potassium nitrate'];
 else if (highVisibility) priority = ['diesel','magnesium shavings'];
 else if (suspicious) priority = stage === 'stoke' ? ['magnesium shavings','gasoline'] : ['gasoline','magnesium shavings'];
 else if (stage === 'stoke') priority = ['oxygen tank','potassium nitrate','diesel','hydrogen tank'];
 else if (stage === 'place') priority = ['gasoline','diesel','kerosene','hydrogen tank','methane tank','oxygen tank','potassium nitrate'];
 else priority = [];

 const preferred = flag => options.find(fuel => fuel.flag === flag);
 const fallback = priority.map(key => options.find(fuel => fuel.key === key)).find(Boolean);
 // A marked native material takes precedence. With a known type restriction, any remaining option fits it.
 let fuel = preferred('requested') || preferred('recommended');
 if (!fuel && (!capped || stage !== 'stoke')) {
  fuel = fallback || (categories.length && categories.every(Boolean) ? options[0] : undefined);
 }
 if (!fuel) return null;

 let starterTotal = null;
 if (stage === 'place' && !capped) {
  if (total && conditions.length === 1 && fuel.kind === 'liquid' && Number.isInteger(areas) && areas >= 1 && areas <= 5) {
   starterTotal = Math.min(5, areas + 1);
  } else if (!conditions.length && fuel.kind === 'liquid') {
   starterTotal = 1;
  }
 }
 return {fuel, starterTotal};
}

// Advisory ranking of native game inventory; no real-world fire model.
const materialIds={'172':'gasoline','1264':'potassium nitrate','1219':'oxygen tank','1457':'kerosene','1458':'diesel','1459':'hydrogen tank','1460':'methane tank','1461':'thermite','1462':'magnesium shavings','544':'lighter','742':'molotov cocktail','255':'flamethrower','1466':'windproof lighter','1235':'blanket','833':'sand','1463':'fire extinguisher'};
// Native Arson responses describe actions as objects and materials as item IDs.
function arsonNativeActions(actions){
 return new Set((Array.isArray(actions)?actions:[]).map(action=>Number(action?.crimeID??action)).filter(id=>id>=331&&id<=334&&Number.isInteger(id)));
}
function arsonNativeMaterials(ids){
 return new Set((Array.isArray(ids)?ids:[]).map(id=>materialIds[id?.itemID??id?.itemId??id]).filter(Boolean));
}
function arsonNativeStock(entries){
 const stock=new Map();
 if(!Array.isArray(entries))return null;
 for(const entry of entries){
  const key=materialIds[entry?.itemID];
  const count=entry?.total;
  const value=typeof count==='string'&&/^\d+$/.test(count)?Number(count):count;
  if(key&&Number.isSafeInteger(value)&&value>=0)stock.set(key,value);
 }
 return stock;
}
// Only observe native game requests; never issue a request.
function arsonAttempt(input,init,base){try{const u=new URL(typeof input==='string'?input:input?.url??String(input),base),b=init?.body,f=typeof b?.get==='function'?b:typeof b==='string'?new URLSearchParams(b):null;const get=k=>u.searchParams.get(k)??f?.get(k);const id=get('value1'),key=materialIds[get('value2')];return get('step')==='attempt'&&get('typeID')==='13'&&get('crimeID')==='331'&&/^\d+$/.test(id||'')&&arsonFuels[key]?{id,key}:null;}catch{return null;}}
function arsonMaterialAttempt(input,init,base){
 const placement=arsonAttempt(input,init,base);if(placement)return placement;
 try{const u=new URL(typeof input==='string'?input:input?.url??String(input),base),b=init?.body,f=typeof b?.get==='function'?b:typeof b==='string'?new URLSearchParams(b):null;
 const get=k=>u.searchParams.get(k)??f?.get(k),id=get('value1'),action=get('crimeID');
 return get('step')==='attempt'&&get('typeID')==='13'&&['332','333','334'].includes(action)&&/^\d+$/.test(id||'')?{id,action}:null;}catch{return null;}
}
function recordArsonPlacement(ledger,attempt,data){if(!attempt||!arsonFuels[attempt.key]||norm(data?.DB?.outcome?.result)!=='success')return false;const old=ledger.get(attempt.id)||{};ledger.set(attempt.id,{...old,[attempt.key]:(old[attempt.key]||0)+1});return true;}
function mergeArsonResponse(previous,ledger,attempt,data){
 recordArsonPlacement(ledger,attempt,data);
 const raw=data?.DB?.crimesByType?.targets;
 if(attempt?.action){previous=previous.map(t=>{if(String(t.subID)!==attempt.id)return t;const next={...t,achAwaitingFireData:true};delete next.flamesPrefetch;return next;});if(!Array.isArray(raw))return previous;}
 if(!Array.isArray(raw))return null;
 const partial=!!attempt||raw.some(t=>typeof t?.title!=='string'||typeof t?.story!=='string');
 const merged=partial?previous.slice():[];
 for(const row of raw){if(!row||typeof row!=='object')continue;const id=row.subID==null?null:String(row.subID);const old=id===null?null:previous.find(t=>String(t.subID)===id);const t={...old,...row};if(achOwn(row,'flamesPrefetch'))delete t.achAwaitingFireData;if(attempt&&id===attempt.id){if(!achOwn(row,'placements'))delete t.placements;if(!achOwn(row,'placedMaterials'))delete t.placedMaterials;}if(typeof t.title!=='string'||typeof t.story!=='string')continue;const pos=id===null?-1:merged.findIndex(x=>String(x.subID)===id);if(pos>=0)merged[pos]=t;else merged.push(t);if(id!==null&&(achOwn(row,'placements')||achOwn(row,'placedMaterials')))ledger.set(id,{...arsonConfirmed(row).placements});}
 if(!raw.length&&!partial)ledger.clear();while(ledger.size>200)ledger.delete(ledger.keys().next().value);
 return merged.slice(0,200);
}
const materialAliases = {'saltpetre':'potassium nitrate','magnesium':'magnesium shavings','oxygen':'oxygen tank','methane':'methane tank','hydrogen':'hydrogen tank','molotov':'molotov cocktail','fire blanket':'blanket'};
const igniters=['windproof lighter','lighter','molotov cocktail','flamethrower'];
const dampeners=['fire extinguisher','sand','blanket'];
const arsonMaterialNames=[...Object.keys(arsonFuels),...Object.keys(materialAliases),...igniters,...dampeners].sort((a,b)=>b.length-a.length);
const arsonMaterialKind=key=>arsonFuels[key]?.[1]||(igniters.includes(key)?'igniter':dampeners.includes(key)?'damper':null);
const arsonMaterialName=label=>arsonMaterialNames.find(key=>label===key||label.startsWith(key+' ')||label.startsWith(key+':'));
function parseArsonMaterial(label){
 const m=norm(label).match(/^(.+?)\s+(\d+(?:[, ]\d{3})*)\s+owned(?:[ ,]+(recommended|requested))?$/);
 if(!m)return null;
 const key=materialAliases[m[1]]||m[1], owned=Number(m[2].replace(/[, ]/g,''));
 if(!Number.isSafeInteger(owned))return null;
 const kind=arsonMaterialKind(key);
 return kind?{key,kind,owned,flag:m[3]}:null;
}
function nativeMaterial(button,wrap=button){
 const nodes=[button,wrap,...wrap.querySelectorAll('img[alt],[aria-label],[title],[data-item-name],[data-item-id],[src],[style]')];
 const labels=[...nodes.flatMap(e=>['data-item-name','aria-label','title','alt'].map(name=>e.getAttribute(name))),button.textContent].map(norm).filter(Boolean);
 const itemKeys=new Set(nodes.flatMap(e=>[e.getAttribute('data-item-id'),String(e.getAttribute('src')||e.getAttribute('style')||'').match(/\/items\/(\d+)\//)?.[1]]).map(id=>materialIds[id]).filter(Boolean));
 const named=labels.map(label=>({label,name:arsonMaterialName(label)})).filter(x=>x.name);
 const nameKeys=new Set(named.map(({name})=>materialAliases[name]||name));
 if(itemKeys.size>1||nameKeys.size>1)return null;
 const key=[...itemKeys][0]||[...nameKeys][0];
 if(!key||nameKeys.size&&!nameKeys.has(key))return null;
 const explicitCounts=new Set(), fallbackCounts=new Set();
 for(const {label,name} of named){
  const tail=label.slice(name.length);
  const amount=tail.match(/^[:\s]*[×x]?\s*(\d[\d, ]*)\s*(?:owned|available|left)\b/)?.[1]||tail.match(/^[:\s]*[×x]?\s*(\d[\d, ]*)\s*$/)?.[1];
  if(amount){const n=Number(amount.replace(/[, ]/g,''));if(Number.isSafeInteger(n))explicitCounts.add(n);}
 }
 const raw=norm(button.textContent).match(/^(\d[\d,]*)$/)?.[1];
 if(raw){const n=Number(raw.replace(/,/g,''));if(Number.isSafeInteger(n))fallbackCounts.add(n);}
 const stock=explicitCounts.size?explicitCounts:fallbackCounts;
 const flags=[...labels,...nodes.map(e=>norm(e.getAttribute('data-item-flag')))];
 const flag=flags.some(x=>/\brequested\b/.test(x))?'requested':flags.some(x=>/\brecommended\b/.test(x))?'recommended':undefined;
 const phaseBlocked=labels.some(label=>/\b(?:igniting|dampening|stoking|spreading|placing) is unavailable at this stage\b/.test(label));
 const locked=labels.some(label=>/\b(?:locked|not unlocked|unavailable item)\b/.test(label));
 return {key,kind:arsonMaterialKind(key),owned:stock.size===1?[...stock][0]:0,stockKnown:stock.size>0,flag,locked,...(phaseBlocked?{phaseBlocked:true}:{})};
}
function arsonActionName(label){return norm(label).match(/^(place|stoke|ignite|dampen)(?:\s+(?:starter fuel|accelerant|fuel|(?:the )?fire))?\s*(?:(?:[·:|–-]?\s*\d+(?:\s*nerve)?)|\(\d+(?:\s*nerve)?\))?$/)?.[1]||null;}
// After ignition, red means hold/no recommended material action, not guaranteed success.
const arsonDamageRequirement=/total destruction|damage range|minimum damage|maximum damage|more than|less than|at least|at most|over \d|under \d|between \d/;
function arsonDamageBounds(conditions,explicitCap,explicitFloor){
 conditions=conditions.map(norm);
 const range=conditions.map(x=>x.match(/(?:damage range|between)[^\d]*(\d+(?:\.\d+)?)\s*%?\s*(?:-|–|—|and|to)\s*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean);
 const floors=conditions.map(x=>x.match(/(?:minimum(?: damage)?|more than|at least|over)[^\d]*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean).map(m=>Number(m[1]));
 const caps=conditions.map(x=>x.match(/(?:maximum(?: damage)?|less than|under|at most)[^\d]*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean).map(m=>Number(m[1]));
 for(const m of range){floors.push(Number(m[1]));caps.push(Number(m[2]));}
 if(Number.isFinite(explicitCap))caps.push(explicitCap);
 if(Number.isFinite(explicitFloor))floors.push(explicitFloor);
 if(conditions.some(x=>/total destruction/.test(x)))floors.push(100);
 const cap=caps.length?Math.min(...caps):null, floor=floors.length?Math.max(...floors):null;
 const floorExclusive=floor!==null&&conditions.some(x=>Number(x.match(/(?:more than|over)[^\d]*(\d+(?:\.\d+)?)\s*%/)?.[1])===floor);
 const capExclusive=cap!==null&&conditions.some(x=>Number(x.match(/(?:less than|under)[^\d]*(\d+(?:\.\d+)?)\s*%/)?.[1])===cap);
 const unresolved=conditions.some(x=>/damage range|between \d/.test(x))&&!range.length||conditions.some(x=>/minimum damage|more than|at least|over \d/.test(x))&&!floors.length||conditions.some(x=>/maximum damage|less than|at most|under \d/.test(x))&&!caps.length||[cap,floor].some(x=>x!==null&&(x<0||x>100))||cap!==null&&floor!==null&&(floor>cap||floor===cap&&(floorExclusive||capExclusive))||floor===100&&floorExclusive||cap===0&&capExclusive;
 return {cap,floor,unresolved,floorExclusive,capExclusive};
}
function arsonFireDecision(job,bounds){
 const {cap,floor,unresolved,floorExclusive,capExclusive}=bounds;
 const current=job.currentDamage;
 const forecast=Number.isFinite(job.projectedDamage)?Math.max(job.projectedDamage,Number.isFinite(current)?current:0):null;
 const below=value=>floor!==null&&(value<floor||floorExclusive&&value===floor);
 const above=value=>cap!==null&&(value>cap||capExclusive&&value===cap);
 if(job.fireActive===false||job.redIntensity===true||job.respondersArrived===true)return 'hold';
 if(job.respondersClose===true)return 'wait responders';
 if(!Number.isFinite(forecast)||unresolved)return 'unknown';
 if(Number.isFinite(current)&&above(current))return 'hold';
 if(above(forecast)){
  if(floor!==null&&(!Number.isFinite(current)||below(current)))return 'uncertain damper';
  if(job.fireActive===true)return job.highMomentum===true?'wait momentum':'damper';
 }
 if(job.forecastComplete!==true||job.fireActive!==true)return 'unknown';
 if(below(forecast))return job.highMomentum===true?'wait momentum':'fuel';
 return 'hold';
}
function arsonFuelRestriction(conditions,fuels){
 const restrictions=conditions.filter(x=>/\b(?:accelerants?|fuels?)\b/.test(x));
 const kind=new Set(), exact=new Set();
 for(const label of restrictions){
  const category=label.match(/\b(liquids?|solids?|gaseous|gases|gas)\b/)?.[1];
  if(category)kind.add(category.startsWith('gas')?'gas':category.replace(/s$/,''));
  const detail=label.match(/\b(?:accelerant|fuel)\s*(?::|[–—(-]|=|must be|only)\s*(.+)$/)?.[1];
  const material=detail&&arsonMaterialName(detail.replace(/\)\s*$/,''));
  const key=materialAliases[material]||material;
  if(arsonFuels[key])exact.add(key);
 }
 const requiresDetails=restrictions.length>0&&kind.size===0&&exact.size===0;
 const requested=new Set(fuels.filter(x=>x.flag==='requested').map(x=>x.key));
 return {
  unresolved:requiresDetails&&requested.size===0,
  matches:(x,placed=false)=>[...kind].every(k=>k===x.kind)&&[...exact].every(k=>k===x.key)&&(!requiresDetails||(placed?requested.has(x.key):x.flag==='requested'))
 };
}
// Guide-informed advisory planner for Torn's game state only. No action submission.
function arsonPlanContext(items,job){
 const conditions=(job.requirements||[]).map(norm);
 const bounds=arsonDamageBounds(conditions,job.damageCap,job.damageFloor);
 const guideKey=`${norm(job.title)}|${norm(job.story)}`;
 const recipe=arsonGuideRecipes.get(guideKey);
 const low=conditions.some(arsonLowRequirement), insurance=conditions.some(x=>/\binsurance\b/.test(x));
 const high=conditions.some(arsonHighRequirement), visibility=conditions.some(x=>/high.visibility/.test(x));
 const evidence=recipe?.evidence===true||conditions.some(x=>arsonEvidenceRequirement.test(x));
 const fuels=items.filter(x=>arsonFuels[x.key]);
 const restriction=arsonFuelRestriction(conditions,fuels);
 const stocked=items.filter(x=>Number.isFinite(x.owned)&&x.owned>0&&!x.locked&&!x.phaseBlocked);
 const allowed=job.nativeAllowed, suitable=job.nativeSuitable;
 const nativeApplies=!!allowed?.size;
 const available=stocked.filter(x=>!nativeApplies||allowed.has(x.key));
 const placements=Object.entries(job.placements||{}).filter(([k,n])=>arsonFuels[k]&&Number.isSafeInteger(n)&&n>0);
 const count=placements.reduce((a,[,n])=>a+n,0);
 const hasLiquid=placements.some(([k])=>arsonFuels[k][1]==='liquid');
 const visibleCount=placements.filter(([k])=>visibleArsonFuels.has(k)).reduce((a,[,n])=>a+n,0);
 const areas=Number.isInteger(job.areas)&&job.areas>=1&&job.areas<=5?job.areas:null;
 const capped=bounds.cap!==null;
 const budget=insurance&&Number.isFinite(job.suspicion)&&areas?3*areas:null;
 const fits=(delta,reserve=0)=>budget===null||Math.max(0,job.suspicion+delta)+reserve<=budget;
 const compatible=(x,placed=false)=>restriction.matches(x,placed)&&(!low||arsonLowKeys.has(x.key));
 const unknown=job.unreadRequests>0||job.buildingConflict===true||bounds.unresolved||restriction.unresolved||low&&high||visibility&&low||placements.some(([key])=>!compatible({key,kind:arsonFuels[key][1]},true))||conditions.some(c=>!arsonDamageRequirement.test(c)&&!arsonSpecialRequirement(c)&&!/\b(?:fuels?|accelerants?)\b/.test(c));
 // An unlocked ignition tool can be phase-blocked before the first placement. Use
 // it to plan the starter mix, then recheck availability before recommending it.
 const hasPlannedIgniter=key=>items.some(x=>x.key===key&&x.owned>0&&!x.locked&&
  (!x.phaseBlocked||count===0&&!job.igniteReady)&&(!nativeApplies||allowed.has(x.key)||![...allowed].some(k=>arsonMaterialKind(k)==='igniter')));
 return {bounds,recipe,guideKey,low,insurance,high,visibility,evidence,fuels,stocked,available,allowed,suitable,nativeApplies,placements,count,hasLiquid,visibleCount,areas,capped,budget,fits,compatible,unknown,hasPlannedIgniter};
}
function arsonPlanSupport(ctx,job,kind,preferred){
 const {low,capped,visibility,allowed,stocked,available,nativeApplies,suitable,fits}=ctx;
 const actionReady=kind==='damper'?job.dampenReady:job.igniteReady||job.igniteOnly||job.fuelReady;
 const pool=actionReady&&nativeApplies&&![...allowed].some(k=>arsonMaterialKind(k)===kind)?stocked:available;
 const order=kind==='damper'?dampeners:visibility&&ctx.visibleCount<4&&!low&&!capped?['flamethrower']:igniters;
 const eligible=x=>x.kind===kind&&order.includes(x.key)&&(kind==='damper'||(!(low||capped)||['windproof lighter','lighter'].includes(x.key))&&fits(1));
 return pool.filter(eligible).sort((a,b)=>{
  const picker=job.pickerKeys?Number(job.pickerKeys.has(b.key))-Number(job.pickerKeys.has(a.key)):0;
  // Dampener safety priority is not overridden by an unrelated native flag.
  const native=x=>kind==='igniter'&&!visibility&&!low&&!capped&&(x.flag==='requested'||suitable?.has(x.key))?order.length:0;
  return Number(b.key===preferred)-Number(a.key===preferred)||picker||native(b)-native(a)||order.indexOf(a.key)-order.indexOf(b.key);
 })[0];
}
function arsonFuelOptions(ctx,stage){
 const {low,high,visibility,capped,available,compatible,fits,hasLiquid,placements}=ctx;
 const solidAlready=placements.some(([k])=>arsonFuels[k][1]==='solid');
 const choices=available.filter(x=>arsonFuels[x.key]&&compatible(x)&&
  (!visibility||visibleArsonFuels.has(x.key))&&(!high||['gasoline','magnesium shavings'].includes(x.key))&&
  fits(arsonLowKeys.get(x.key)??0,stage==='place'&&low?1:0)&&
  !(capped&&stage==='stoke'&&!['potassium nitrate','kerosene'].includes(x.key))&&
  !(stage==='place'&&visibility&&x.kind==='solid'&&solidAlready&&!hasLiquid));
 const requested=choices.filter(x=>x.flag==='requested');
 if(requested.length)return requested;
 // Once an unpaired solid is down, pair it with liquid when the request permits.
 if(stage==='place'&&solidAlready&&!hasLiquid&&choices.some(x=>x.kind==='liquid'))return choices.filter(x=>x.kind==='liquid');
 return choices;
}
function arsonPlanFuel(ctx,job,stage,pool=arsonFuelOptions(ctx,stage)){
 const {low,insurance,high,visibility,capped,areas,suitable}=ctx;
 let order;
 if(low)order=stage==='stoke'&&ctx.budget!==null&&job.suspicion+3>=ctx.budget?['methane tank','oxygen tank','potassium nitrate','kerosene','hydrogen tank']:insurance&&stage==='place'?['kerosene','oxygen tank','potassium nitrate','methane tank','hydrogen tank']:['oxygen tank','potassium nitrate','kerosene','methane tank','hydrogen tank'];
 else if(visibility)order=['diesel','magnesium shavings'];
 else if(high)order=stage==='stoke'?['magnesium shavings','gasoline']:['gasoline','magnesium shavings'];
 else if(stage==='stoke')order=capped||areas&&areas<=3?['potassium nitrate','kerosene','oxygen tank','diesel']:['oxygen tank','potassium nitrate','diesel','hydrogen tank','thermite','kerosene','methane tank','magnesium shavings','gasoline'];
 else if(capped)order=['oxygen tank','potassium nitrate','kerosene','diesel','gasoline'];
 else order=['diesel','gasoline','kerosene','hydrogen tank','oxygen tank','methane tank','potassium nitrate','magnesium shavings','thermite'];
 const named=!low&&!visibility&&!high&&!capped?(stage==='place'?arsonGuideStarters.get(ctx.guideKey):ctx.recipe?.stoke?[ctx.recipe.stoke]:null):null;
 if(named)order=[...named,...order.filter(k=>!named.includes(k))];
 const score=x=>{
  const native=stage==='place'&&(suitable?.has(x.key)||x.flag==='recommended')?70:0;
  const objective=low||high||visibility||capped;
  const rank=order.includes(x.key)?order.length-order.indexOf(x.key):0;
  const nativeSolid=stage==='place'&&!objective&&suitable?.has(x.key)&&x.key==='potassium nitrate'?40:0;
  // Objective-specific preferences win over generic suitable flags, while explicit restrictions remain hard filters.
  return (objective?0:native)+(named?.includes(x.key)?100:0)+rank*10+nativeSolid+(stage==='stoke'&&areas>=4&&x.kind==='gas'?4:0);
 };
 return pool.sort((a,b)=>{
  const picker=job.pickerKeys?Number(job.pickerKeys.has(b.key))-Number(job.pickerKeys.has(a.key)):0;
  return picker||score(b)-score(a)||a.key.localeCompare(b.key);
 })[0];
}
function arsonRecipePlan(ctx,job,options,explicit){
 const recipe=ctx.recipe;
 if(!recipe||explicit!==null||ctx.visibility||ctx.capped||ctx.high||ctx.evidence&&job.evidencePlaced!==true)return null;
 const placed=new Map(ctx.placements);
 const remaining=recipe.fuels.filter(key=>{
  const count=placed.get(key)||0;
  if(!count)return true;
  if(count===1)placed.delete(key);
  else placed.set(key,count-1);
  return false;
 });
 if(placed.size)return null;
 // Once Place is no longer offered, use the native stage. An incomplete
 // optional recipe must never deadlock the picker.
 if(job.igniteOnly&&remaining.length)return null;
 const quantities=new Map();
 for(const key of remaining)quantities.set(key,(quantities.get(key)||0)+1);
 const item=options.find(x=>x.key===remaining[0]);
 if(![...quantities].every(([key,n])=>options.some(x=>x.key===key&&x.owned>=n)))return null;
 if(recipe.igniter&&!ctx.hasPlannedIgniter(recipe.igniter))return null;
 // Material order can reduce suspicion late. Respect the entire recipe's
 // known budget before committing a first recommendation.
 let suspicion=job.suspicion;
 if(ctx.budget!==null)for(const key of remaining){
  suspicion=Math.max(0,suspicion+(arsonLowKeys.get(key)??0));
  if(suspicion+1>ctx.budget)return null;
 }
 return {starter:recipe.fuels.length,item,igniter:recipe.igniter};
}
function rankArson(items,job={}){
 const ctx=arsonPlanContext(items,job), {bounds,low,visibility,evidence,fuels,count,hasLiquid,visibleCount,areas,unknown}=ctx;
 const marks=new Map(), stoking=job.stage==='stoke';
 let starter=null,ready=false;
 const result=(decision,reason,extra={})=>({marks,starter,count,ready,decision,reason,...extra});
 const allRed=()=>{for(const x of items)marks.set(x.key,'red');};
 const fuelRed=()=>{for(const x of fuels)marks.set(x.key,'red');};
 const select=(item)=>{if(item)marks.set(item.key,'green');};
 if(!['place','stoke'].includes(job.stage)||job.jobMatched===false)return result('unknown','job or stage not confirmed');
 if(unknown||visibility&&(ctx.high||ctx.capped)){allRed();return result('unknown','check conflicting or incomplete job requests');}
 if(evidence&&job.evidencePlaced===false){allRed();return result('evidence','complete native evidence request first');}
 if(job.awaitingFireData){allRed();return result('waiting for fresh fire data',undefined,{postIgnition:true});}
 if(stoking){
  allRed();
  let decision=arsonFireDecision(job,bounds);
  if(job.highMomentum===true&&decision==='damper')decision='wait momentum';
  if(decision==='hold'&&(low||ctx.high||visibility||evidence)&&job.fireActive!==false&&!job.redIntensity&&!job.respondersArrived)decision='unknown';
  if(decision==='fuel'&&bounds.floor!==null&&bounds.cap!==null&&bounds.cap-bounds.floor<=10)decision='unknown';
  let chosen;
  if(decision==='damper')chosen=arsonPlanSupport(ctx,job,'damper');
  if(decision==='fuel')chosen=arsonPlanFuel(ctx,job,'stoke');
  select(chosen);
  return result(decision,(['fuel','damper'].includes(decision)&&!chosen)?'no eligible stocked material for current stage':undefined,{postIgnition:true,damp:decision==='damper',supportKind:decision==='damper'?'damper':undefined});
 }
 const explicit=Number.isSafeInteger(job.requiredFuelCount)&&job.requiredFuelCount>0?job.requiredFuelCount:null;
 const visibilityGoal=visibility?(ctx.hasPlannedIgniter('flamethrower')?3:4):0;
 const options=arsonFuelOptions(ctx,'place');
 const recipe=arsonRecipePlan(ctx,job,options,explicit);
 const liquidOptions=options.filter(x=>x.kind==='liquid');
 const stocks=new Map();
 for(const x of liquidOptions)stocks.set(x.key,Math.max(stocks.get(x.key)||0,Math.floor(x.owned)));
 const liquidLeft=[...stocks.values()].reduce((sum,n)=>sum+n,0);
 const mandatoryDamage=bounds.floor!==null&&bounds.floor>0;
 // Guide-based coverage, not a forecast: up to one liquid per area for total
 // destruction, or a small preparation for other uncapped minimum-damage jobs.
 // Let the live fire forecast decide on any further fuel after ignition.
 const damagePlan=!low&&!ctx.capped&&!visibility&&mandatoryDamage&&areas?
  Math.max(1,Math.min(areas,bounds.floor===100?5:2,count+liquidLeft)):1;
 const nativeReady=job.igniteOnly===true||job.fuelReady===true&&count>0;
 const estimate=nativeReady&&(!recipe||job.igniteOnly)?Math.max(1,count):recipe?.starter??damagePlan;
 starter=Math.max(explicit??estimate,visibilityGoal);
 const canSupportSolid=!hasLiquid&&ctx.placements.some(([k])=>arsonFuels[k][1]==='solid')&&liquidOptions.length>0;
 if(explicit===null&&canSupportSolid&&!nativeReady)starter=Math.max(starter,2);
 const evidenceOk=!evidence||job.evidencePlaced===true;
 const quantityMet=explicit===null?(count>=starter||nativeReady&&!recipe):count>=explicit;
 const visibilityMet=visibleCount>=visibilityGoal;
 ready=quantityMet&&visibilityMet&&evidenceOk&&(!low&&!ctx.capped||job.igniteReady===true||nativeReady||explicit!==null);
 fuelRed();
 if(ready){
  for(const x of items.filter(x=>x.kind==='igniter'))marks.set(x.key,'red');
  const chosen=arsonPlanSupport(ctx,job,'igniter',recipe?.igniter);
  select(chosen);
  return result('ignite',chosen?(mandatoryDamage?'check damage against the live forecast after ignition':undefined):'no eligible stocked igniter',{supportKind:'igniter'});
 }
 if(!evidenceOk&&(job.igniteOnly||count>=starter))return result('evidence','confirm planted evidence before ignition');
 if(job.igniteOnly)return result('hold',!quantityMet?'native starter quantity not met':'confirmed visible starter count not met');
 const insuranceExtra=job.placeOnly&&low&&!ctx.capped&&!evidence&&ctx.budget!==null&&explicit===null;
 const limit=Math.max(starter,insuranceExtra?2:0,visibility?5:0);
 if(count>=limit||count>=5&&explicit===null)return result('hold','starter limit reached; check ignition or requests');
 const pool=explicit===null&&damagePlan>1&&liquidOptions.length?liquidOptions:options;
 const chosen=recipe?.item||arsonPlanFuel(ctx,job,'place',pool);
 select(chosen);
 const remaining=Math.max(1,starter-count,visibilityGoal-visibleCount);
 const basis=recipe?'guide recipe':explicit!==null?'native starter quantity':visibility?'visibility plan':'starter plan';
 return result(chosen?'fuel':'unknown',chosen?`${basis}: ${remaining} ${remaining===1?'placement':'placements'} remaining`:'no eligible stocked fuel for all confirmed requests');
}
function parseArsonTargets(data){const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;return raw.filter(t=>typeof t?.title==='string'&&typeof t?.story==='string').slice(0,200);}
function arsonTargetForJob(job,targets){
 const id=job.getAttribute?.('data-sub-id')||job.getAttribute?.('data-target-id');
 if(/^\d+$/.test(id||'')){
  const matches=targets.filter(t=>String(t.subID)===id);
  return matches.length===1?matches[0]:null;
 }
 const lines=String(job.innerText??job.textContent??'').split(/\n/).map(norm);
 const scenario=job.querySelector?.('[class*=scenario___]');
 const titleStory=job.querySelector?.('[class*=titleAndScenario]');
 const flat=norm(job.innerText??job.textContent??'');
 const matches=targets.filter(t=>flat.includes(norm(t.title+' '+t.story))||flat.includes(norm(t.title+t.story))||titleStory&&[norm(t.title+t.story),norm(t.title+' '+t.story)].includes(norm(titleStory.textContent))||lines.includes(norm(t.title))&&lines.includes(norm(t.story))||scenario&&norm(scenario.textContent)===norm(t.story)&&norm(scenario.previousElementSibling?.textContent)===norm(t.title));
 if(matches.length===1)return matches[0];
 if(matches.length||!job.querySelectorAll)return null;
 // Compact rows omit the scenario text. Require an exact full native title and
 // a unique response target, not a truncated label or a substring of a job name.
 const titleNodes=[...job.querySelectorAll('[class*=title___],[class*=jobTitle],[data-job-title],span,div,p,strong,[title],[aria-label]')].filter(e=>visible(e)&&(!e.children.length||e.matches('[class*=title___],[class*=jobTitle],[data-job-title],[title],[aria-label]')));
 const titles=new Set(titleNodes.flatMap(e=>[e.getAttribute('data-job-title'),e.getAttribute('title'),e.getAttribute('aria-label'),e.textContent].map(norm).filter(Boolean)));
 const compact=targets.filter(t=>titles.has(norm(t.title)));
 return compact.length===1?compact[0]:null;
}
function arsonConfirmed(target){
 const placements={};
 // Only explicit authoritative placement counts, never clicks or stock differences.
 const raw=target?.placedMaterials??target?.placements;
 if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [name,n] of Object.entries(raw)){const k=materialIds[name]||materialAliases[norm(name)]||norm(name),count=typeof n==='string'&&/^\d+$/.test(n)?Number(n):n;if(arsonFuels[k]&&Number.isSafeInteger(count)&&count>=0)placements[k]=count;}
 if(Array.isArray(raw))for(const entry of raw){const name=norm(entry?.name??entry?.material),k=materialIds[entry?.itemID??entry?.itemId??name]||materialAliases[name]||name,rawCount=entry?.count??entry?.quantity,n=typeof rawCount==='string'&&/^\d+$/.test(rawCount)?Number(rawCount):rawCount;if(arsonFuels[k]&&Number.isSafeInteger(n)&&n>=0)placements[k]=n;}
 const samples=Array.isArray(target?.flamesPrefetch)?target.flamesPrefetch.filter(x=>validNum(x?.time)&&validNum(x?.damage)&&x.damage>=0&&x.damage<=100):[];
 samples.sort((a,b)=>a.time-b.time);
 return {placements,requiredFuelCount:Number.isSafeInteger(target?.requiredFuelCount)&&target.requiredFuelCount>0?target.requiredFuelCount:null,fuelReady:target?.fuelReady===true,projectedDamage:samples.length?Math.max(...samples.map(x=>x.damage)):null,fireActive:samples.length&&typeof samples[0].stopped==='boolean'?!samples[0].stopped:undefined,currentDamage:samples.length?samples[0].damage:null,forecastComplete:samples.length>1&&samples[samples.length-1].stopped===true};
}
// Persistent origin-local progress; fresh native data must confirm each saved target/job.
const progressKey='BFTD_ACH_progress_v1';
function readProgress(storage,now=Date.now()){
 try{const d=JSON.parse(storage?.getItem(progressKey)||'null');if(d?.schema===1&&d.scams&&d.arson&&typeof d.scams==='object'&&!Array.isArray(d.scams)&&typeof d.arson==='object'&&!Array.isArray(d.arson))return pruneProgress(d,now);}catch{}
 return null;
}
function loadProgress(storage,now=Date.now()){return readProgress(storage,now)||{schema:1,scams:{},arson:{}};}
function pruneProgress(d,now=Date.now()){
 const clean=(records,valid)=>Object.fromEntries(Object.entries(records).filter(([id,r])=>/^\d+$/.test(id)&&r&&Number.isFinite(r.saved)&&r.saved<=now&&now-r.saved<7*86400000&&valid(r)).sort((a,b)=>b[1].saved-a[1].saved).slice(0,200));
 return {schema:1,scams:clean(d.scams,r=>goodBoard(r.snapshot?.bar)&&r.snapshot.expire>now/1000),arson:clean(d.arson,r=>typeof r.title==='string'&&typeof r.story==='string'&&r.placements&&(!r.expire||r.expire>now/1000))};
}
function persistProgress(storage,d){try{if(!storage)return false;storage.setItem(progressKey,JSON.stringify(pruneProgress(d)));return true;}catch{return false;}}
// Migrate session records, retaining the newest valid record per target.
// Save only changed records, so a separate tab's unrelated jobs are not erased.
function openProgressStore(primary,legacy){
 const existing=readProgress(primary),old=readProgress(legacy);
 let data=existing||loadProgress(null),mode='memory';
 // A session may hold newer records after a quota or storage write failure.
 if(old)for(const group of ['scams','arson'])for(const [id,row] of Object.entries(old[group]))if(!data[group][id]||row.saved>data[group][id].saved)data[group][id]=row;
 data=pruneProgress(data);
 if(persistProgress(primary,data))mode='persistent';
 else if(persistProgress(legacy,data))mode='session';
 if(mode==='persistent'&&old){try{legacy?.removeItem(progressKey);}catch{}}
 let last=JSON.parse(JSON.stringify(data));
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return {data,get mode(){return mode;},save(next){
  next=pruneProgress(next);
  const disk=readProgress(primary)||loadProgress(null);
  for(const group of ['scams','arson']){
   for(const id of Object.keys(last[group]))if(!achOwn(next[group],id)&&equal(disk[group][id],last[group][id]))delete disk[group][id];
   for(const [id,row] of Object.entries(next[group]))if(!equal(row,last[group][id])&&(!disk[group][id]||equal(disk[group][id],last[group][id])||row.saved>=disk[group][id].saved))disk[group][id]=row;
  }
  // Recover after an earlier write failure or a cleared key, without discarding the live history.
  if(mode!=='persistent'||!readProgress(primary))for(const group of ['scams','arson'])for(const [id,row] of Object.entries(next[group]))if(!disk[group][id]||row.saved>=disk[group][id].saved)disk[group][id]=row;
  if(persistProgress(primary,disk)){mode='persistent';try{legacy?.removeItem(progressKey);}catch{}}
  else mode=persistProgress(legacy,next)?'session':'memory';
  last=JSON.parse(JSON.stringify(next));
 }};
}
function rememberScam(d,t,now=Date.now()){
 const id=String(t.subID);if(!/^\d+$/.test(id))return t;
 if(!goodBoard(t.bar)||!validNum(t.expire)||t.expire<=now/1000){if(validNum(t.expire)&&t.expire<=now/1000)delete d.scams[id];return t;}
 const r=d.scams[id],old=r?.snapshot,compatible=sameTarget(old,t);
 const restored=compatible?observeTarget(old,t):t;
 const history=compatible&&Array.isArray(r.history)?r.history.slice(-99):[];
 const changed=!compatible||old.turns!==t.turns||old.pip!==t.pip||old.multiplierUsed!==t.multiplierUsed||JSON.stringify(old.bar)!==JSON.stringify(t.bar)||eventMask(old)!==eventMask(t);
 if(changed){
  let response=null;
  if(compatible&&t.turns-old.turns<=1){
   const freshEvents=eventMask(restored)&~eventMask(old);
   if(t.pip===old.pip&&t.multiplierUsed>old.multiplierUsed)response='Accelerate';
   else if(freshEvents&bit('concern'))response='Concern resolved';
   else if(freshEvents&bit('hesitation'))response='Hesitation resolved';
   else if(t.turns-old.turns===1&&old.pip!==t.pip&&!freshEvents){
    const options=ranges(t.scamMethod,old.multiplierUsed??0)||[];
    const matches=options.map((range,i)=>[range,i]).filter(([range])=>{for(let d=range[0];d<=range[1];d++){const land=clamp(old.pip+d,0,49);if(land===t.pip&&destination(old.bar,land)===land)return true;}return false;});
    if(matches.length===1)response=names[matches[0][1]];
   }
  }
  history.push({turns:t.turns,pip:t.pip,multiplierUsed:t.multiplierUsed,events:eventMask(restored),inferredResponse:response,at:now});
 }
 d.scams[id]={saved:now,snapshot:restored,history};return restored;
}
function arsonProgressIdentity(t){return t?.subID!=null&&/^\d+$/.test(String(t.subID))&&typeof t.title==='string'&&typeof t.story==='string'?String(t.subID):null;}
function restoreArsonProgress(d,ledger,t,now=Date.now()){
 const id=arsonProgressIdentity(t);if(id===null)return;
 const r=d.arson[id],expire=Number(t.expire??t.expires??0)||0;
 if(!r||r.title!==t.title||r.story!==t.story||(r.expire&&expire&&r.expire!==expire)||now-r.saved>=7*86400000||r.expire&&r.expire<=now/1000||t.new===true){if(r){delete d.arson[id];ledger.delete(id);}return;}
 if(achOwn(t,'placements')||achOwn(t,'placedMaterials'))return;
 if(!ledger.has(id))ledger.set(id,{...arsonConfirmed({placements:r.placements}).placements});
}
function rememberArson(d,ledger,t,now=Date.now(),observed=null,authoritative=false){
 const id=arsonProgressIdentity(t);if(id===null)return;
 if(t.completed===true||t.removed===true||t.expired===true){delete d.arson[id];ledger.delete(id);return;}
 const expire=Number(t.expire??t.expires??0)||0;if(expire&&expire<=now/1000){delete d.arson[id];return;}
 const counts=ledger.get(id);const previous=d.arson[id];
 const compatible=previous&&previous.title===t.title&&previous.story===t.story&&(!previous.expire||!expire||previous.expire===expire);
 if(!counts&&!observed&&!compatible)return;
 const placements={};
 for(const source of [!authoritative&&compatible?previous.placements:null,counts,observed])if(source)for(const [key,n] of Object.entries(arsonConfirmed({placements:source}).placements))placements[key]=Math.max(placements[key]||0,n);
 d.arson[id]={title:t.title,story:t.story,expire:expire||compatible&&previous.expire||0,saved:now,placements};
}
function syncArson(previous,next){for(const e of previous.keys())if(!next.has(e))e.removeAttribute('data-ach-arson');for(const [e,c] of next)if(e.getAttribute('data-ach-arson')!==c)e.setAttribute('data-ach-arson',c);return next;}
// Local, schema-versioned research history. Only allowlisted game observations
// cross the storage boundary. Request identifiers are installation-scoped hashes.
const crimeJournalKey='BFTD_ACH_crime_history_v1';
const journalCrimes=new Set(['scamming','arson','pickpocketing']);
const journalCrime=value=>typeof value==='string'&&(journalCrimes.has(value)||/^crime-[1-9]\d{0,3}$/.test(value));
const journalBoardCells=new Set(['neutral','low','medium','high','temptation','concern','sensitivity','hesitation','fail']);
const journalMaterials=new Set([
 'gasoline','diesel','kerosene','potassium nitrate','magnesium shavings','thermite',
 'oxygen tank','methane tank','hydrogen tank','lighter','windproof lighter',
 'molotov cocktail','flamethrower','blanket','sand','fire extinguisher'
]);
const journalTextFields=[
 'title','story','job','method','scamMethod','target','targetType','build','activity',
 'stage','material','decision','reason','action','colour','color','confidence',
 'recommendation','skillSource','source'
];
const journalNumberFields=[
 'typeId','crimeId','actionId','materialId','pip','position','turns','stack','multiplierUsed','skill','crimeSkill',
 'arsonSkill','nerve','nerveCost','nerveSpent','accuracy','areas','flammability','rurality',
 'suspicion','respondersSeconds','requiredFuelCount','damage','currentDamage','projectedDamage',
 'damageFloor','damageCap','index','boosts','follow','highPayout','mediumPayout','completion',
 'red','soft','pathRisk','hazardRisk','expectedSteps','maxSteps','starter','count'
];
const journalBoolFields=[
 'evidencePlaced','plantEvidenceReady','fuelReady','fireActive','forecastComplete',
 'highMomentum','redIntensity','respondersNear','respondersArrived','igniteReady',
 'igniteOnly','dampenReady','stokeReady','locked','fallback','alternateForecast',
 'critical','estimated','available','damp'
];
function journalLabel(value, max=140){
 if(typeof value!=='string')return undefined;
 const text=value.trim().replace(/\s+/g,' ');
 // Labels come from the game's finite vocabularies or visible job metadata.
 if(!text||text.length>max||/[@\p{Cc}]|https?:\/\/|\b(?:api[ -]?key|authorization|access token)\b/iu.test(text))return undefined;
 return text;
}
function journalCount(value){
 if(typeof value==='string'&&/^\d{1,12}$/.test(value))value=Number(value);
 return Number.isSafeInteger(value)&&value>=0?value:undefined;
}
function journalFingerprint(value){
 // A keyed namespace prevents stable cross-export identifiers across installs.
 // This checksum is for record linkage, not for cryptographic authentication.
 let h=14695981039346656037n;
 for(let i=0;i<value.length;i++)h=BigInt.asUintN(64,(h^BigInt(value.charCodeAt(i)))*1099511628211n);
 return h.toString(16).padStart(16,'0');
}
function journalObservation(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
 const result={};
 for(const key of journalTextFields){
  const text=journalLabel(value[key]);
  if(text!==undefined)result[key]=text;
 }
 for(const key of journalNumberFields){
  const number=value[key];
  if(Number.isFinite(number)&&Math.abs(number)<=1e12)result[key]=number;
 }
 for(const key of journalBoolFields)if(typeof value[key]==='boolean')result[key]=value[key];
 if(Array.isArray(value.bar)&&value.bar.length===50&&value.bar.every(cell=>journalBoardCells.has(cell)))result.bar=value.bar.slice();
 for(const key of ['requirements','nativeAllowed','nativeSuitable']){
  if(!Array.isArray(value[key]))continue;
  const labels=value[key].slice(0,30).map(item=>journalLabel(item)).filter(Boolean);
  if(labels.length)result[key]=labels;
 }
 if(Array.isArray(value.availableActions)){
  const actions=value.availableActions.slice(0,24).map(journalCount).filter(id=>id!==undefined&&id<=10000);
  if(actions.length)result.availableActions=actions;
 }
 for(const group of ['placements','stock']){
  const input=value[group];
  if(!input||typeof input!=='object'||Array.isArray(input))continue;
  const materials={};
  for(const key of journalMaterials){
   const amount=journalCount(input[key]);
   if(amount!==undefined&&amount<=1000000)materials[key]=amount;
  }
  if(Object.keys(materials).length)result[group]=materials;
 }
 return Object.keys(result).length?result:undefined;
}
function journalReward(value){
 if(Number.isFinite(value)&&value>=0&&value<=1e12)return value;
 if(!value||typeof value!=='object'||Array.isArray(value))return undefined;
 const result={};
 for(const key of ['money','cash','experience','crimeExperience','skillGain','points']){
  if(Number.isFinite(value[key])&&value[key]>=0&&value[key]<=1e12)result[key]=value[key];
 }
 if(Array.isArray(value.items)){
  const items=[];
  for(const entry of value.items.slice(0,20)){
   const itemId=journalCount(entry?.itemId??entry?.itemID??entry?.id);
   const quantity=journalCount(entry?.quantity??entry?.count??entry?.amount);
   if(itemId>0&&itemId<=1000000&&quantity>0&&quantity<=1000000)items.push({itemId,quantity});
  }
  if(items.length)result.items=items;
 }
 return Object.keys(result).length?result:undefined;
}
function journalAction(id,input,at){
 const action=journalLabel(input.action,56);
 const outcome=journalLabel(input.outcome,56);
 if(!action||!outcome)return null;
 const record={id,at,action,outcome};
 for(const key of ['before','after','recommendation']){
  const state=journalObservation(input[key]);
  if(state!==undefined)record[key]=state;
 }
 const reward=journalReward(input.reward);
 if(reward!==undefined)record.reward=reward;
 return record;
}
function journalStoredState(raw){
 try{
  const doc=JSON.parse(raw||'null');
  if(doc?.schema!==1||typeof doc.salt!=='string'||!/^[a-f0-9]{16,64}$/.test(doc.salt)||!Array.isArray(doc.records))return null;
  const records=[];
  const ids=new Set();
  for(const record of doc.records.slice(0,8000)){
   if(!record||!journalCrime(record.crime)||typeof record.id!=='string'||!/^[a-f0-9]{16}$/.test(record.id)||ids.has(record.id)||!Array.isArray(record.actions))continue;
   const actions=[];
   const eventIds=new Set();
   for(const entry of record.actions.slice(0,6000)){
    if(!entry||typeof entry.id!=='string'||!/^[a-f0-9]{16}$/.test(entry.id)||eventIds.has(entry.id)||!Number.isSafeInteger(entry.at)||entry.at<=0)continue;
    const action=journalAction(entry.id,entry,entry.at);
    if(action){actions.push(action);eventIds.add(entry.id);}
   }
   if(!actions.length)continue;
   ids.add(record.id);
   actions.sort((a,b)=>a.at-b.at);
   const completedAt=Number.isSafeInteger(record.completedAt)&&record.completedAt>0?record.completedAt:null;
   const clean={id:record.id,crime:record.crime,completed:completedAt!==null,completedAt,actions};
   const info=journalObservation(record.info);
   if(info)clean.info=info;
   records.push(clean);
  }
  return {schema:1,salt:doc.salt,dropped:journalCount(doc.dropped)??0,records};
 }catch{return null;}
}
function journalSalt(){
 try{
  const bytes=globalThis.crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map(value=>value.toString(16).padStart(2,'0')).join('');
 }catch{return journalFingerprint(String(Date.now())+':'+String(Math.random()));}
}
function openCrimeJournal(storage,{scope,now=Date.now,maxActions=6000,maxChars=1500000}={}){
 const scopeKey=typeof scope==='string'||Number.isSafeInteger(scope)?':'+journalFingerprint(String(scope)):'';
 const key=crimeJournalKey+scopeKey;
 let state={schema:1,salt:journalSalt(),dropped:0,records:[]};
 let loaded=false,cachedRaw,dirty=false,mode='memory';
 const sync=()=>{
  if(!storage)return;
  let raw;
  try{raw=storage.getItem(key);}catch{return;}
  if(loaded&&raw===cachedRaw)return;
  const disk=journalStoredState(raw);
  loaded=true;cachedRaw=raw;
  if(!disk)return;
  if(!dirty){state=disk;mode='persistent';return;}
  const combined=new Map(disk.records.map(record=>[record.id,record]));
  for(const memory of state.records){
   const remote=combined.get(memory.id);
   if(!remote){combined.set(memory.id,memory);continue;}
   const events=new Map(remote.actions.map(event=>[event.id,event]));
   for(const event of memory.actions)events.set(event.id,event);
   const completedAt=remote.completedAt??memory.completedAt;
   combined.set(memory.id,{...remote,info:{...remote.info,...memory.info},completed:completedAt!==null,completedAt,
    actions:[...events.values()].sort((a,b)=>a.at-b.at)});
  }
  state={...disk,dropped:Math.max(disk.dropped,state.dropped),records:[...combined.values()]};
 };
 const summarize=()=>({
  mode,count:state.records.length,completed:state.records.filter(record=>record.completed).length,
  actions:state.records.reduce((sum,record)=>sum+record.actions.length,0),dropped:state.dropped
 });
 const prepare=()=>{
  let size=summarize().actions;
  let changed=false;
  if(size<=maxActions){
   const raw=JSON.stringify(state);
   if(raw.length<=maxChars)return raw;
  }
  state.records.sort((a,b)=>Number(b.completed)-Number(a.completed)||a.actions.at(-1).at-b.actions.at(-1).at);
  let raw=JSON.stringify(state);
  while(state.records.length&&(size>maxActions||raw.length>maxChars)){
   const oldest=state.records.shift();
   size-=oldest.actions.length;state.dropped+=oldest.actions.length;
   changed=true;
   raw=JSON.stringify(state);
  }
  dirty=dirty||changed;
  return raw;
 };
 const save=()=>{
  const raw=prepare();
  if(!storage)return;
  try{storage.setItem(key,raw);cachedRaw=raw;loaded=true;dirty=false;mode='persistent';}
  catch{mode='memory';}
 };
 sync();
 return {
  record(input){
   if(!input||!journalCrime(input.crime)||typeof input.caseKey!=='string'||!input.caseKey||input.caseKey.length>512||
      typeof input.eventKey!=='string'||!input.eventKey||input.eventKey.length>512)return false;
   sync();
   const id=journalFingerprint(state.salt+':'+input.crime+':'+input.caseKey);
   const eventId=journalFingerprint(state.salt+':'+id+':'+input.eventKey);
   const at=Number.isSafeInteger(input.at)&&input.at>0?input.at:now();
   if(!Number.isSafeInteger(at)||at<=0)return false;
   const action=journalAction(eventId,input,at);
   if(!action)return false;
   let record=state.records.find(entry=>entry.id===id);
   if(record?.actions.some(entry=>entry.id===eventId))return false;
   if(!record){record={id,crime:input.crime,completed:false,completedAt:null,actions:[]};state.records.push(record);}
   const observed=journalObservation(input.info);
   if(observed)record.info={...record.info,...observed};
   record.actions.push(action);
   if(record.actions.length>1&&record.actions.at(-2).at>at)record.actions.sort((a,b)=>a.at-b.at);
   if(input.completed===true&&!record.completed){record.completed=true;record.completedAt=at;}
   dirty=true;save();
   return true;
  },
  status(){sync();return summarize();},
  exportData(){
   sync();
   // Export copies so callers cannot alter the live store and internal keying
   // is never included. IDs allow repeated exports to be merged offline.
   const records=JSON.parse(JSON.stringify(state.records.slice().sort((a,b)=>a.actions[0].at-b.actions[0].at)));
   return {format:'ACH crime history',schema:1,exportedAt:now(),storage:mode,droppedActions:state.dropped,records};
  }
 };
}
// Read Torn's numbered accessibility labels when the matching response lacks a board.
// The screen-reader guide documents one-based tile numbers and the current-state label:
// https://www.torn.com/forums.php?a=0&b=0&f=61&p=threads&t=16418382
function scamReadAccessibleBoard(labels) {
 const tiles = Array(50).fill(null);
 const positions = new Set();
 const segments = /\b(?:(current state)\s+)?(neutral|(?:low|medium|high)\s+reward|temptation|sensitivity|concern|hesitation|(?:critical\s+)?fail(?:ure)?)\s+(\d+(?:\s*(?:through|to|and|[,\u2013\u2014-])\s*\d+|\s+\d+)*)(?:\s+at\s+(\d+))?/g;
 for (const raw of labels) {
  for (const [,current,kind,numberList,at] of norm(raw).matchAll(segments)) {
   const cell = kind.includes('fail') ? 'fail' : kind.replace(/\s+reward$/, '');
   const indices = [];
   for (const [,first,last] of numberList.matchAll(/(\d+)(?:\s*(?:through|to|[\u2013\u2014-])\s*(\d+))?/g)) {
    const start = Number(first), end = Number(last ?? first);
    if (start < 1 || end > 50 || end < start) return null;
    for (let i = start; i <= end; i++) {
     if (tiles[i-1] !== null && tiles[i-1] !== cell) return null;
     indices.push(i);
     tiles[i-1] = cell;
    }
   }
   if (current && at !== undefined) {
    const pos = Number(at);
    if (!indices.includes(pos)) return null;
    positions.add(pos-1);
   } else if (current && indices.length === 1) {
    positions.add(indices[0]-1);
   }
  }
 }
 return positions.size === 1 && !tiles.includes(null) ? {bar:tiles,pip:[...positions][0]} : null;
}
function scamTargetFromBoard(card, prior=null) {
 if (goodBoard(prior?.bar) && Number.isInteger(prior.pip) && prior.pip >= 0 && prior.pip < 50) return null;
 if (!card?.querySelectorAll) return null;
 const selector = '[aria-label],[aria-labelledby],[aria-describedby],[title],[data-scam-method],[data-multiplier-used],[data-turns],[class*="cell___"],[class*="srOnly"],[class*="screenReader"],.sr-only';
 const labels = [], metadata = [], methods = new Set(), stacks = new Set(), turns = new Set();
 const addNumber = (set, value, max) => {
  if (/^\d+$/.test(value ?? '') && Number(value) <= max) set.add(Number(value));
 };
 for (const element of [card,...card.querySelectorAll(selector)]) {
  if (element.closest('[hidden], [aria-hidden="true"]')) continue;
  const sem = [element.getAttribute('aria-label'), element.getAttribute('title')];
  const tokens = [element.getAttribute('aria-labelledby'),element.getAttribute('aria-describedby')].filter(Boolean).join(' ').split(/\s+/);
  for (const token of tokens) {
   if (!token) continue;
   const ref = element.ownerDocument?.getElementById(token);
   if (ref && card.contains(ref)) sem.push(ref.textContent);
  }
  // Response previews describe possible landings, never the actual board.
  if (!element.closest('button,[role="button"],[role="option"]')) {
   for (const label of sem) if (label && !/\blands? between\b/i.test(label)) labels.push(label);
   if (element.matches('[class*="cell___"],[class*="srOnly"],[class*="screenReader"],.sr-only') &&
       !element.querySelector('[class*="cell___"],[class*="srOnly"],[class*="screenReader"],.sr-only')) labels.push(element.textContent);
  }
  metadata.push(...sem.filter(Boolean));
  const method = methodKey(element.getAttribute('data-scam-method'));
  if (achOwn(tiers,method)) methods.add(method);
  addNumber(stacks,element.getAttribute('data-multiplier-used'),5);
  addNumber(turns,element.getAttribute('data-turns'),200);
 }
 // Hashed frontend classes vary, but a leaf's exact scam type can disambiguate the row.
 for (const child of card.querySelectorAll('span,small,strong,b')) {
  if (child.children.length || child.closest('button,[role="button"],[hidden],[aria-hidden="true"]')) continue;
  const value = norm(child.textContent), method = methodKey(value);
  if (achOwn(tiers,method) && (!prior || methodKey(prior.scamMethod) === method || / scam$/.test(value))) methods.add(method);
 }
 for (const raw of metadata) {
  if (!raw) continue;
  const text = norm(raw);
  const method = methodKey(text.match(/\b(delivery|family|prize|charity|tech support|vacation|tax|advance[-\u2013\u2014 ]fee|job|romance|investment)\s+scam\b/)?.[1]);
  if (achOwn(tiers,method)) methods.add(method);
  addNumber(stacks,text.match(/^(?:acceleration|boost) stacks?\s*:\s*(\d+)$/)?.[1],5);
  addNumber(turns,text.match(/^(?:responses sent|turns)\s*:\s*(\d+)$/)?.[1],200);
 }
 const board = scamReadAccessibleBoard(labels);
 if (!board || stacks.size > 1 || methods.size > 1 || turns.size > 1) return null;
 const cardId = card.getAttribute('data-sub-id') ?? card.getAttribute('data-target-id');
 if (cardId && prior?.subID != null && cardId !== String(prior.subID)) return null;
 const method = [...methods][0] || methodKey(prior?.scamMethod);
 if (!achOwn(tiers,method) || prior?.scamMethod && methodKey(prior.scamMethod) !== method) return null;
 const currentTurn = [...turns][0];
 // An unchanged pip alone cannot confirm the stack: boosts do not move it.
 const matchingTurn = currentTurn !== undefined && currentTurn === prior?.turns && board.pip === prior?.pip;
 const stack = [...stacks][0] ?? (matchingTurn ? prior?.multiplierUsed : currentTurn === 0 && board.pip === 0 ? 0 : undefined);
 if (!Number.isInteger(stack) || stack < 0 || stack > 5) return null;
 return {...board,scamMethod:method,multiplierUsed:stack,turns:currentTurn,
  subID:cardId && /^\d+$/.test(cardId) ? cardId : prior?.subID,expire:prior?.expire,source:'visible'};
}
if(typeof module==='object'&&module.exports){module.exports={scamTargetFromBoard,scamReadAccessibleBoard,scamNextMoves,scamSafeMovement,getScamGoal,setScamGoal,scamSkillRate,openCrimeJournal,crimeHistoryRequest,crimeHistoryResult,solve,scamAdvice,dpScam,dpSuspicionAt,ranges,morale,remaining,requestInfo,destination,suspicion,forecastGrowth,projectedBar,landingStats,methodKey,eventMask,observeTarget,griftEligible,meritInfo,clearZone,concernScenarios,sameTarget,nativeAction,syncHighlights,parseTargets,targetForCard,scammingPayload,preservePartialTargets,mergeScamUpdate,parseArsonFuel,chooseArsonFuel,parseArsonMaterial,rankArson,knownArsonRequirements,arsonRequestProfile,arsonBuildingProfile,arsonDamageBounds,parseArsonTargets,arsonTargetForJob,arsonConfirmed,syncArson,nativeMaterial,arsonActionName,arsonAttempt,arsonMaterialAttempt,recordArsonPlacement,mergeArsonResponse,arsonNativeActions,arsonNativeMaterials,arsonNativeStock,loadProgress,pruneProgress,persistProgress,openProgressStore,rememberScam,restoreArsonProgress,rememberArson};return;}
const w=achPage;
let progressStorage,legacyProgressStorage;try{progressStorage=w.localStorage;}catch{}try{legacyProgressStorage=w.sessionStorage;}catch{}
const progressStore=openProgressStore(progressStorage,legacyProgressStorage);
achCrimeJournal=openCrimeJournal(progressStorage);
let progress=progressStore.data;
const saveProgress=()=>{progress=pruneProgress(progress);progressStore.save(progress);};
const counters={requests:0,responses:0,scamResponses:0,scamPageReads:0,arsonResponses:0,skipped:0,errors:0,renders:0,matchedRows:0,inventorySlots:0,arsonJobMatches:0,scamUnmatched:0,scamNoBoard:0,scamNoAdvice:0,scamNoButton:0,scamOpeningRetries:0,scamOccupiedPipRecoveries:0,scamDPStates:0,scamDPCacheHits:0,scamDPLimits:0,scamFallbacks:0,scamDPReasons:{}};
let runtimeError=null;
const mobileLayoutReports=new Map();
let lastScamTap=null;
function reportNode(e){const r=e.getBoundingClientRect();return {tag:e.tagName,classes:String(e.getAttribute('class')||'').split(/\s+/).filter(c=>/^[a-zA-Z_-][a-zA-Z0-9_-]{0,90}$/.test(c)).slice(0,12),role:e.getAttribute('role')||null,disabled:!!e.disabled||e.hasAttribute('disabled')||e.getAttribute('aria-disabled')==='true',hasLabel:e.hasAttribute('aria-label')||e.hasAttribute('title'),width:Math.round(r.width),height:Math.round(r.height),children:e.childElementCount};}
function captureLayoutReport(route,nodes,details){
 mobileLayoutReports.set(route,{route,details,nodes:nodes.slice(0,4).map(e=>({container:reportNode(e),children:[...e.querySelectorAll('*')].filter(visible).slice(0,95).map(reportNode)}))});
}

let state={targets:[]},seq=0,highlighted=new Map(),scamBadges=new Map(),epoch=0,interaction=Date.now(),needsRefresh=false;
let scamChoiceOwners=new Map();
let scamRing=null;
const scamSelections=new Map();
let windowFocused;
let scamMobileOpener=null;
let arsonMarks = new Map(), arsonTargets = [], arsonError=null;
let arsonSelectionCache=new Map(), arsonPlacementLedger=new Map(), arsonStock=new Map(), arsonPendingPlace=null, arsonMobileOpener=null;
const interactionWindow = 60000;
const waiting = new Set();
const pendingArsonActions=new Map();
const arsonActionPending=id=>id!=null&&[...pendingArsonActions.values()].some(x=>x.id===String(id));
function holdArsonPending(advice,id){if(arsonActionPending(id)){for(const [key,color] of advice.marks)if(color==='green')advice.marks.delete(key);advice.reason='waiting for confirmed material action';}return advice;}
const focusWaiters = new Set();
const solutionCache = new Map();
const onCrimes=achCrimes;
const visibleCrimes=()=>achVisible()&&onCrimes();
const active=()=>visibleCrimes()&&achActive();
const recent=()=>Date.now()-interaction<=interactionWindow;
const interacting=()=>active()&&(recent()||achPdaForeground()===true);
const awaitingFocus=()=>!achPageSuspended&&achPdaForeground()!==false&&windowFocused===undefined&&visibleCrimes()&&recent();
const root=()=>[...document.querySelectorAll('.scamming-root, [class*=scammingRoot_]')].find(visible);
const scammingHash=()=>achRoute()==='scamming';
const arsonHash=()=>achRoute()==='arson';
function responseRoute(){
 if(!onCrimes())return null;
 const route=achRoute();
 if(route==='arson')return '13';
 if(route==='scamming'||(!route&&achAtCrimeIndex()))return '12';
 return null;
}
function missedResponse(routeType){
 if(active())return;
 if(routeType==='13'){arsonTargets=[];arsonStock.clear();}
 else needsRefresh=true;
}
function applyCrimeResponse(routeType,type,data,n,attempt){
 if(routeType==='12'){
  const targets=scammingPayload(data,type)?mergeScamUpdate(data,state.targets):null;
  if(targets!==null){
   const raw=data?.DB?.crimesByType?.targets||[];
   for(const row of raw)if(row?.subID!=null&&(row.new||row.removed||row.completed||row.expired))delete progress.scams[String(row.subID)];
   if(!raw.length)progress.scams={};
   const restored=targets.map(t=>rememberScam(progress,t));
   counters.scamResponses++;updateTargets(n,restored);saveProgress();
  }
  return;
 }
 const native=data?.DB?.crimesByType;
 const identifiable=type==='13'||attempt||native?.targets?.some?.(t=>t?.title&&t?.story&&('flamesPrefetch' in t||'placedMaterials' in t||'placements' in t||Array.isArray(t.itemsNeeded)&&Array.isArray(t.availableActions)));
 if(!identifiable)return;
 const stock=arsonNativeStock(native?.availableItems);
 if(stock)arsonStock=stock;
 const raw=native?.targets;
 if(Array.isArray(raw))for(const row of raw){
  const id=arsonProgressIdentity(row);const previous=id===null?null:arsonTargets.find(t=>String(t.subID)===id);
  if(previous&&(previous.title!==row.title||previous.story!==row.story||previous.expire&&row.expire&&previous.expire!==row.expire||row.new===true)){
   arsonPlacementLedger.delete(id);delete progress.arson[id];arsonTargets=arsonTargets.filter(t=>String(t.subID)!==id);
   for(const [key,cached] of arsonSelectionCache)if(String(cached.targetId)===id)arsonSelectionCache.delete(key);
  }
  restoreArsonProgress(progress,arsonPlacementLedger,row);
 }
 const targets=mergeArsonResponse(arsonTargets,arsonPlacementLedger,attempt,data);
 if(targets!==null){counters.arsonResponses++;arsonTargets=targets;}
 if(Array.isArray(raw))for(const row of raw)if(row?.subID!=null&&(row.completed||row.removed||row.expired)){delete progress.arson[String(row.subID)];arsonPlacementLedger.delete(String(row.subID));}
 if(Array.isArray(raw)&&!raw.length&&!attempt)progress.arson={};
 arsonTargets=arsonTargets.filter(t=>!t.completed&&!t.removed&&!t.expired);
 for(const target of arsonTargets){
  const authoritative=Array.isArray(raw)&&raw.some(row=>row?.subID!=null&&String(row.subID)===String(target.subID)&&(achOwn(row,'placements')||achOwn(row,'placedMaterials')));
  if(authoritative)for(const cached of arsonSelectionCache.values())if(String(cached.targetId)===String(target.subID))delete cached.uiPlacements;
  rememberArson(progress,arsonPlacementLedger,target,Date.now(),null,authoritative);
 }
 saveProgress();
}
function waitForFocus() {
 return new Promise(resolve => {
  const finish = () => {
   clearTimeout(timer);
   focusWaiters.delete(finish);
   resolve();
  };
  const timer = setTimeout(finish, Math.max(0, interaction + interactionWindow - Date.now()));
  focusWaiters.add(finish);
 });
}
function releaseFocusWaiters() {
 for (const finish of focusWaiters) finish();
}
function updateTargets(n, targets) {
 // A confirmed Scamming response supersedes older requests even if they settle later.
 for (const older of waiting) if (older <= n) waiting.delete(older);
 if (targets !== null) { needsRefresh = false; state.targets = targets; }
}
const crimeHistoryNames={5:'pickpocketing',12:'scamming',13:'arson'};
const arsonHistoryActions={331:'place',332:'ignite',333:'stoke',334:'dampen'};
const scamHistoryLabels=new Set(['read','strong forward','soft forward','backward','accelerate','capitalize','resolve concern']);
const arsonHistoryLabels=new Set(['inquire','breach','plant evidence','place','ignite','stoke','dampen','collect']);
let scamHistoryRecommendations=new WeakMap();
let crimeHistoryGesture;
const crimeHistorySession=w.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
let crimeHistorySequence=0;

function crimeHistoryActionName(value,labels){
 const label=norm(value).replace(/[-_]+/g,' ').replace(/\s*\(?\d+(?:\s+nerve)?\)?$/,'').trim();
 if(label==='capitalise'||label==='cap')return labels.has('capitalize')?'capitalize':undefined;
 if(label==='plant'&&labels.has('plant evidence'))return 'plant evidence';
 return labels.has(label)?label:undefined;
}
document.addEventListener('click',event=>{
 if(!event.isTrusted||!onCrimes())return;
 const button=event.target?.closest?.('button,[role=button]');
 if(!button)return;
 const route=achRoute();
 if(route!=='scamming'&&route!=='arson')return;
 const row=route==='arson'?arsonJobRow(button):button.closest(scamRows);
 if(!row)return;
 const target=route==='arson'?arsonTargetForJob(row,arsonTargets):targetForCard(row,state.targets);
 const targetId=target?.subID??row.getAttribute('data-sub-id')??row.getAttribute('data-target-id');
 if(targetId==null)return;
 const labels=actionLabel(button);
 const action=labels.map(label=>crimeHistoryActionName(label,route==='arson'?arsonHistoryLabels:scamHistoryLabels)).find(Boolean);
 const selected=route==='scamming'&&labels.some(label=>/^(?:respond|reply|send response)(?:\s|$)/.test(label))?scamSelectionBox(row,null,button):null;
 const indexes=selected&&scamControlIndexes(selected);
 const chosen=action||(indexes?.size===1?norm(names[[...indexes][0]]):undefined);
 if(chosen)crimeHistoryGesture={route,targetId:String(targetId),action:chosen,at:Date.now()};
},true);

function crimeHistoryFindTarget(rows,id){
 if(id===null||!Array.isArray(rows))return null;
 const matches=rows.filter(row=>String(row?.subID??row?.id)===String(id));
 return matches.length===1?matches[0]:null;
}
function crimeHistoryScamState(t){
 if(!t)return {};
 return {method:methodKey(t.scamMethod),pip:scamInteger(t.pip),turns:scamInteger(t.turns),
  multiplierUsed:scamInteger(t.multiplierUsed),bar:goodBoard(t.bar)?t.bar.map(norm):undefined};
}
function crimeHistoryArsonState(t,places){
 if(!t&&!places)return {};
 const native=arsonConfirmed(t);
 return {title:t?.title,story:t?.story,areas:t?.areas??t?.areasAmount??t?.areaCount,
  requirements:t?arsonRequestProfile(t).requirements:undefined,placements:places?{...native.placements,...places}:native.placements,
  currentDamage:native.currentDamage,projectedDamage:native.projectedDamage,fireActive:native.fireActive,
  forecastComplete:native.forecastComplete,requiredFuelCount:native.requiredFuelCount,flammability:t?.flammability,rurality:t?.rurality,suspicion:native.suspicion,
  evidencePlaced:native.evidencePlaced};
}
function crimeHistoryStart(fields){
 const crime=crimeHistoryNames[fields.typeId]||'crime-'+fields.typeId;
 const at=Date.now(),id=fields.targetId;
 const eventKey=crimeHistorySession+':'+(++crimeHistorySequence);
 const multi=id!==null&&(crime==='arson'||crime==='scamming');
 const gesture=crimeHistoryGesture?.route===crime&&crimeHistoryGesture.targetId===String(id)&&at-crimeHistoryGesture.at<2500?crimeHistoryGesture:null;
 if(gesture)crimeHistoryGesture=null;
 let before={},recommendation;
 if(crime==='scamming'){
  const target=crimeHistoryFindTarget(state.targets,id);
  before=crimeHistoryScamState(target);
  const cached=target&&(scamHistoryRecommendations.get(target)||cachedAdvice(target,false));
  if(cached?.index>=0)recommendation={index:cached.index,action:names[cached.index],colour:'green',highPayout:cached.selected?.highPayout,
   completion:cached.selected?.completion,red:cached.selected?.red,soft:cached.selected?.soft,fallback:!!cached.fallback};
 }else if(crime==='arson'){
  before=crimeHistoryArsonState(crimeHistoryFindTarget(arsonTargets,id),arsonPlacementLedger.get(String(id)));
  const cached=[...arsonSelectionCache.values()].filter(entry=>entry.targetId!=null&&String(entry.targetId)===String(id));
  if(cached.length===1){
   const match=cached[0],info=match.lastInfo;
   if(info)before={...before,stage:info.stage,requirements:info.requirements,skill:info.arsonSkill,
    areas:info.areas??before.areas,suspicion:info.suspicion??before.suspicion,currentDamage:info.currentDamage??before.currentDamage};
   if(match.recommendedMaterial)recommendation={material:match.recommendedMaterial,colour:'green',
    starter:match.lastAdvice?.starter,count:match.lastAdvice?.count,decision:match.lastAdvice?.decision};
  }
 }else if(crime==='pickpocketing'){
  const context=achPickHistoryContext?.(id);
  if(context){before=context.state;recommendation=context.recommendation;}
 }
 const material=materialIds[fields.materialId];
 return {...fields,crime,caseKey:multi?'target:'+id:'attempt:'+eventKey,eventKey,at,before,recommendation,material,
  action:crime==='arson'?arsonHistoryActions[fields.crimeId]||gesture?.action:gesture?.action};
}
function crimeHistorySkill(payload){
 const stats=payload?.DB?.currentUserStatistics;
 if(!Array.isArray(stats))return undefined;
 const labelled=stats.find(stat=>norm(stat?.label??stat?.name??stat?.title)==='skill');
 const first=stats[0];
 const n=Number(labelled?.value??(first&&!(first.label??first.name??first.title)?first.value:NaN));
 return Number.isFinite(n)&&n>=1&&n<=100?n:undefined;
}
function crimeHistoryReward(outcome){
 const stated=outcome?.reward;
 const cash=Array.isArray(stated)?undefined:stated?.cash??stated?.money??outcome?.cash??outcome?.money;
 const rawItems=stated?.items??outcome?.items;
 const items=Array.isArray(rawItems)?rawItems.map(item=>({id:scamInteger(item?.itemID??item?.itemId??item?.id),quantity:scamInteger(item?.quantity??item?.count)})):undefined;
 return {cash:scamInteger(cash),items};
}
function crimeHistoryFinish(entry,data){
 if(!entry)return;
 const outcome=crimeHistoryResult(data);
 if(!outcome)return;
 const native=data.DB.outcome;
 const target=crimeHistoryFindTarget(data.DB.crimesByType?.targets,entry.targetId);
 const {crime,crimeId,typeId,before,material,materialId}=entry;
 let after={},action=entry.action;
 if(crime==='scamming'){
  after=crimeHistoryScamState(target);
  action=crimeHistoryActionName(native.action,scamHistoryLabels)||action||
   crimeHistoryActionName(target?.lastAction,scamHistoryLabels);
  if(!action&&!before.bar&&after.bar)action='read';
  if(!action&&Number.isInteger(before.multiplierUsed)&&after.multiplierUsed>before.multiplierUsed)action='accelerate';
 }else if(crime==='arson'){
  after=crimeHistoryArsonState(target);
  action=crimeHistoryActionName(native.action,arsonHistoryLabels)||action;
  if(action==='place'&&material&&outcome==='success'&&!target?.placedMaterials&&!target?.placements){
   const placements=before.placements||{};
   after.placements={...placements,[material]:(placements[material]||0)+1};
  }
 }else if(crime==='pickpocketing'&&target){
  after=achPickHistoryContext?.(entry.targetId,target)?.state||{};
 }
 const completed=entry.targetId===null||crime!=='scamming'&&crime!=='arson'||native.completed===true||target?.completed===true||
  outcome==='success'&&(action==='capitalize'||action==='collect');
 const time=Number(data.DB.time);
 const at=Number.isFinite(time)&&time>=946684800&&time<4102444800?time*1000:entry.at;
 achCrimeJournal.record({crime,caseKey:entry.caseKey,eventKey:entry.eventKey,at,action:action||(crime==='pickpocketing'?'pickpocket':'attempt'),
  outcome,completed,info:{typeId,title:before.title??after.title,story:before.story??after.story,method:before.method||after.method,targetType:before.targetType??after.targetType},
  before:{...before,actionId:crimeId,materialId,material},after:{...after,skill:crimeHistorySkill(data)},
  recommendation:entry.recommendation,reward:crimeHistoryReward(native)});
}
function crimeHistoryDispatch(input,init,info){
 if(!info||!onCrimes())return null;
 const action=crimeHistoryRequest(input,init,location.href);
 if(action)return crimeHistoryStart(action);
 if(init?.body!=null||!input?.body||typeof input.clone!=='function')return null;
 try{
  const copy=input.clone();
  const body=/^multipart\/form-data\b/i.test(copy.headers.get('content-type')||'')?copy.formData():copy.text();
  return body.then(fields=>{
   const request=crimeHistoryRequest(input,{body:fields},location.href);
   return request?crimeHistoryStart(request):null;
  }).catch(()=>null);
 }catch{return null;}
}
const scamManagedResponses=new WeakSet();
const original = w.fetch;
if (typeof original === 'function') {
 w.fetch = function (...args) {
  const [input, init] = args;
  syncNativeFocus();
  syncRoute();
  const info = requestInfo(input, init, location.href);
  const routeType=responseRoute();
  let history;
  try{history=crimeHistoryDispatch(input,init,info);}catch{}
  const sendNative=()=>{
   const result=Reflect.apply(original,this,args);
   if(history)Promise.resolve(result).then(response=>{
    if(!response?.ok)return;
    const copy=response.clone();
    scamManagedResponses.add(copy);
    return Promise.all([history,copy.json()]).then(([entry,data])=>crimeHistoryFinish(entry,data));
   }).catch(()=>{});
   return result;
  };
  if(!info||!routeType||(info.type&&info.type!==routeType))return sendNative();
  counters.requests++;
  const n = ++seq;
  if (!interacting() && !awaitingFocus()) {
   counters.skipped++;
   missedResponse(routeType);
   return sendNative();
  }

  let bodyCopy;
  if ((!info.type || arsonHash()) && init?.body == null && input?.body && typeof input.clone === 'function') {
   try { bodyCopy = input.clone(); } catch {}
  }
  const requestEpoch = epoch;
  const pending = () => epoch === requestEpoch && waiting.has(n) && responseRoute()===routeType;
  const stillCurrent = () => pending() && interacting();
  waiting.add(n);if(routeType==='13'){const attempt=arsonMaterialAttempt(input,init,location.href);if(attempt)pendingArsonActions.set(n,attempt);schedule();}

  async function readResponse(response) {
   let copy;
   try {
    if (!pending() || (!interacting() && !awaitingFocus())) return;
    // Torn may start reading its response as soon as this function yields.
    if (response?.ok) {
     try {
      copy = response.clone();
      if(routeType==='12'){scamManagedResponses.add(response);scamManagedResponses.add(copy);}
     } catch {}
    }
    if (!active()) await waitForFocus();
    if (!stillCurrent()) return;
    const arsonBody=routeType==='13'&&bodyCopy?bodyCopy.clone():null;
    const type = info.type || (bodyCopy ? await requestType(bodyCopy) : null);
    if (!stillCurrent() || (type && type !== routeType)) return;
    if (!copy) { counters.errors++; return; }
    const data = await copy.json();
    counters.responses++;
    if (!stillCurrent()) return;
    let attempt=routeType==='13'?arsonMaterialAttempt(input,init,location.href):null;
    if(!attempt&&arsonBody){try{const fields=arsonBody.headers.get('content-type')?.includes('multipart/form-data')?await arsonBody.formData():await arsonBody.text();attempt=arsonMaterialAttempt(input,{body:fields},location.href);}catch{}}
    if(stillCurrent())applyCrimeResponse(routeType,type,data,n,attempt);
   } catch {
    counters.errors++;
   } finally {
    for (const branch of [copy, bodyCopy]) {
     if (branch?.body && !branch.bodyUsed) try { void Promise.resolve(branch.body.cancel()).catch(() => {}); } catch {}
    }
    if (epoch === requestEpoch) {
     waiting.delete(n);pendingArsonActions.delete(n);
     schedule();
    }
   }
  }

  try {
   const result=sendNative();
   // Listen on Torn's promise directly, including across userscript realms.
   Promise.resolve(result).then(readResponse, () => readResponse(null)).catch(()=>{counters.errors++;});
   return result;
  } catch (error) {
   void readResponse(null);
   throw error;
  }
 };
}
// A WebView or another script can retain a fetch reference from before ACH loaded.
// Observe a matching response when Torn itself reads its JSON.
const responsePrototype=w.Response?.prototype;
const originalResponseJson=responsePrototype?.json;
if(typeof originalResponseJson==='function'){
 responsePrototype.json=function(...args){
  const result=Reflect.apply(originalResponseJson,this,args);
  if(scamManagedResponses.has(this)||!this.ok||!scammingHash()||!interacting())return result;
  const info=requestInfo(this.url,null,location.href);
  if(!info||(info.type&&info.type!=='12'))return result;
  const n=++seq,requestEpoch=epoch;
  waiting.add(n);
  Promise.resolve(result).then(data=>{
   if(epoch!==requestEpoch||!waiting.has(n)||!scammingHash()||!interacting()||!scammingPayload(data,info.type))return;
   counters.responses++;counters.scamPageReads++;
   applyCrimeResponse('12',info.type,data,n);
  }).catch(()=>{}).finally(()=>{waiting.delete(n);if(epoch===requestEpoch)schedule();});
  return result;
 };
}
// Alternate native transport: observe an existing, user-initiated XMLHttpRequest, if used.
// Never initiate or repeat a request. Capture only on the currently active crime route.
const xhrMeta=new WeakMap();
if(w.XMLHttpRequest?.prototype){
 const xp=w.XMLHttpRequest.prototype,open=xp.open,send=xp.send;
 xp.open=function(method,url,...rest){const result=Reflect.apply(open,this,[method,url,...rest]);xhrMeta.set(this,{url});return result;};
 xp.send=function(body){const m=xhrMeta.get(this);if(!m)return Reflect.apply(send,this,arguments);
  syncNativeFocus();
  syncRoute();
  const info=requestInfo(m.url,{body},location.href),routeType=responseRoute();
  try{
   const entry=crimeHistoryDispatch(m.url,{body},info);
   if(entry)this.addEventListener('loadend',()=>{
    try{
     if(xhrMeta.get(this)!==m||this.status<200||this.status>=300)return;
     const data=this.responseType==='json'?this.response:!this.responseType||this.responseType==='text'?JSON.parse(this.responseText):null;
     crimeHistoryFinish(entry,data);
    }catch{}
   },{once:true});
  }catch{}
  if(!info||!routeType||(info.type&&info.type!==routeType))return Reflect.apply(send,this,arguments);
  if(!interacting()&&!awaitingFocus()){counters.skipped++;missedResponse(routeType);return Reflect.apply(send,this,arguments);}
  const n=++seq,requestEpoch=epoch;waiting.add(n);counters.requests++;if(routeType==='13'){const attempt=arsonMaterialAttempt(m.url,{body},location.href);if(attempt)pendingArsonActions.set(n,attempt);schedule();}
  const current=()=>epoch===requestEpoch&&waiting.has(n)&&responseRoute()===routeType&&xhrMeta.get(this)===m;
  this.addEventListener('loadend',async()=>{try{
    if(!current()||(!interacting()&&!awaitingFocus()))return;
    if(!active())await waitForFocus();
    if(!current()||!interacting()||this.status<200||this.status>=300)return;
    const data=this.responseType==='json'?this.response:!this.responseType||this.responseType==='text'?JSON.parse(this.responseText):null;if(!data)return;counters.responses++;
    const attempt=routeType==='13'?arsonMaterialAttempt(m.url,{body},location.href):null;
    applyCrimeResponse(routeType,info.type,data,n,attempt);
   }catch{counters.errors++;}finally{waiting.delete(n);pendingArsonActions.delete(n);schedule();}},{once:true});
  try{return Reflect.apply(send,this,arguments);}catch(error){waiting.delete(n);pendingArsonActions.delete(n);schedule();throw error;}
 };
}
const installedFetch=w.fetch;
function style() {
 if (document.getElementById('ach-css')) return;
 const sheet = document.createElement('style');
 sheet.id = 'ach-css';
 sheet.textContent = `
  .response-type-button[data-ach-next="1"],
  .response-type-button.ach-recommend {
   border-radius: 50% !important;
  }
  [data-ach-next="1"],
  .ach-recommend {
   outline: 5px solid #8bff36 !important;
   outline-offset: -5px !important;
   box-shadow: 0 0 0 1px #efffce,
               0 0 0 3px #12200d,
               0 0 0 5px #8bff36,
               0 0 13px 6px rgba(103, 255, 54, .8),
               0 0 24px 8px rgba(103, 255, 54, .45) !important;
  }
  #ach-pda-ring {
   position: fixed !important;
   z-index: 2147483647 !important;
   pointer-events: none !important;
   box-sizing: border-box !important;
   border: 3px solid #8bff36 !important;
   border-radius: 50% !important;
   box-shadow: inset 0 0 0 1px #172606, 0 0 6px #8bff36 !important;
   background: transparent !important;
  }
  [data-ach-scam-option] {position:relative;}
  [data-ach-scam-option]::after {
   content: attr(data-ach-scam-option);
   position:absolute;
   inset-inline-start:100%;
   top:0;
   z-index:2;
   pointer-events:none;
   white-space:nowrap;
   min-width: 1.25em;
   margin-inline-start: .3em;
   border-radius: .25em;
   padding-inline: .22em;
   background: #8bff36;
   color: #16230b;
   font: 700 .86em/1.25 system-ui, sans-serif;
   text-align: center;
   vertical-align: .06em;
  }
   @media (max-width: 600px) {
    [data-ach-next="1"], .ach-recommend {
     outline-width: 3px !important;
     outline-offset: -3px !important;
     box-shadow: inset 0 0 0 3px #8bff36, inset 0 0 0 5px #12200d !important;
    }
   }
  [data-ach-arson][data-ach-arson] {outline: 4px solid var(--ach-arson-color) !important;outline-offset:-4px !important;box-shadow: inset 0 0 0 3px var(--ach-arson-color), 0 0 5px var(--ach-arson-color) !important;}
  [data-ach-arson="green"] {--ach-arson-color:#25e65b;}
  [data-ach-scam-option^="Stop:"]::after,[data-ach-scam-option="Inspect / stop"]::after,[data-ach-scam-option="Read / wait"]::after,[data-ach-scam-option="Wait"]::after,[data-ach-scam-option="Expired"]::after {background:#777;color:white;}
  [data-ach-arson="red"] {--ach-arson-color:#ff4141;}
  @media (forced-colors: active) {
   [data-ach-next="1"], .ach-recommend {
    outline-color: Highlight !important;
   }
  }
 `;
 (document.head || document.documentElement).append(sheet);
}
function clearArsonNotes(){arsonMarks=syncArson(arsonMarks,new Map());arsonSelectionCache=new Map();arsonPendingPlace=null;}
const scamBadgeAttr='data-ach-scam-option';
function updateScamBadges(next){
 for(const node of scamBadges.keys())if(!next.has(node))node.removeAttribute(scamBadgeAttr);
 for(const [node,choice] of next)if(node.getAttribute(scamBadgeAttr)!==choice)node.setAttribute(scamBadgeAttr,choice);
 scamBadges=next;
}
function cleanup(){highlighted=syncHighlights(highlighted,new Map());scamChoiceOwners.clear();updateScamBadges(new Map());paintScamRing(null);clearArsonNotes();}
const arsonRequirementLabel=/^(?:(?:job )?(?:requirements?|requests?|objectives?)\s*:\s*)?(?:insurance claim|insurance requirement|accidental cause|high(?:ly)? suspicious|high suspicion|suspicious fire|high.visibility|total destruction|plant (?:evidence|item)|specific (?:accelerant|fuel)|(?:gaseous|gas|liquid|solid) (?:accelerant|fuel)|damage range|minimum damage|maximum damage|(?:less|more) than|at (?:least|most)|between \d)(?:\s|:|$)/;
function arsonControlActions(button){
 const names=new Set(actionLabel(button).map(arsonActionName).filter(Boolean));
 for(const node of [button,...button.querySelectorAll('svg,use,[data-crime-id],[data-action],[data-icon],[aria-label],[title]')]){
  const id=node.getAttribute('data-crime-id');
  if(id==='331')names.add('place');if(id==='332')names.add('ignite');if(id==='333')names.add('stoke');if(id==='334')names.add('dampen');
  for(const value of [node.getAttribute('data-action'),node.getAttribute('data-icon'),node.getAttribute('aria-label'),node.getAttribute('title'),node.getAttribute('href'),node.getAttribute('xlink:href')]){
   const exact=arsonActionName(value);if(exact)names.add(exact);
   const icon=norm(value).match(/^(?:#|icon[-_]|arson[-_]|#icon[-_]|#arson[-_])?(place|ignite|stoke|dampen)(?:[-_]icon)?$/);if(icon)names.add(icon[1]);
  }
 }
 return [...names];
}
function arsonDomAreas(job,labels){
 const sizes=new Set(labels.map(label=>label.match(/^([1-5])\s+(?:fire\s+)?areas?$/)?.[1]).filter(Boolean));
 if(sizes.size)return sizes.size===1?Number([...sizes][0]):null;
 const meters=[...job.querySelectorAll('[class*="fireMeter___"]')].filter(visible);
 if(meters.length!==1)return null;
 const meter=meters[0];
 const size=[...meter.classList].map(name=>name.match(/^slots([1-5])___/)?.[1]).find(Boolean);
 const flames=[...meter.children].filter(node=>[...node.classList].some(name=>name.startsWith('flame___'))).length;
 return Number(size)===flames?flames:null;
}
function arsonDomDamage(job){
 const gauges=[...job.querySelectorAll('[class*="percentInFront___"]')].filter(visible);
 const readings=new Set(gauges.map(e=>norm(e.textContent).match(/^(\d{1,3}(?:\.\d+)?)\s*%$/)?.[1]).filter(n=>n!==undefined&&Number(n)<=100).map(Number));
 return readings.size===1?[...readings][0]:null;
}
function arsonJobInfo(job) {
 const requirementsFromLabels=[];
 const labels=[];
 for(const node of job.querySelectorAll('[aria-label],[title],[data-requirement],[class*=requestIcon_],[class*=requirement],[class*=objective]')){
  if(!visible(node))continue;
  const candidates=[node.getAttribute('aria-label'),node.getAttribute('title'),node.getAttribute('data-requirement')];
  if(node.matches('[class*=requestIcon_],[class*=requirement],[class*=objective]'))candidates.push(node.textContent);
  for(const candidate of candidates){
   const value=norm(candidate);
   if(!value||value.length>140)continue;
   labels.push(value);
   if(arsonRequirementLabel.test(value)||node.matches('[class*=requestIcon_]')&&candidate!==node.textContent&&!arsonMotives.has(value))requirementsFromLabels.push(value);
  }
 }
 let requirements=knownArsonRequirements(job.innerText??job.textContent??'',requirementsFromLabels);
 const actions = [...job.querySelectorAll('button, [role=button]')].filter(visible);
 const names = new Set();
 let igniteReady = false;
 let placeReady = false;
 let dampenReady = false;
 for (const button of actions) {
  for (const name of arsonControlActions(button)) {
   if (name) names.add(name);
   if (name === 'ignite' && usable(button)) igniteReady = true;
   if (name === 'place' && usable(button)) placeReady = true;
   if (name === 'dampen' && usable(button)) dampenReady = true;
  }
 }
 let stage = names.has('place')&&names.has('stoke')?null:names.has('stoke')||names.has('dampen')?'stoke':names.has('place')||names.has('ignite')?'place':null;
 const areas=arsonDomAreas(job,labels);
 const suspicionReadings=new Set(labels.map(label=>label.match(/^(?:fire )?suspicion\s*:\s*(\d{1,3})$/)?.[1]).filter(Boolean).map(Number));
 const target=arsonTargetForJob(job,arsonTargets);
 const requestProfile=arsonRequestProfile(target,requirements);requirements=requestProfile.requirements;
 const building=arsonBuildingProfile(target,areas,labels);
 const nativeActions=arsonNativeActions(target?.availableActions);
 const nativeIgnite=nativeActions.has(332), nativePlace=nativeActions.has(331), nativeStoke=nativeActions.has(333)||nativeActions.has(334);
 if(nativeIgnite)igniteReady=true;
 if(!stage){
  if(nativeStoke&&!nativePlace&&!nativeIgnite)stage='stoke';
  if(!nativeStoke&&(nativePlace||nativeIgnite))stage='place';
 }
 const confirmed=arsonConfirmed(target);
 const starterCounts=new Set(labels.map(label=>label.match(/^required (?:starter fuels?|fuel placements)\s*:\s*(\d+)$/)?.[1]).filter(Boolean).map(Number).filter(n=>Number.isSafeInteger(n)&&n>0));
 if(confirmed.requiredFuelCount!==null)starterCounts.add(confirmed.requiredFuelCount);
 if(starterCounts.size===1)confirmed.requiredFuelCount=[...starterCounts][0];
 const evidenceConfirmed=labels.some(x=>/^(?:evidence planted|evidence\s*:\s*planted)(?:\.|$)/.test(x));
 const evidenceMissing=labels.some(x=>/^(?:evidence not planted|evidence\s*:\s*(?:pending|not planted))(?:\.|$)/.test(x));
 const percent=n=>typeof n==='number'&&n>=0&&n<=100?n:null;
 if(confirmed.fireActive===true&&nativeStoke)stage='stoke';
 const tracked=target?.subID!=null?arsonPlacementLedger.get(String(target.subID)):null;
 if(tracked)for(const [k,n] of Object.entries(tracked))confirmed.placements[k]=Math.max(confirmed.placements[k]||0,n);
 const domConfirmed={};
 for(const node of job.querySelectorAll('[aria-label],[title]'))if(visible(node))for(const text of [node.getAttribute('aria-label'),node.getAttribute('title')]){
  const m=norm(text).match(/^(.+?)\s*[×x]\s*(\d+)\s+placed$|^(\d+)\s+(.+?)\s+placed$/);
  if(m){const name=norm(m[1]||m[4]),k=materialAliases[name]||name,n=Number(m[2]||m[3]);if(arsonFuels[k]&&Number.isSafeInteger(n)){confirmed.placements[k]=n;domConfirmed[k]=n;}}
 }
 if(target&&arsonProgressIdentity(target)!==null&&Object.entries(domConfirmed).some(([key,n])=>n>(progress.arson[String(target.subID)]?.placements?.[key]||0))){rememberArson(progress,arsonPlacementLedger,target,Date.now(),domConfirmed);saveProgress();}
 const highMomentum=labels.some(x=>/^(?:high (?:fire )?momentum|(?:fire )?momentum\s*:\s*(?:high|very high|maximum))$/.test(x));
 const calm=labels.some(x=>/^(?:no (?:fire )?momentum|(?:fire )?momentum\s*:\s*(?:none|calm|0))$/.test(x));
 return {requirements,stage,awaitingFireData:target?.achAwaitingFireData===true,igniteReady,igniteOnly:(names.has('ignite')||nativeIgnite)&&!names.has('place')&&!nativePlace,
  placeOnly:(placeReady||nativePlace)&&!names.has('ignite')&&!nativeIgnite,
  dampenReady:dampenReady||nativeActions.has(334),areas:building.areas,buildingConflict:building.conflict,flammability:building.flammability,rurality:building.rurality,unreadRequests:requestProfile.unread+Number(starterCounts.size>1),...confirmed,title:target?.title,story:target?.story,
  damageFloor:percent(target?.damageFloor),damageCap:percent(target?.damageCap),
  currentDamage:arsonDomDamage(job)??confirmed.currentDamage,suspicion:suspicionReadings.size===1?[...suspicionReadings][0]:suspicionReadings.size===0&&Number.isFinite(target?.suspicion)&&target.suspicion>=0?target.suspicion:null,
  nativeAllowed:arsonNativeMaterials(target?.itemsNeeded),nativeSuitable:arsonNativeMaterials(target?.suitable),
  highMomentum:highMomentum?true:calm?false:typeof target?.highMomentum==='boolean'?target.highMomentum:undefined,
  evidencePlaced:evidenceMissing||target?.evidencePlaced===false?false:evidenceConfirmed||target?.evidencePlaced===true?true:undefined,
  respondersClose:target?.respondersClose===true||labels.some(x=>/^(?:first responders|firefighters) (?:are )?(?:close|nearby)(?:\.|$)/.test(x)),
  redIntensity:target?.redIntensity===true||labels.some(x=>/^(?:maximum fire intensity|fire intensity\s*:\s*(?:maximum|red))$/.test(x)),
  respondersArrived:target?.respondersArrived===true||labels.some(x=>/^(?:first responders|firefighters) (?:have )?arrived(?:\.|$)/.test(x))};
}
const arsonRows='.crime-option, [class*="crimeOptionWrapper___"], .crime-option-sections, [class*="sections___"], [data-sub-id], [data-target-id]';
const arsonSelector='[class*="itemSelector"], [data-arson-inventory], [class*="materialPicker"]';
function arsonJobRow(node){
 const row=node.closest(arsonRows);
 return row?.closest('.crime-option,[data-sub-id],[data-target-id]')||row?.closest('[class*="crimeOptionWrapper___"]')||row;
}
function arsonJobForSelector(selector,board){
 // Native selectors may be siblings or portalled outside the actual row.
 const within=arsonJobRow(selector);
 if(within&&arsonJobInfo(within).stage)return within;
 if(within){const parent=within.closest('.crime-option, [class*="crimeOptionWrapper___"]');if(parent&&arsonJobInfo(parent).stage)return parent;}
 if(selector.id){const controls=[...board.querySelectorAll('[aria-controls]')].filter(x=>x.getAttribute('aria-controls').split(/\s+/).includes(selector.id)&&visible(x));const jobs=[...new Set(controls.map(arsonJobRow).filter(Boolean))];if(jobs.length===1&&arsonJobInfo(jobs[0]).stage)return jobs[0];}
 const rowId=selector.getAttribute('data-sub-id')||selector.getAttribute('data-target-id');
 const candidates=[...new Set([...board.querySelectorAll(arsonRows)].map(arsonJobRow))].filter(x=>visible(x)&&!x.contains(selector)&&arsonJobInfo(x).stage);
 if(/^\d+$/.test(rowId||'')){
  const matches=candidates.filter(x=>(x.getAttribute('data-sub-id')||x.getAttribute('data-target-id'))===rowId);
  if(matches.length===1)return matches[0];
 }
 if(arsonMobileOpener&&Date.now()-arsonMobileOpener.time<30000&&(!arsonMobileOpener.menu||arsonMobileOpener.menu===selector)&&visible(arsonMobileOpener.node)&&!arsonMobileOpener.node.contains(selector)&&!selector.contains(arsonMobileOpener.node)){
  const clicked=arsonMobileOpener.node;
  const before=arsonMobileOpener.before||[];
  if(!before.includes(selector)||arsonMobileOpener.menu===selector){arsonMobileOpener.menu=selector;return clicked;}
 }
 const rows=candidates.filter(x=>!candidates.some(y=>y!==x&&x.contains(y)));
 const expanded=rows.filter(x=>[...x.querySelectorAll('[aria-expanded=true]')].some(visible));if(expanded.length===1)return expanded[0];
 if(arsonMobileOpener&&Date.now()-arsonMobileOpener.time<30000&&(!arsonMobileOpener.menu||arsonMobileOpener.menu===selector)){const matches=rows.filter(x=>x===arsonMobileOpener.node||arsonMobileOpener.identity&&arsonRowIdentity(x)===arsonMobileOpener.identity);if(matches.length===1){arsonMobileOpener.menu=selector;return matches[0];}}
 // Never attach a shared popup to an arbitrary job if more than one is active.
 if(rows.length===1)return rows[0];
 const menu=selector.getBoundingClientRect();
 const near=rows.map(row=>{const r=row.getBoundingClientRect();return {row,d:Math.min(Math.abs(r.top-menu.bottom),Math.abs(r.bottom-menu.top)),overlap:Math.min(r.right,menu.right)-Math.max(r.left,menu.left)};}).filter(x=>x.overlap>20&&x.d<=24).sort((a,b)=>a.d-b.d);
 return near.length&&(!near[1]||near[1].d-near[0].d>8)?near[0].row:null;
}
const arsonColumns={igniters:['lighter','molotov cocktail','flamethrower'],liquids:['gasoline','diesel','kerosene'],solids:['potassium nitrate','magnesium shavings','thermite'],gases:['oxygen tank','methane tank','hydrogen tank'],dampeners:['blanket','sand','fire extinguisher']};
const headingNames=Object.keys(arsonColumns);
const headingQuery='h1,h2,h3,h4,h5,h6,div,span,header,p,strong,label,th,dt,b,small,section,button';
const headingKey=e=>{const t=norm(e.textContent).replace(/:$/,'').replace(/ (?:fuels|accelerants)$/,'');return ({damper:'dampeners',dampers:'dampeners',ignitors:'igniters',igniter:'igniters',liquid:'liquids',solid:'solids',gaseous:'gases'})[t]||t;};
function inventoryHeadings(container){const matches=[...container.querySelectorAll(headingQuery)].filter(e=>visible(e)&&headingNames.includes(headingKey(e)));return matches.filter(e=>!matches.some(x=>x!==e&&e.contains(x)));}
function arsonRole(label){
 const value=norm(label).replace(/^(?:(?:select|choose|change)\s+(?:an?\s+)?|(?:arson\s+)?(?:inventory|materials?)\s*[-:–]\s*)/,'');
 if(/^(?:ignit(?:e|ers?|ors?))(?:$|[ :])/.test(value))return 'igniter';
 if(/^(?:dampen(?:ers?)?|dampers?)(?:$|[ :])/.test(value))return 'damper';
 if(/^(?:place|stoke|starter fuel|fuel|accelerants?|liquids?|solids?|gaseous|gases)(?:$|[ :])/.test(value))return 'fuel';
 return null;
}
function arsonPickerRole(selector){
 const titleId=selector.getAttribute('aria-labelledby');
 const title=titleId&&document.getElementById(titleId);
 const activeTab=selector.querySelector('[role=tab][aria-selected=true]');
 const label=[selector.getAttribute('data-arson-role'),activeTab?.textContent,selector.getAttribute('aria-label'),selector.getAttribute('title'),title?.textContent];
 const role=label.map(arsonRole).find(Boolean);
 if(role)return role;
 const headings=inventoryHeadings(selector);
 return headings.length===1?arsonRole(headingKey(headings[0])):null;
}
function inventoryMenus(){
 const menus=[...document.querySelectorAll(arsonSelector)].filter(visible).filter(x=>![...x.querySelectorAll(arsonSelector)].some(visible));
 for(const popup of document.querySelectorAll('[role=dialog],dialog,[role=listbox],[role=menu]')){
  if(!visible(popup)||!arsonPickerRole(popup)||menus.some(x=>x.contains(popup)||popup.contains(x)))continue;
  const item=[...popup.querySelectorAll('button,[role=button],[role=option],[role=menuitem],[data-item-id],[data-item-name]')].find(x=>visible(x)&&nativeMaterial(x));
  if(item)menus.push(popup);
 }
 // Find the smallest visible container with all five headings, independent of item labels and HTML tag names.
 for(const h of inventoryHeadings(document).filter(e=>headingKey(e)==='liquids')){
  let p=h.parentElement;for(let d=0;p&&d<8;d++,p=p.parentElement){
   const names=new Set(inventoryHeadings(p).map(headingKey));
   if(headingNames.every(x=>names.has(x))){if(!menus.some(m=>m===p||m.contains(p)))menus.push(p);break;}
  }
 }
 return menus.filter(x=>!menus.some(y=>y!==x&&y.contains(x)&&new Set(inventoryHeadings(y).map(headingKey)).size===5));
}
function columnSlots(group,heading){
 // Native itemCellWrap may be the actual clickable DIV or contain the button. Keep the visible cell, not an icon.
 const selector='[class*=itemCellWrap], [class*=itemCell___], [class*=itemCell_], [data-item-id], button, [role=button]';
 const native=[...group.querySelectorAll(selector)].filter(x=>visible(x)&&!x.contains(heading));
 const outer=native.filter(x=>!native.some(y=>y!==x&&y.contains(x)));
 if(outer.length===3)return outer.map(w=>({button:w.matches('button,[role=button]')?w:w.querySelector('button,[role=button]')||w,wrap:w}));
 // Layout fallback: three same-column visible rectangular cells directly below a verified heading.
 const hr=heading.getBoundingClientRect();const gr=group.getBoundingClientRect();
 const candidates=[...group.querySelectorAll('div,li,span,button,a,[role=button]')].filter(x=>{
  if(!visible(x)||x.contains(heading))return false;const r=x.getBoundingClientRect();
  return r.width>=18&&r.width<=Math.max(100,gr.width*.98)&&r.height>=14&&r.height<=85&&r.top>=hr.bottom-2&&r.left>=gr.left-2&&r.right<=gr.right+2;
 });
 const sameRect=(a,b)=>Math.abs(a.top-b.top)<3&&Math.abs(a.left-b.left)<3&&Math.abs(a.width-b.width)<5&&Math.abs(a.height-b.height)<5;
 const cells=candidates.filter(x=>!candidates.some(y=>y!==x&&y.contains(x)&&sameRect(y.getBoundingClientRect(),x.getBoundingClientRect())));
 // Pick the most plausible 3 aligned cells; fail closed on ambiguous layout.
 for(const first of cells){const r=first.getBoundingClientRect();const matches=cells.filter(x=>{const q=x.getBoundingClientRect();return Math.abs(q.left-r.left)<4&&Math.abs(q.width-r.width)<6&&Math.abs(q.height-r.height)<6;}).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
  const rows=matches.filter((x,i)=>i===0||x.getBoundingClientRect().top-matches[i-1].getBoundingClientRect().top>8);if(rows.length===3)return rows.map(w=>({button:w,wrap:w}));}
 return [];
}
// Native popup may use a flat grid: identify three aligned rectangular slots beneath a heading.
function flatColumnSlots(menu,heading){
 const hr=heading.getBoundingClientRect(), center=(hr.left+hr.right)/2, mr=menu.getBoundingClientRect();
 const raw=[...menu.querySelectorAll('button,[role=button],div,li,a,span,td,section,[class*=itemCell]')].filter(e=>{
  if(!visible(e)||e.contains(heading))return false;const r=e.getBoundingClientRect();
  return r.width>=28&&r.width<=120&&r.height>=15&&r.height<=65&&r.top>=hr.bottom-3&&r.bottom<=mr.bottom+2&&Math.abs((r.left+r.right)/2-center)<=Math.max(9,r.width*.27);
 });
 const rect=e=>e.getBoundingClientRect();
 const same=(x,y)=>Math.abs(x.left-y.left)<4&&Math.abs(x.top-y.top)<4&&Math.abs(x.width-y.width)<6&&Math.abs(x.height-y.height)<6;
 const cells=raw.filter(e=>!raw.some(o=>o!==e&&o.contains(e)&&same(rect(o),rect(e))));
 let best=null;
 for(const first of cells){const r=rect(first);const rows=cells.filter(e=>{const q=rect(e);return Math.abs(q.left-r.left)<5&&Math.abs(q.width-r.width)<7&&Math.abs(q.height-r.height)<7;}).sort((a,b)=>rect(a).top-rect(b).top);
  const distinct=rows.filter((e,i)=>!i||rect(e).top-rect(rows[i-1]).top>8);
  if(distinct.length!==3)continue;const [x,y,z]=distinct.map(rect),step=y.top-x.top;
  if(step<x.height*.65||Math.abs((z.top-y.top)-step)>8||x.top-hr.bottom>70)continue;
  const score=x.width*x.height-Math.abs(x.top-hr.bottom)*3;
  if(!best||score>best.score)best={score,cells:distinct};
 }
 return best?best.cells.map(w=>({button:w.matches('button,[role=button]')?w:w.querySelector('button,[role=button]')||w,wrap:w})):[];
}
function visibleStock(button,wrap=button){
 const nodes=[button,wrap,...Array.from(wrap.querySelectorAll('*'))];
 const values=new Set(), explicit=new Set();
 for(const e of nodes){if(!visible(e))continue;
  for(const raw of [e.getAttribute('aria-label'),e.getAttribute('title')]){const m=norm(raw).match(/\b(\d[\d,]*)\s+owned\b/);if(m){const n=Number(m[1].replace(/,/g,''));if(Number.isSafeInteger(n))explicit.add(n);}}
  for(const raw of [e.getAttribute('data-quantity'),e.getAttribute('data-count'),...(e.childElementCount===0?[e.textContent]:Array.from(e.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent))]){const m=norm(raw).match(/^(\d[\d,]*)(?:\s+owned)?$/);if(m){const n=Number(m[1].replace(/,/g,''));if(Number.isSafeInteger(n)&&n>=0)values.add(n);}}
 }
 if(explicit.size===1)return [...explicit][0];
 if(values.size===1)return [...values][0];
 // Separate zero-valued decorative badges from the single positive stock counter.
 const positive=[...values].filter(n=>n>0);return positive.length===1?positive[0]:null;
}
function arsonInventory(selector){
 const materials=[],locked=[],seen=new Set();
 const explicitLock=(button,wrap)=>[button,wrap,...wrap.querySelectorAll('[aria-label],[title],[data-icon],[data-locked],[class*=locked_],[class*=lockIcon_],svg use')].some(e=>e.getAttribute('data-locked')==='true'||e.matches('[class*=locked_],[class*=lockIcon_]')||[e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('data-icon'),e.getAttribute('href'),e.getAttribute('xlink:href')].some(x=>/^(?:item locked|locked|lock|unavailable item|#(?:icon[-_])?(?:lock|padlock|locked))$/i.test(norm(x))))||/🔒/.test(wrap.textContent);
 const add=(button,wrap,fallback)=>{
  const nativeButton=button;
  if(!visible(button)&&visible(wrap))button=wrap;
  if(seen.has(button)||!visible(button))return;seen.add(button);seen.add(nativeButton);
  const known=nativeMaterial(nativeButton,wrap),stock=visibleStock(button,wrap);
  let m=known||fallback;
  if(!m)return;
  const isLocked=explicitLock(button,wrap)||known?.locked===true;
  // Explicit unlock status and accessible counts take precedence over decorative stock badges.
  const count=known?.stockKnown?known.owned:stock??arsonStock.get(m.key);
  if(isLocked){locked.push({button,wrap,kind:m.kind,key:m.key});return;}
  if(count!==null&&count!==undefined)m={...m,owned:count,locked:false};
  else if((m.kind==='igniter'||m.kind==='damper')&&usable(button))m={...m,owned:1,locked:false};
  else if(!known){locked.push({button,wrap,kind:m.kind,key:m.key});return;}
  materials.push({...m,button,wrap,disabled:!!button.disabled||button.matches('[disabled],[aria-disabled=true]')||!!m.locked});
 };
 for(const heading of inventoryHeadings(selector)){
  const name=headingKey(heading),keys=arsonColumns[name];let group=heading.parentElement,slots=[];
  for(let d=0;group&&group!==selector&&d<5;d++,group=group.parentElement){if(inventoryHeadings(group).length!==1)break;slots=columnSlots(group,heading);if(slots.length===3)break;}
  if(slots.length!==3)slots=flatColumnSlots(selector,heading);
  if(slots.length!==3)continue;
  // Always order by actual vertical position; DOM order can be different in a portalled grid.
  slots.sort((a,b)=>a.wrap.getBoundingClientRect().top-b.wrap.getBoundingClientRect().top);
  for(const [{button,wrap},index] of slots.map((v,i)=>[v,i])){
   const key=keys[index],kind=arsonFuels[key]?.[1]||(name==='igniters'?'igniter':'damper');
   add(button,wrap,{key,kind,owned:0,locked:false,inferred:true});
  }
 }
 // Native item wrappers have priority over guessing from bare buttons. Re-evaluate a cell
 // if the first pass only saw a nested lock/label or an incorrect wrapper.
 for(const wrap of selector.querySelectorAll('[class*="itemCellWrap"], [class*="itemCell___"], [class*="itemCell_"]')){
  const button=wrap.matches('button,[role=button]')?wrap:wrap.querySelector('button,[role=button]')||wrap;
  if(!seen.has(button))add(button,wrap);
 }
 for(const button of selector.querySelectorAll('button,[role=button],[role=option],[role=menuitem],[data-item-name],[data-item-id]')){
  if(seen.has(button)||[...seen].some(node=>node.contains(button)))continue;
  const wrap=button.closest('[class*=itemCellWrap], [class*=itemCell_], [role=option], [role=menuitem]')||button;
  add(button,wrap);
 }
 return {materials,locked};
}
// Selected material is a separate native control beside the job action. Only mirror
// colours from the same job; never interpret owned stock or a selection as placement.
function arsonRowIdentity(job){
 const story=job.querySelector('[class*=scenario___]');
 if(story)return norm(story.previousElementSibling?.textContent)+'|'+norm(story.textContent);
 const titleStory=job.querySelector('[class*=titleAndScenario]');if(titleStory&&titleStory.children.length>=2)return norm(titleStory.children[0].textContent)+'|'+norm(titleStory.children[1].textContent);
 const target=arsonTargetForJob(job,arsonTargets);if(target?.title&&target?.story)return norm(target.title)+'|'+norm(target.story);
 const id=job.getAttribute('data-target-id')||job.getAttribute('data-sub-id');if(id)return 'target:'+id;
 // A plain title + story can survive a React redraw even if hashed class names change.
 const lines=String(job.innerText??'').split(/\n/).map(norm).filter(x=>/[a-z]/.test(x)&&!arsonActionName(x)&&!/^\d|^success$|^failure$/.test(x));
 return lines.length>=2?lines[0]+'|'+lines[1]:'';
}
function arsonVisualTokens(node){
 const tokens=new Set();
 for(const e of [node,...node.querySelectorAll('img,svg,use,div,span,[data-item-id],[data-item-name],[style]')]){
  const id=e.getAttribute('data-item-id');if(id)tokens.add('id:'+id);const name=e.getAttribute('data-item-name');if(name)tokens.add('name:'+norm(name));
  const src=e.getAttribute('src')||e.getAttribute('href')||e.getAttribute('xlink:href');if(src)tokens.add('src:'+src);
  const css=getComputedStyle(e);if(css.backgroundImage&&css.backgroundImage!=='none'&&css.backgroundImage.includes('url('))tokens.add('bg:'+css.backgroundImage+'|'+css.backgroundPosition);
 }
 return [...tokens];
}
function arsonMaterialSnapshot(materials){return materials.map(({button,wrap,...m})=>({...m,tokens:arsonVisualTokens(wrap||button)}));}
function arsonSelectedMaterial(node,items,prior,allowStock=true){
 const named=nativeMaterial(node,node);
 const labels=[node,...node.querySelectorAll('[aria-label],[title],[data-item-name],img[alt]')].flatMap(e=>[e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('data-item-name'),e.getAttribute('alt')]);
 const explicit=labels.map(x=>norm(x).match(/^(?:selected|change) (?:fuel|material|item|igniter|dampener|damper):?\s+(.+)$/)?.[1]).filter(Boolean).map(x=>[...Object.keys(arsonFuels),...igniters,...dampeners,...Object.keys(materialAliases)].find(k=>x===k||x.startsWith(k+' '))).filter(Boolean).map(k=>materialAliases[k]||k);
 const key=named?.key||explicit[0];if(key)return items.find(m=>m.key===key)||null;
 const tokens=arsonVisualTokens(node);
 // Shared sprite backgrounds are not identities. Prefer tokens unique to a material.
 const unique=new Set(tokens.flatMap(t=>{const matching=items.filter(m=>m.tokens?.includes(t));return matching.length===1?[matching[0]]:[];}));
 if(unique.size===1)return [...unique][0];if(unique.size>1)return null;
 if(!allowStock)return null;
 // Last resort: a visible stock badge unique in this job's last observed menu.
 const stock=visibleStock(node,node);if(!(stock>0)){if(stock===0&&prior?.keepAfterPlace&&prior.stock===1&&node.querySelector('img,svg,[style*=background]'))return items.find(m=>m.key===prior.key)||null;if(prior?.manual&&items.some(m=>m.key===prior.key&&['igniter','damper'].includes(m.kind))&&node.querySelector('img,svg,[style*=background]')&&!/^(?:\+|lock|locked)$/.test(norm(node.textContent)))return items.find(m=>m.key===prior.key);return null;}
 const byStock=items.filter(m=>m.owned===stock);
 if(prior?.key&&Number.isSafeInteger(prior.stock)&&prior.stock===stock+1&&prior.keepAfterPlace){const known=items.find(m=>m.key===prior.key);if(known)return known;}
 if(byStock.length===1)return byStock[0];
 // A known selected item with a one-unit stock change may survive native row replacement. This is identity evidence only, not placement evidence.
 if(!byStock.length&&prior&&prior.stock===stock+1){const matches=items.filter(m=>m.owned===stock+1);if(matches.length===1&&matches[0].key===prior.key)return matches[0];}
 return null;
}
const arsonNativeItemBox='[class*="itemSection___"] [class*="itemButton___"]';
function arsonNativeSelectedBox(job,menus){
 const boxes=[...job.querySelectorAll(arsonNativeItemBox)].filter(node=>visible(node)&&!menus.some(menu=>menu.contains(node)||node.contains(menu)));
 return boxes.length===1?boxes[0]:null;
}
function arsonNativeSelectionState(node){
 const cell=node?.querySelector('[class*="itemCell___"][class*="filled___"]');
 if(!cell)return null;
 const picture=[cell, ...cell.querySelectorAll('img,[class*="item"],[style]')];
 const graphics=picture.flatMap(el=>[getComputedStyle(el).backgroundImage,getComputedStyle(el,'::before').backgroundImage,getComputedStyle(el,'::after').backgroundImage]).filter(value=>value?.includes('url('));
 return JSON.stringify([arsonVisualTokens(cell).sort(),graphics]);
}
function arsonSelectedSlot(job,items,menus,cached){
 const prior=cached?.selected,slotRect=cached?.slotRect;
 const native=arsonNativeSelectedBox(job,menus);
 if(native){
  const state=arsonNativeSelectionState(native);
  const material=arsonSelectedMaterial(native,items,null,false);
  const pending=cached?.pendingNativeSelection;
  if(pending&&!menus.includes(pending.menu)){
   if(Date.now()-pending.time>2500)delete cached.pendingNativeSelection;
   else if(material?.key===pending.key||!material&&state&&state!==pending.before){
    cached.nativeSelection=state?{key:pending.key,state}:null;
    delete cached.pendingNativeSelection;
   }
  }
  if(material){
   if(cached?.nativeSelection&&cached.nativeSelection.key!==material.key)delete cached.nativeSelection;
   return {node:native,material};
  }
  const saved=cached?.nativeSelection;
  if(saved&&state===saved.state){
   const item=items.find(entry=>entry.key===saved.key);
   if(item)return {node:native,material:item};
  }
  if(cached&&saved)delete cached.nativeSelection;
  const counted=state&&arsonSelectedMaterial(native,items,null);
  if(counted)return {node:native,material:counted};
  // The report identifies this as the explicit native item control. Do not
  // let decorative neighbouring icons compete when the material is unknown.
  return null;
 }
 const labelled=[...job.querySelectorAll('[class*=itemCellWrap],[class*=itemSelect],[data-arson-selected],[aria-controls],[aria-label]')].filter(node=>{
  if(!visible(node)||menus.some(m=>m.contains(node)||node.contains(m)))return false;
  return node.matches('[class*=selected],[class*=itemCellWrap],[data-arson-selected],[aria-controls]')||actionLabel(node).some(label=>/^(?:selected|change) (?:fuel|material|item|igniter|dampener|damper)\b/.test(label));
 }).map(node=>({node,material:arsonSelectedMaterial(node,items,prior)})).filter(entry=>entry.material);
 const unique=labelled.filter(entry=>!labelled.some(other=>other!==entry&&other.node.contains(entry.node)));
 if(unique.length===1)return unique[0];
 const actions=[...job.querySelectorAll('button,[role=button]')].filter(e=>visible(e)&&arsonControlActions(e).length&&!menus.some(m=>m.contains(e)));
 const candidates=[];
 for(const action of actions){const a=action.getBoundingClientRect();
  for(const node of job.querySelectorAll('button,[role=button],div,span,li,a')){
   if(!visible(node)||node.contains(action)||action.contains(node)||menus.some(m=>m.contains(node)||node.contains(m)))continue;
   const r=node.getBoundingClientRect(),gap=a.left-r.right;
   if(r.width<25||r.width>125||r.height<16||r.height>65||gap< -3||gap>45||Math.abs((r.top+r.bottom-a.top-a.bottom)/2)>12)continue;
   const material=arsonSelectedMaterial(node,items,prior);if(!material)continue;
   candidates.push({node,material,score:Math.max(0,gap)*3+Math.abs((r.top+r.bottom-a.top-a.bottom)/2)*4-r.width*r.height/500});
  }
 }
 candidates.sort((a,b)=>a.score-b.score);if(candidates.length)return candidates[0];
 // The native PLACE control may temporarily become a spinner or be removed.
 // Recover the prior slot only in the same job and only with material evidence.
 if(!slotRect||!prior)return null;
 const j=job.getBoundingClientRect();
 for(const node of job.querySelectorAll('[class*=itemCellWrap], [class*=itemCell_], button, [role=button], div,span,li,a')){
  if(!visible(node)||menus.some(m=>m.contains(node)||node.contains(m)))continue;
  const r=node.getBoundingClientRect();if(Math.abs(r.left-j.left-slotRect.x)>9||Math.abs(r.top-j.top-slotRect.y)>12||Math.abs(r.width-slotRect.w)>12||Math.abs(r.height-slotRect.h)>12)continue;
  const material=arsonSelectedMaterial(node,items,prior);if(material)return {node,material};
 }
 return null;
}
// Native visible result fallback when the response schema is not recognized.
// Requires a real manual PLACE, a newly displayed SUCCESS result, and exactly
// one unit consumed from the same selected material. Never count clicks alone.
function arsonResultBadges(){
 const nodes=[...document.querySelectorAll('div,span,p,strong,h2,h3,h4')].filter(e=>!e.childElementCount&&visible(e)&&/^(?:success|failure|fail|critical failure|critical fail)$/.test(norm(e.textContent)));
 return nodes.map(node=>({node,result:norm(node.textContent)}));
}
function arsonUiConfirmation(cached,selected,stock,info){
 const pending=arsonPendingPlace;if(!pending||pending.cache!==cached||pending.key!==selected.material.key||Date.now()-pending.time>15000)return;
 const fresh=arsonResultBadges().filter(x=>!pending.before.some(y=>y.node===x.node&&y.result===x.result));
 if(fresh.some(x=>x.result!=='success')){arsonPendingPlace=null;return;}
 if(fresh.length!==1||fresh[0].result!=='success'||!Number.isSafeInteger(stock)||stock!==pending.stock-1)return;
 // Do not add twice when the native response already counted this placement.
 const count=Math.max(pending.count+1,info.placements[pending.key]||0,cached.uiPlacements?.[pending.key]||0);
 cached.uiPlacements={...cached.uiPlacements,[pending.key]:count};info.placements[pending.key]=count;
 const target=arsonTargets.find(t=>String(t.subID)===String(cached.targetId));
 if(target&&arsonProgressIdentity(target)!==null){rememberArson(progress,arsonPlacementLedger,target,Date.now(),{[pending.key]:count});saveProgress();}
 arsonPendingPlace=null;schedule();
}
function arsonCachedInfo(info,cached,targetId){
 if(!cached)return info;
 const tracked=cached.targetId!=null?arsonPlacementLedger.get(String(cached.targetId)):null;
 for(const source of [tracked,cached.uiPlacements])if(source)for(const [key,n] of Object.entries(source))info.placements[key]=Math.max(info.placements[key]||0,n);
 if(info.requiredFuelCount==null&&cached.lastInfo?.requiredFuelCount!=null&&targetId==null)info.requiredFuelCount=cached.lastInfo.requiredFuelCount;
 return info;
}
function arsonMirrorSelection(job,items,info,menus,next,openAdvice,cached){
 const selected=arsonSelectedSlot(job,items,menus,cached);if(!selected)return;
 // Remember relative geometry, not the replaced DOM node.
 const r=selected.node.getBoundingClientRect(),j=job.getBoundingClientRect();if(cached)cached.slotRect={x:r.left-j.left,y:r.top-j.top,w:r.width,h:r.height};
 const stock=visibleStock(selected.node,selected.node);
 if(cached)arsonUiConfirmation(cached,selected,stock,info);
 // Update visible inventory count, but never use a decrease to infer a successful placement.
 const current=items.map(m=>m.key===selected.material.key&&stock!==null?{...m,owned:stock}:m);
 if(cached){cached.items=current;cached.selected={key:selected.material.key,stock,manual:cached.selected?.key===selected.material.key&&cached.selected?.manual,keepAfterPlace:cached.selected?.key===selected.material.key&&cached.selected?.keepAfterPlace};}
 const advice=openAdvice||holdArsonPending(rankArson(current,{...info,previewSupport:true}),cached?.targetId);const color=advice.marks.get(selected.material.key);
 if(cached){cached.lastInfo=info;cached.lastColor=color;cached.recommendedMaterial=[...advice.marks].find(([,mark])=>mark==='green')?.[0];cached.lastAdvice={count:advice.count,starter:advice.starter,ready:advice.ready,decision:advice.decision,reason:advice.reason,areas:info.areas,flammability:info.flammability,rurality:info.rurality,requirements:info.requirements.length,unreadRequests:info.unreadRequests||0};}
 if(color)next.set(selected.node,color);
}
function renderArson(board){
 highlighted=syncHighlights(highlighted,new Map());
 const next=new Map();
 // Search document-wide for portalled menus, but only on the foreground Arson route.
 const menus=inventoryMenus();
 counters.inventorySlots=0;counters.arsonJobMatches=0;
 if(arsonMobileOpener?.menu&&!menus.includes(arsonMobileOpener.menu))arsonMobileOpener=null;
 const processed=new Set();
 if(menus.length)captureLayoutReport("arson",[...menus,...(arsonMobileOpener?.node&&visible(arsonMobileOpener.node)?[arsonMobileOpener.node]:[])],{menus:menus.length,confirmedJobs:arsonTargets.length});
 else if(arsonMobileOpener?.node&&visible(arsonMobileOpener.node)&&Date.now()-arsonMobileOpener.time<3000&&!mobileLayoutReports.has('arson'))captureLayoutReport("arson",[arsonMobileOpener.node],{menus:0,confirmedJobs:arsonTargets.length});
 for(const selector of menus){
  const {materials,locked}=arsonInventory(selector);counters.inventorySlots+=materials.length+locked.length;if(!materials.length&&!locked.length)continue;
  const job=arsonJobForSelector(selector,board)|| (board!==document?arsonJobForSelector(selector,document):null);
  if(job)counters.arsonJobMatches++;
  const rawInfo=job?arsonJobInfo(job):null;const identity=job&&(arsonRowIdentity(job)||job);const targetId=job&&arsonTargetForJob(job,arsonTargets)?.subID;let previous=identity&&arsonSelectionCache.get(identity);if(previous?.targetId!=null&&targetId!=null&&String(previous.targetId)!==String(targetId))previous=null;const info=rawInfo?arsonCachedInfo(rawInfo,previous,targetId):null;
  if(info&&!info.stage&&previous?.lastInfo?.stage==='stoke'){info.stage='stoke';if(!info.requirements.length)info.requirements=previous.lastInfo.requirements;}
  // An open selector can still show native requested/recommended flags; do not claim a job match or red transition if ambiguous.
  const pickerRole=arsonPickerRole(selector)||arsonMobileOpener?.menu===selector&&arsonMobileOpener.role||null;
  const advisory={...(info?.stage?info:{stage:'place',requirements:[],jobMatched:false}),pickerKeys:new Set(materials.map(x=>x.key))};
  const priorItems=pickerRole&&previous?.items?previous.items.filter(x=>(x.kind==='igniter'||x.kind==='damper'?x.kind:'fuel')!==pickerRole&&!materials.some(m=>m.key===x.key)):[];
  const rankedItems=[...materials,...priorItems.map(x=>locked.some(m=>m.key===x.key)?{...x,locked:true}:x)];
  const advice=holdArsonPending(rankArson(rankedItems,advisory),targetId??previous?.targetId);
  for(const m of materials){const color=advice.marks.get(m.key);if(color){next.set(m.button,color);const wrap=m.button.closest('[class*=itemCellWrap]')||m.wrap;if(wrap&&selector.contains(wrap)&&visible(wrap)&&wrap!==m.button&&wrap.getBoundingClientRect().width>=m.button.getBoundingClientRect().width-2&&wrap.getBoundingClientRect().height<=m.button.getBoundingClientRect().height+24)next.set(wrap,color);}}
  if(advice.postIgnition){for(const x of locked){next.set(x.button,'red');if(x.wrap&&visible(x.wrap))next.set(x.wrap,'red');}}
  if(!advice.postIgnition&&!advice.ready&&!advice.damp){const green=materials.find(m=>advice.marks.get(m.key)==='green'&&arsonFuels[m.key]);if(green)for(const x of locked)if(arsonFuels[x.key])next.set(x.button,'red');}
  // A picker with an unidentified job or phase should not show only red locks.
  if(info?.stage)for(const x of locked)if(!advice.postIgnition&&(advice.supportKind===x.kind||advice.ready&&arsonFuels[x.key])){next.set(x.button,'red');if(x.wrap&&visible(x.wrap))next.set(x.wrap,'red');}
  if(job&&info?.stage&&materials.length){const items=[...arsonMaterialSnapshot(materials),...rankedItems.slice(materials.length)],cached=previous||{};cached.items=items;cached.targetId=targetId??cached.targetId;cached.lastInfo=info;cached.recommendedMaterial=[...advice.marks].find(([,mark])=>mark==='green')?.[0];cached.lastAdvice={count:advice.count,starter:advice.starter,ready:advice.ready,decision:advice.decision,reason:advice.reason,areas:info.areas,flammability:info.flammability,rurality:info.rurality,requirements:info.requirements.length,unreadRequests:info.unreadRequests||0};cached.job=job;arsonSelectionCache.set(identity,cached);arsonMirrorSelection(job,items,info,menus,next,advice,cached);processed.add(job);}
 }
 // Retain selected-slot colour after the picker closes. Recompute from current job
 // requirements and confirmed placement data, not from a cached colour or timer.
 const visibleJobs=new Set([...board.querySelectorAll(arsonRows)].map(arsonJobRow));
 for(const cached of arsonSelectionCache.values())if(cached.job?.isConnected)visibleJobs.add(cached.job);
 for(const job of visibleJobs){
  if(processed.has(job)||!visible(job))continue;
  const identity=arsonRowIdentity(job)||job;const cached=arsonSelectionCache.get(identity);if(!cached)continue;
  cached.job=job;
  let info=arsonJobInfo(job);const targetId=arsonTargetForJob(job,arsonTargets)?.subID;if(cached.targetId!=null&&targetId!=null&&String(cached.targetId)!==String(targetId)){arsonSelectionCache.delete(identity);continue;}if(targetId!=null)cached.targetId=targetId;
  // Transient render states are not a completed job. Keep the prior stage only
  // when the selected material is still visibly present (checked by mirror).
  // Explicit non-material actions invalidate the old selection.
  const terminal=[...job.querySelectorAll('button,[role=button]')].filter(visible).some(e=>actionLabel(e).some(t=>/^(inquire|breach|plant|collect|finish)(?:\s+\d+)?$/.test(t)));
  if(terminal&&!info.stage){arsonSelectionCache.delete(identity);continue;}
  if(!info.stage&&!cached.lastInfo?.stage)continue;
  if(!info.stage)info={...cached.lastInfo,...info,stage:cached.lastInfo.stage,requirements:info.requirements.length?info.requirements:cached.lastInfo.requirements};
  // If a sparse update temporarily loses target metadata, the confirmed local
  // ledger is still linked by the previously matched native target ID.
  info=arsonCachedInfo(info,cached,targetId);
  arsonMirrorSelection(job,cached.items,info,menus,next,undefined,cached);
 }
 // Native virtual lists can briefly unmount rows during PLACE or scrolling.
 // Keep bounded job-keyed state; only paint nodes that are currently visible.
 // Reset on route change or a confirmed different job ID.
 while(arsonSelectionCache.size>200)arsonSelectionCache.delete(arsonSelectionCache.keys().next().value);
 if(next.size)style();arsonMarks=syncArson(arsonMarks,next);
}
// Arson only: remember the job on touch before native menus are created.
function captureArsonOpener(e){
 if(!e.isTrusted||!arsonHash()||!active())return;
 const menus=inventoryMenus();if(menus.some(m=>m.contains(e.target)))return;
 const job=arsonJobRow(e.target);if(!job||!visible(job))return;
 if(arsonMobileOpener?.node===job&&((e.type==='click'&&Date.now()-arsonMobileOpener.time<1500)||(e.type==='touchstart'&&arsonMobileOpener.eventType==='pointerdown'&&Date.now()-arsonMobileOpener.time<250)))return;
 arsonMobileOpener={node:job,identity:arsonRowIdentity(job),role:null,time:Date.now(),before:menus,eventType:e.type};
}
for(const type of ['pointerdown','touchstart'])document.addEventListener(type,captureArsonOpener,{capture:true,passive:true});
function captureArsonSelection(e,menu){
 const job=arsonJobForSelector(menu,document);if(!job)return;
 const {materials}=arsonInventory(menu);
 const selected=materials.find(m=>m.button.contains(e.target)||m.wrap?.contains(e.target));
 if(!selected||selected.locked||selected.phaseBlocked||selected.owned<=0)return;
 const identity=arsonRowIdentity(job)||job,items=arsonMaterialSnapshot(materials);
 const cached=arsonSelectionCache.get(identity)||{};
 const native=arsonNativeSelectedBox(job,[menu]);
 const prior=cached.pendingNativeSelection;
 const pendingNativeSelection=native&&(prior?.menu===menu&&prior.key===selected.key&&Date.now()-prior.time<800?prior:{
  key:selected.key,menu,time:Date.now(),before:arsonNativeSelectionState(native)
 });
 if(cached.nativeSelection?.key!==selected.key)delete cached.nativeSelection;
 arsonSelectionCache.set(identity,{...cached,job,items,pendingNativeSelection,selected:{key:selected.key,stock:selected.owned,manual:true},targetId:arsonTargetForJob(job,arsonTargets)?.subID??cached.targetId});
}
// Some compact selectors remove themselves during touchend, before click.
document.addEventListener('touchend',e=>{
 if(!e.isTrusted||!arsonHash()||!active())return;
 try{
  const menu=inventoryMenus().find(node=>node.contains(e.target));
  if(menu)captureArsonSelection(e,menu);
 }catch{}
},{capture:true,passive:true});
// Arson only: remember which visible inventory cell the player manually selects.
document.addEventListener('click',e=>{
 if(!e.isTrusted||!arsonHash()||!active())return;
 try{
 const action=e.target?.closest?.('button,[role=button]');
 const origin=e.target?.closest?.('[class*=itemCellWrap], [class*=itemCell_], [class*=itemSelect], [class*=materialCell], [data-arson-selected], [data-item-id]')||action;
 if(origin&&!inventoryMenus().some(m=>m.contains(origin))){const job=arsonJobRow(origin);const labels=actionLabel(origin);const isMaterial=origin.hasAttribute('data-arson-selected')||/itemCell|itemSelect|materialCell/i.test(String(origin.className))||labels.some(label=>/\b(?:select|change|choose)\s+(?:an?\s+)?(?:material|fuel|item|igniter|dampener)\b/.test(label));if(job&&isMaterial){if(arsonMobileOpener?.node===job&&Date.now()-arsonMobileOpener.time<1500){arsonMobileOpener.role=labels.map(arsonRole).find(Boolean)||arsonMobileOpener.role;}else arsonMobileOpener={node:job,identity:arsonRowIdentity(job),role:labels.map(arsonRole).find(Boolean),time:Date.now(),before:inventoryMenus()};}else if(job&&action&&!isMaterial&&arsonControlActions(action).length)arsonMobileOpener=null;}
 if(action&&arsonControlActions(action).includes('place')){
  arsonPendingPlace=null;
  const job=arsonJobRow(action);const cached=job&&arsonSelectionCache.get(arsonRowIdentity(job)||job);
  if(cached?.selected){cached.selected.keepAfterPlace=true;
   if(arsonFuels[cached.selected.key]&&Number.isSafeInteger(cached.selected.stock)&&cached.selected.stock>0){
    const info=arsonCachedInfo(arsonJobInfo(job),cached,cached.targetId);
    arsonPendingPlace={cache:cached,key:cached.selected.key,stock:cached.selected.stock,count:info.placements[cached.selected.key]||0,time:Date.now(),before:arsonResultBadges()};
   }
  }
 }else if(action&&actionLabel(action).some(t=>arsonActionName(t)||/^(?:inquire|breach|plant|collect|finish)(?:\s+\d+)?$/.test(t)))arsonPendingPlace=null;
 for(const menu of inventoryMenus())if(menu.contains(e.target))captureArsonSelection(e,menu);
 }catch{};
},true);
function cachedAdvice(t,compute=true){if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return {label:'Target expired — refresh manually',index:-1,choices:[]};const k=JSON.stringify([getScamGoal(),t.scamMethod,t.pip,t.bar,t.multiplierUsed,t.turns,t.temptationAttempt,t.sensitivityAttempt,t.hesitationAttempt,t.concernAttempt,t.calibration,t.expire,t.recentScamStates]);if(compute&&!solutionCache.has(k)){if(solutionCache.size>=300)solutionCache.delete(solutionCache.keys().next().value);solutionCache.set(k,scamAdvice(t));}return solutionCache.get(k);}
// Compact native response bubbles have no guaranteed ARIA link to their row.
function compactScamPanels(){
 const groups=new Set();
 const seeds=document.querySelectorAll(scamNativeCompactControl+','+scamNativeCompactPanel);
 for(const node of seeds){
  if(!visible(node))continue;
  for(let p=node,d=0;p&&d<5&&!p.matches(scamRows);p=p.parentElement,d++){
   if(p===document.body||p===document.documentElement||p.querySelector(scamRows))break;
   const r=p.getBoundingClientRect();if(r.width>Math.max(650,window.innerWidth)||r.height>160)continue;
   if(compactControlGroup(p).length!==5||!p.matches(scamNativeCompactPanel)&&!p.querySelector(scamNativeCompactControl))continue;
   groups.add(p);break;
  }
 }
 return [...groups].filter(p=>![...groups].some(q=>p!==q&&p.contains(q)));
}
function scamTapIdentity(card){
 const id=card.getAttribute('data-sub-id')||card.getAttribute('data-target-id');
 const emails=new Set(String(card.innerText??card.textContent??'').toLowerCase().match(/[a-z0-9.!#$%&'*+/=?^`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/g)||[]);
 return {id:/^\d+$/.test(id||'')?id:null,email:emails.size===1?[...emails][0]:null};
}
function scamPopupDistance(group,anchor){
 const box=group.getBoundingClientRect(),control=anchor.getBoundingClientRect();
 const x=control.left+control.width/2;
 if(box.width<88||box.width>Math.min(window.innerWidth,460)||box.height<15||box.height>96||
    control.width<12||control.height<12||control.width>control.height*1.55||x<box.left-10||x>box.right+10)return null;
 // The toolbar sits just above (or below) the question button, even when the
 // result text makes the enclosing crime card extend far beyond the button.
 const gap=box.top+box.height/2<control.top+control.height/2?control.top-box.bottom:box.top-control.bottom;
 return gap>=-Math.min(12,control.height*.4)&&gap<=Math.max(22,control.height*.8)?Math.abs(gap):null;
}
function renderedScamControl(button){
 const rect=button.getBoundingClientRect();
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
 const hit=document.elementFromPoint(x,y);
 return !!hit&&(button===hit||button.contains(hit));
}
function findUnlabelledScamPanel(board){
 const opener=scamMobileOpener;
 const nativeTriggers=[...board.querySelectorAll(scamControls)].filter(e=>visible(e)&&scamOpensResponses(e));
 const triggers=[...new Set([...(opener?.control?.isConnected?[opener.control]:[]),...nativeTriggers])];
 const anchors=triggers.flatMap(control=>{
  const card=control.closest(scamRows);
  if(!card||control.getAttribute('aria-expanded')==='false'||!renderedScamControl(control))return [];
  const target=targetForCard(card,state.targets);
  return target?.bar?[{control,card,target}]:[];
 });
 if(!anchors.length)return null;
 const groups=new Map(),seen=new Set();
 for(const button of document.querySelectorAll(scamControls)){
  if(!visible(button)||scamOpensResponses(button))continue;
  const rect=button.getBoundingClientRect();
  if(!anchors.some(({control})=>{const at=control.getBoundingClientRect();return Math.abs(rect.top-at.top)<=130&&Math.abs(rect.left-at.left)<=330;}))continue;
  for(let panel=button.parentElement,depth=0;panel&&depth<5&&!seen.has(panel)&&panel!==document.body;panel=panel.parentElement,depth++){
   seen.add(panel);
   if(!anchors.some(({control})=>!panel.contains(control)&&scamPopupDistance(panel,control)!==null))continue;
   const choices=compactControlGroup(panel);
   if(choices.length!==5||!choices.every(renderedScamControl))continue;
   const boxes=choices.map(e=>e.getBoundingClientRect()),widths=boxes.map(box=>box.width);
   const gaps=boxes.slice(1).map((box,i)=>box.left-boxes[i].right);
   if(boxes.some(box=>box.width<16||box.width>72||box.width/box.height<.72||box.width/box.height>1.38)||
      Math.max(...widths)-Math.min(...widths)>8||gaps.some(gap=>gap<-2||gap>Math.max(...widths)*.65))continue;
   const owner=panel.closest(scamRows);
   const ownerTarget=owner?targetForCard(owner,state.targets):null;
   const candidates=anchors.flatMap(anchor=>{
    if(panel.contains(anchor.control)||ownerTarget&&ownerTarget!==anchor.target)return [];
    const distance=scamPopupDistance(panel,anchor.control);
    return distance===null?[]:[{...anchor,distance}];
   }).sort((a,b)=>a.distance-b.distance);
   if(candidates[0]&&(!candidates[1]||candidates[1].distance-candidates[0].distance>8))groups.set(panel,candidates[0]);
  }
 }
 const innermost=[...groups].filter(([panel])=>![...groups.keys()].some(other=>panel!==other&&panel.contains(other)));
 if(innermost.length!==1)return null;
 const [panel,{card,control,target}]=innermost[0];
 scamMobileOpener={card,control,panel,subject:{email:norm(target.email),id:target.subID==null?null:String(target.subID)},before:new Map(),time:Date.now(),eventType:'layout'};
 return panel;
}
function paintScamRing(button){
 if(!button){scamRing?.remove();return;}
 if(!scamRing){scamRing=document.createElement('i');scamRing.id='ach-pda-ring';scamRing.setAttribute('aria-hidden','true');}
 if(!scamRing.isConnected)document.documentElement.append(scamRing);
 const rect=button.getBoundingClientRect();
 for(const [key,value] of Object.entries({left:rect.left,top:rect.top,width:rect.width,height:rect.height})){
  const pixels=`${Math.round(value*10)/10}px`;
  if(scamRing.style[key]!==pixels)scamRing.style[key]=pixels;
 }
}
function findCompactScamPanel(){
 const opener=scamMobileOpener;
 if(!opener||!visible(opener.card))return null;
 const open=opener.control.isConnected?opener.control.getAttribute('aria-expanded'):null;
 if(open==='false')return null;
 const opening=Date.now()-opener.time<=2500;
 if(!opening&&!opener.panel)return null;
 const panels=compactScamPanels();
 if(opener.panel&&!panels.includes(opener.panel)&&!opening){scamMobileOpener=null;return null;}
 const row=opener.card.getBoundingClientRect();
 const candidates=panels.filter(panel=>{
  const box=panel.getBoundingClientRect();
  if(Math.min(Math.abs(box.bottom-row.top),Math.abs(box.top-row.bottom))>110&&!(box.top<row.bottom&&box.bottom>row.top))return false;
  if(box.right<=row.left||box.left>=row.right)return false;
  const before=opener.before.get(panel);
  const moved=before&&(Math.abs(box.top-before.top)>8||Math.abs(box.left-before.left)>8);
  if(before&&!moved&&panel!==opener.panel&&open!=='true'&&!opener.card.contains(panel))return false;
  const owner=panel.closest(scamRows);if(owner&&!opener.card.contains(owner)&&!owner.contains(opener.card))return false;
  const refs=[...document.querySelectorAll(scamPanelRefs)].filter(e=>visible(e)&&e.getAttribute('aria-expanded')!=='false');
  return !refs.some(e=>!opener.card.contains(e)&&scamReferences(e,'aria-controls','aria-owns').some(id=>{const n=document.getElementById(id);return n&&(n===panel||n.contains(panel));}));
 });
 if(candidates.length!==1)return null;
 opener.panel=candidates[0];return opener.panel;
}
function compactScamPanel(card,target,panel){
 const opener=scamMobileOpener;
 if(!panel||!opener||!opener.card.contains(card)&&!card.contains(opener.card))return null;
 if(opener.subject.email&&opener.subject.email!==norm(target.email)||
    opener.subject.id&&opener.subject.id!==String(target.subID))return null;
 // When Torn has published the board, confirm that the tapped row still shows this target.
 const matched=targetForCard(opener.card,state.targets);return (matched===target||target.source==='visible'&&matched&&norm(matched.email)===norm(target.email)&&String(matched.subID)===String(target.subID))?panel:null;
}
function sameScamBoard(a,b){
 return !!a&&(a===b||sameTarget(a,b)&&a.pip===b.pip&&a.turns===b.turns&&a.multiplierUsed===b.multiplierUsed&&JSON.stringify(a.bar)===JSON.stringify(b.bar));
}
const scamSelectedBoxes='[data-selected-response],[class*="selectedResponse" i],[class*="responseSelector" i],[class*="responseSelectButton" i]';
function scamSelectionBox(card,preferred,choice){
 if(preferred&&preferred!==choice&&card.contains(preferred)&&visible(preferred))return preferred;
 const controls=[...card.querySelectorAll(scamControls)].filter(node=>node!==choice&&visible(node));
 const explicit=controls.filter(node=>node.matches(scamSelectedBoxes)||scamOpensResponses(node));
 if(explicit.length)return explicit.length===1?explicit[0]:null;
 const response=controls.filter(node=>node.matches(scamChoiceControls));
 return response.length===1?response[0]:null;
}
function scamSelectionStamp(control){
 const icons=[control,...control.querySelectorAll('svg,use,img,[class*="icon" i],[class*="emoji" i],[style]')].slice(0,10);
 return JSON.stringify([norm(control.textContent),control.getAttribute('data-selected-response'),control.getAttribute('aria-label'),control.getAttribute('title'),icons.map(node=>{
  const css=getComputedStyle(node);
  return [node===control?null:node.getAttribute('class'),node.getAttribute('src'),node.getAttribute('href')||node.getAttribute('xlink:href'),css.backgroundImage,css.backgroundPosition,css.maskImage];
 })]);
}
function captureScamSelection(e){
 const choice=e.target?.closest?.('[data-ach-next="1"]');
 const owner=scamChoiceOwners.get(choice);
 if(!owner||!visible(choice))return false;
 const {card,target,index}=owner;
 const tapped=scamMobileOpener?.card;
 const preferred=tapped&&(tapped.contains(card)||card.contains(tapped))?scamMobileOpener.control:null;
 const opener=scamSelectionBox(card,preferred,choice);
 if(!opener||opener.contains(choice))return false;
 const key=norm(target.email),time=Date.now();
 const last=scamSelections.get(key);
 if(last?.choice===choice&&time-last.time<500)return true;
 const before=scamSelectionStamp(opener);
 const applied=last?.index===index&&last.applied===before&&sameScamBoard(last.target,target)?before:null;
 scamSelections.set(key,{opener,choice,target,index,time,before,applied});
 schedule();
 return true;
}
function scamSelectedRecommendation(card,target,index){
 if(index<0||index>=names.length)return null;
 const labelled=[...card.querySelectorAll(scamControls)].filter(button=>visible(button)&&actionLabel(button).some(label=>scamSelectedLabel.test(label)));
 if(labelled.length===1){
  const indexes=scamControlIndexes(labelled[0]);
  return indexes.size===1&&indexes.has(index)?labelled[0]:null;
 }
 const key=norm(target.email),selection=scamSelections.get(key);
 if(!selection)return null;
 if(!sameScamBoard(selection.target,target)||!selection.applied&&Date.now()-selection.time>4000){
  scamSelections.delete(key);
  return null;
 }
 if(index!==selection.index)return null;
 const control=scamSelectionBox(card,selection.opener,selection.choice);
 if(!control||norm(control.textContent)==='?')return null;
 const labels=scamControlIndexes(control);
 if(labels.size&&(!labels.has(index)||labels.size>1))return null;
 const stamp=scamSelectionStamp(control);
 if(selection.applied)return stamp===selection.applied?control:null;
 // Torn confirms the selection by changing the box itself. Closing the popup
 // or toggling aria-expanded alone does not confirm a choice.
 if(stamp===selection.before&&!labels.has(index))return null;
 selection.applied=stamp;
 return control;
}
function captureScamOpener(e){
 if(!e.isTrusted||!scammingHash()||!active())return;
 if(captureScamSelection(e))return;
 if(scamMobileOpener?.panel?.contains(e.target))return;
 const card=e.target?.closest?.(scamRows);
 const node=e.target?.closest?.('button,[role=button],[class*=response],[class*=Response]')||e.target;
 if(e.type==='click'&&scamMobileOpener&&scamMobileOpener.eventType!=='layout'&&Date.now()-scamMobileOpener.time<750&&!card)return;
 if(!card||!node||!card.contains(node)){scamMobileOpener=null;return;}
 // Capture before the native touch handler opens the popup. Do not overwrite
 // that snapshot when a subsequent synthetic click follows the same touch.
 if(scamMobileOpener?.card===card&&((e.type==='click'&&Date.now()-scamMobileOpener.time<1500)||(e.type==='touchstart'&&scamMobileOpener.eventType==='pointerdown'&&Date.now()-scamMobileOpener.time<250)))return;
 lastScamTap={card,time:Date.now()};
 const panels=compactScamPanels();
 if(panels.some(panel=>panel.contains(node))||node.closest(scamResponse)&&compactControlGroup(card).some(button=>button.contains(node)))return;
 const target=targetForCard(card,state.targets);
 const subject=scamTapIdentity(card);
 if(!subject.id&&!subject.email&&target){subject.email=norm(target.email);subject.id=target.subID==null?null:String(target.subID);}
 scamMobileOpener=subject.id||subject.email?{card,control:node,subject,
  before:new Map(panels.map(panel=>[panel,panel.getBoundingClientRect()])),panel:null,time:Date.now(),eventType:e.type}:null;
 schedule();
}
for(const type of ['pointerdown','touchstart','click'])document.addEventListener(type,captureScamOpener,{capture:true,passive:true});
function captureScamLayout(force=false){
 const prior=mobileLayoutReports.get('scamming');
 const tapped=lastScamTap&&visible(lastScamTap.card)?lastScamTap.card:null;
 if(!force&&prior&&!tapped)return;
 const board=root();
 if(!tapped&&!board)return;
 const panels=compactScamPanels();
 const anchor=tapped||[...board.querySelectorAll('.crime-option')].find(visible)||board;
 if(!force&&!panels.length&&prior&&(!tapped||Date.now()-lastScamTap.time>3000))return;
 const r=anchor.getBoundingClientRect();
 const extras=[...document.querySelectorAll('[class*=response i],[class*=popover i],[class*=tooltip i],[role=dialog],[role=menu],[role=listbox]')].filter(e=>{if(!visible(e)||e.closest(scamRows)||e.closest('[data-ach-help-route]'))return false;const q=e.getBoundingClientRect();return q.width>=100&&q.height>=20&&q.height<=180&&Math.abs(q.top-r.top)<180;});
 const candidates=[...new Set([...panels,...extras.filter(x=>!panels.some(p=>p.contains(x)||x.contains(p)))])];
 const nearby=candidates.filter(e=>{const q=e.getBoundingClientRect();return Math.abs(q.top-r.top)<180;});
 const ownedChoices=[...anchor.querySelectorAll(scamChoiceControls)].filter(button=>visible(button)&&!scamOpensResponses(button)).length;
 if(prior&&!nearby.length&&ownedChoices<5&&(prior.details.nearby||prior.details.ownedChoices>=5))return;
 captureLayoutReport('scamming',[anchor,...nearby],{panels:panels.length,nearby:nearby.length,ownedChoices,tapped:!!tapped,confirmedBoards:state.targets.filter(t=>goodBoard(t.bar)).length,linked:!!scamMobileOpener?.panel,matchedRows:counters.matchedRows,noButton:counters.scamNoButton,numberedAdvice:scamBadges.size});
}
function scamBadgeAnchor(card,email){
 const address=norm(email);
 const candidates=[...card.querySelectorAll('[class*="email" i],a[href^="mailto:"],span,div,p')];
 const exact=candidates.filter(node=>visible(node)&&[node.textContent,node.getAttribute('aria-label'),node.getAttribute('title'),node.getAttribute('href')?.match(/^mailto:([^?]+)/i)?.[1]].some(value=>norm(value).replace(/^e-?mail:\s*/, '')===address));
 return exact.find(node=>!exact.some(other=>other!==node&&node.contains(other)));
}
function render() {
 syncRoute();
 counters.renders++;
 if (!active()) return;
 if (arsonHash()) { try {renderArson([...document.querySelectorAll('.arson-root, [class*="arsonRoot_"]')].find(visible) || document);} catch(error){arsonError=String(error?.message||error); } return; }
 clearArsonNotes();
 if (needsRefresh || !state.targets.length || responseRoute()!=='12') { if(scammingHash())captureScamLayout();cleanup(); return; }
 const board = root() || (scammingHash()?document:null);
 if (!board) { cleanup(); return; }
 style();
 const next = new Map(),badges=new Map(),owners=new Map();
 const showBadges=achPdaForeground()===true||window.innerWidth<=784;
 const compactPanel=scammingHash()?(findCompactScamPanel()||(showBadges?findUnlabelledScamPanel(board):null)):null;
 const boardEmails=new Set(state.targets.map(target=>norm(target.email)));
 for(const email of scamSelections.keys())if(!boardEmails.has(email))scamSelections.delete(email);
 counters.matchedRows=0;
 counters.scamUnmatched=counters.scamNoBoard=counters.scamNoAdvice=counters.scamNoButton=counters.scamOpeningRetries=counters.scamOccupiedPipRecoveries=0;
 counters.scamDPStates=counters.scamDPCacheHits=counters.scamDPLimits=counters.scamFallbacks=0;counters.scamDPReasons={};
 const candidateCards=[...board.querySelectorAll(scamRows)].filter(visible);
 const matchedCards=candidateCards.map(card=>({card,target:targetForCard(card,state.targets)}));
 for (const {card,target:matched} of matchedCards) {
  let target=matched;
  if(target&&matchedCards.some(other=>other.target===target&&other.card!==card&&card.contains(other.card)))continue;
  if (!target) {counters.scamUnmatched++;continue;}
  if(!goodBoard(target.bar)||!Number.isInteger(target.pip)||target.pip<0||target.pip>49){const recovered=scamTargetFromBoard(card,target);if(recovered)target={...target,...recovered};}
  if (!goodBoard(target.bar)||!Number.isInteger(target.pip)||target.pip<0||target.pip>49) {counters.scamNoBoard++;const anchor=scamBadgeAnchor(card,target.email);if(anchor)badges.set(anchor,{target,choice:'Read / wait',always:true});continue;}
  counters.matchedRows++;
  const keepWhileBusy = button => sameScamBoard(highlighted.get(button),target);
  let advice=cachedAdvice(target);
  if(advice.openingRetry||advice.extendedRetry)counters.scamOpeningRetries++;
  if(advice.caution)counters.scamFallbacks++;
  if(advice.engine==='dp'){const d=advice.suspicion||{};counters.scamDPStates+=d.states||0;counters.scamDPCacheHits+=d.cacheHits||0;if(d.truncated)counters.scamDPLimits++;if(advice.index<0&&advice.reason)counters.scamDPReasons[advice.reason]=(counters.scamDPReasons[advice.reason]||0)+1;}
  const panel=compactScamPanel(card,target,compactPanel);
  let native=nativeAction(card,advice,keepWhileBusy,panel);
  let button=native||scamSelectedRecommendation(card,target,advice.index);
  // A second path to high is useful only if its own native control can be
  // identified on this target. Preserve the usual numbered cue for closed menus.
  if(!button&&(advice.caution||advice.selected?.highPayout>0||getScamGoal()==='experience')){
   for(const choice of advice.choices){
    if(choice.index===advice.index||choice.red>0||choice.soft>0||!advice.caution&&getScamGoal()==='payout'&&choice.highPayout<=0)continue;
    native=nativeAction(card,choice,keepWhileBusy,panel);
    button=native||scamSelectedRecommendation(card,target,choice.index);
    if(!button)continue;
    advice={...advice,index:choice.index,selected:choice,fallback:advice.fallback||choice.completion<1-1e-9};
    break;
   }
  }
  if(native&&advice.index>=0)owners.set(native,{card,target,index:advice.index});
  scamHistoryRecommendations.set(target,advice);
  const anchor=scamBadgeAnchor(card,target.email)||card;
  const resolve=advice.concern?.some(x=>x.viable);
  if (button) next.set(button, target);
  else if(advice.index<0&&!resolve)counters.scamNoAdvice++;
  else {counters.scamNoButton++;if(advice.index>=0)counters.scamDPReasons['Native control unavailable']=(counters.scamDPReasons['Native control unavailable']||0)+1;}
  if(button&&advice.caution)badges.set(anchor,{target,choice:advice.caution==='Explore'?'Explore: payout unknown':'Plan: recheck',always:true});
  else if(!button&&resolve)badges.set(anchor,{target,choice:'Resolve',always:true});
  else if(!button&&advice.index>=0)badges.set(anchor,{target,choice:String(advice.index+1)});
  else if(!button)badges.set(anchor,{target,choice:/hesitation/i.test(advice.label)?'Wait':/expired/i.test(advice.label)?'Expired':/waiting for board/i.test(advice.label)?'Read / wait':advice.reason==='No viable response'||advice.reason==='Target failed'?'Skip':advice.reason?'Stop: '+advice.reason:'Inspect / stop',always:true});
 }
 highlighted = syncHighlights(highlighted, next);
 scamChoiceOwners=owners;
 const displayed=showBadges&&[...next.keys()].filter(renderedScamControl);
 const focusedChoice=displayed&&(displayed.find(button=>compactPanel?.contains(button))||displayed.find(button=>{
  const target=next.get(button);
  return !owners.has(button)||scamSelections.get(norm(target.email))?.opener===button;
 })||(displayed.length===1?displayed[0]:null));
 paintScamRing(focusedChoice);
 const targetsWithRings=new Set(next.values());
 updateScamBadges(new Map([...badges].filter(([,badge])=>badge.always||!targetsWithRings.has(badge.target)).map(([node,badge])=>[node,badge.choice])));
 if(scammingHash())captureScamLayout();
}
let renderQueued = false;
function schedule() {
 if (renderQueued || !active()) return;
 renderQueued = true;
 // Both board insertion and fresh data can arrive independently before the next paint.
 achMicrotask(() => { renderQueued = false; try { render(); } catch(error) { counters.errors++; runtimeError=String(error?.name||'Error'); } });
}
achRefreshScamAdvice=()=>{solutionCache.clear();scamHistoryRecommendations=new WeakMap();if(active()){cleanup();schedule();}};
function invalidateRequests() {
 epoch++;
 waiting.clear();pendingArsonActions.clear();
 releaseFocusWaiters();
}
function resetRoute() {
 lastScamTap=null;
 scamMobileOpener=null;
 scamSelections.clear();
 arsonMobileOpener=null;
 invalidateRequests();
 needsRefresh = false;
 state.targets = [];
 arsonTargets = [];
 arsonStock.clear();
 arsonPlacementLedger.clear();
 solutionCache.clear();
 cleanup();
}
function suspend() {
 scamMobileOpener=null;
 paintScamRing(null);
 arsonMobileOpener=null;
 if(arsonHash())arsonPendingPlace=null;
 if (waiting.size) {if(arsonHash()){arsonTargets=[];arsonStock.clear();}else needsRefresh=true;}
 invalidateRequests();
 interaction = 0;
 // Leave static DOM marks untouched; do not inspect or render an unfocused page.
}
function resume() {
 if(!active())return;
 windowFocused = true;
 interaction = Date.now();
 releaseFocusWaiters();
 schedule();
}
const runtimeRoute=()=>responseRoute()??achRoute();
let lastRoute=runtimeRoute(),lastNativeForeground=achPdaForeground();
function syncRoute() {
 const route=runtimeRoute();
 if(route!==lastRoute)resetRoute();
 if(route!==lastRoute&&active())interaction=Date.now();
 lastRoute=route;
}
function changeRoute(){syncRoute();schedule();}
for (const type of ['pointerdown','touchstart','keydown','click','wheel']) {
 document.addEventListener(type, event => { if (event.isTrusted && visibleCrimes() && (document.hasFocus() || achTouchActive() || achPdaForeground()===true)) resume(); }, {capture:true,passive:true});
}
window.addEventListener('blur', () => { if(achPdaForeground()!==true){windowFocused = false; suspend();} });
function syncNativeFocus(){
 const foreground=achPdaForeground();
 if(foreground===lastNativeForeground)return;
 lastNativeForeground=foreground;
 if(foreground===false){windowFocused=false;suspend();}
 else if(foreground===true&&active()){
  resume();
  achUpdateHelp?.();
 }
}
window.addEventListener('tornpda:tabState',syncNativeFocus);
window.addEventListener('focus', resume);
window.addEventListener('pagehide',()=>{windowFocused=false;suspend();});
window.addEventListener('pageshow',()=>{if(achActive())resume();});
document.addEventListener('freeze',()=>{windowFocused=false;suspend();});
document.addEventListener('resume',resume);
window.addEventListener('resize', schedule);
window.addEventListener('scroll',()=>{if(scammingHash()&&scamRing?.isConnected)schedule();},{capture:true,passive:true});
window.visualViewport?.addEventListener('resize',schedule);
window.addEventListener('hashchange', changeRoute);
window.addEventListener('popstate', changeRoute);
document.addEventListener('visibilitychange', () => {
 if (document.visibilityState !== 'visible') {windowFocused=false;suspend();}
 else if (achActive()) resume();
});

const observer = new MutationObserver(schedule);
observer.observe(document, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:[
 'class','style','disabled','aria-disabled','aria-hidden','aria-label','aria-expanded','aria-controls','aria-owns','aria-labelledby','aria-describedby','aria-selected','role','href','id','title','hidden','inert','open',
 'data-sub-id','data-target-id','data-arson-role','data-item-id','data-item-name','data-item-flag','data-quantity','data-count','data-locked','data-ach-next','data-ach-arson'
]});
setInterval(() => {
 if (!highlighted.size) return;
 if (!active()) return;
 else if ([...highlighted.values()].some(t => validNum(t?.expire) && t.expire > 0 && t.expire <= Date.now()/1000)) schedule();
}, 1000);
// Retry visible native DOM markers on either crime; no network polling.
setInterval(()=>{
 syncNativeFocus();
 if(!active())return;
 syncRoute();
 if(responseRoute()){
  if(focusWaiters.size)releaseFocusWaiters();
  schedule();
 }
},750);
w.ACH_LAYOUT_REPORT=()=>{
 const route=achRoute();
 if(active()&&route==='scamming')captureScamLayout(true);
 const diagnostics=w.ACH_DIAGNOSTICS();
 if(route==='scamming'&&diagnostics.foreground)diagnostics.numberedScamAdvice=scamBadges.size;
 return {diagnostics,layout:mobileLayoutReports.get(route)||null,recentLayouts:Object.fromEntries(mobileLayoutReports)};
};
w.ACH_DIAGNOSTICS=()=>{const foreground=active();const result={version:'1.2.50',progressStorage:progressStore.mode,savedScams:Object.keys(progress.scams).length,savedArsonJobs:Object.keys(progress.arson).length,foreground,visible:document.visibilityState==='visible',crimesRoute:onCrimes(),focused:document.hasFocus(),touchActive:achTouchActive(),nativePdaForeground:achPdaForeground(),fetchHook:w.fetch===installedFetch,css:!!document.getElementById('ach-css'),counters:{...counters},runtimeError,arsonError:arsonError?'Arson render error':null};if(!foreground)return result;const menus=arsonHash()?inventoryMenus():[];return {...result,route:arsonHash()?'arson':scammingHash()||root()?'scamming':'other',scammingRows:root()?.querySelectorAll('.crime-option').length||0,responseButtons:root()?.querySelectorAll('.response-type-button').length||0,scammingMarks:highlighted.size,scamCompactPopup:!!scamMobileOpener?.panel?.isConnected,confirmedBoards:state.targets.filter(t=>goodBoard(t.bar)).length,needsRefresh,arsonHeadings:arsonHash()?inventoryHeadings(document).length:0,arsonMenus:menus.length,arsonMaterials:menus.map(m=>arsonInventory(m).materials.length),arsonMarks:arsonMarks.size,arsonTrackedPlacements:[...arsonPlacementLedger.values()].reduce((n,x)=>n+Object.values(x).reduce((a,b)=>a+b,0),0),arsonSelectedJobs:[...arsonSelectionCache.values()].filter(x=>x.selected).length,arsonThresholds:[...arsonSelectionCache.values()].filter(x=>x.lastAdvice).map(x=>x.lastAdvice),arsonColors:[...arsonMarks.values()].reduce((a,c)=>(a[c]=(a[c]||0)+1,a),{}),scamSolverEligible:state.targets.filter(t=>goodBoard(t.bar)&&Number.isInteger(t.pip)&&achOwn(tiers,methodKey(t.scamMethod))).length};};
// A trusted hotkey captures structural counts while the game, not DevTools, has focus.
document.addEventListener('keydown',e=>{if(e.isTrusted&&e.altKey&&e.shiftKey&&e.code==='KeyD'&&active()){try{const report=w.ACH_DIAGNOSTICS();console.info('[ACH diagnostic] '+JSON.stringify(report));}catch{console.info('[ACH diagnostic] Failed to inspect active layout');}}},true);
console.info('[ACH 1.2.50] Loaded. Alt+Shift+D in the game logs structural counts.');
schedule();
})();

// ACH Pickpocketing module: independent DOM-only advisor. No changes to Scamming or Arson.
(function () {
'use strict';
const clean = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');
// Reference rules adapted from Crime Morale 1.4.15, tobytorn [1617955], MIT.
// Preserve its exact target/activity/build combinations; ACH maps the six tiers to three colours.
const PP_CYCLING = 0;
const PP_DISTRACTED = 34; // eslint-disable-line no-unused-vars
const PP_MUSIC = 102;
const PP_LOITERING = 136;
const PP_PHONE = 170;
const PP_RUNNING = 204;
const PP_SOLICITING = 238; // eslint-disable-line no-unused-vars
const PP_STUMBLING = 272;
const PP_WALKING = 306;
const PP_BEGGING = 340;

const PP_SKINNY = 'Skinny';
const PP_AVERAGE = 'Average';
const PP_ATHLETIC = 'Athletic';
const PP_MUSCULAR = 'Muscular';
const PP_HEAVYSET = 'Heavyset';
const PP_ANY_BUILD = [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC, PP_MUSCULAR, PP_HEAVYSET];

const PP_MARKS = {
  'Drunk Man': { level: 1, status: [PP_STUMBLING], build: PP_ANY_BUILD },
  'Drunk Woman': { level: 1, status: [PP_STUMBLING], build: PP_ANY_BUILD },
  'Homeless Person': { level: 1, status: [PP_BEGGING], build: [PP_AVERAGE] },
  Junkie: { level: 1, status: [PP_STUMBLING], build: PP_ANY_BUILD },
  'Elderly Man': { level: 1, status: [PP_WALKING], build: [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC, PP_HEAVYSET] },
  'Elderly Woman': { level: 1, status: [PP_WALKING], build: [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC, PP_HEAVYSET] },

  'Young Man': { level: 2, status: [PP_MUSIC], build: [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC] },
  'Young Woman': { level: 2, status: [PP_PHONE], build: [PP_SKINNY, PP_AVERAGE, PP_HEAVYSET] },
  Student: { level: 2, status: [PP_PHONE], build: [PP_SKINNY, PP_AVERAGE] },
  'Classy Lady': {
    level: 2,
    status: [PP_PHONE, PP_WALKING],
    build: [PP_SKINNY, PP_HEAVYSET],
    bestBuild: [PP_HEAVYSET],
  },
  Laborer: { level: 2, status: [PP_PHONE], build: PP_ANY_BUILD },
  'Postal Worker': { level: 2, status: [PP_WALKING], build: [PP_AVERAGE] },

  'Rich Kid': {
    level: 3,
    status: [PP_WALKING, PP_PHONE],
    build: [PP_SKINNY, PP_ATHLETIC, PP_HEAVYSET],
    bestBuild: [PP_ATHLETIC],
  },
  'Sex Worker': { level: 3, status: [PP_PHONE], build: [PP_SKINNY, PP_AVERAGE], bestBuild: [PP_AVERAGE] },
  Thug: { level: 3, status: [PP_RUNNING], build: [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC], bestBuild: [PP_SKINNY] },

  Businessman: {
    level: 4,
    status: [PP_PHONE],
    build: [PP_AVERAGE, PP_MUSCULAR, PP_HEAVYSET],
    bestBuild: [PP_MUSCULAR, PP_HEAVYSET],
  },
  Businesswoman: {
    level: 4,
    status: [PP_PHONE],
    build: [PP_SKINNY, PP_AVERAGE, PP_ATHLETIC],
    bestBuild: [PP_ATHLETIC],
  },
  'Gang Member': {
    level: 4,
    status: [PP_LOITERING],
    build: [PP_AVERAGE, PP_ATHLETIC, PP_MUSCULAR],
    bestBuild: [PP_AVERAGE],
  },
  Jogger: { level: 4, status: [PP_WALKING], build: [PP_ATHLETIC, PP_MUSCULAR], bestBuild: [PP_MUSCULAR] },
  Mobster: { level: 4, status: [PP_WALKING], build: [PP_SKINNY] },

  Cyclist: { level: 5, status: [PP_CYCLING], build: ['1.52 m', `5'0"`, '1.62 m', `5'4"`] },
  'Police Officer': {
    level: 6,
    status: [PP_RUNNING],
    build: PP_ANY_BUILD,
    bestBuild: [PP_SKINNY, '1.52 m', `5'0"`, '1.62 m', `5'4"`],
  },
};
const marks = new Map(Object.entries(PP_MARKS).map(([name,rule])=>[name.toLowerCase(),rule]));
const spriteActivities={0:'cycling',34:'distracted',102:'listening to music',136:'loitering',170:'on phone',204:'running',238:'soliciting',272:'stumbling',306:'walking',340:'begging'};
function parsePickSprite(raw){const m=String(raw??'').trim().match(/^(-?\d+)px$/);return m?spriteActivities[-Number(m[1])]||'':'';}
const builds = ['average','athletic','skinny','muscular','heavyset'];
const activities = ['listening to music','on the phone','on phone','distracted','stumbling','walking','loitering','running','cycling','jogging','begging','soliciting','working','standing'];
const buildPatterns=builds.map(key=>[key,new RegExp('(?:^|[^a-z])'+key+'(?=$|[^a-z])')]);
const activityPatterns=activities.map(key=>[key,new RegExp('(?:^|[^a-z])'+key+'(?=$|[^a-z])')]);
const namePatterns=[...marks.keys()].map(key=>[key,new RegExp('^'+key+'\\s*[★☆✦✧]?\\s*(?:(?:\\d+\\s*m\\s*)?\\d+\\s*s|\\d+\\s*m|\\d+:\\d{2})?$')]);
// Guide-informed adaptive bands, not server probabilities. Skill thresholds are intentionally conservative.
// Native React elements may concatenate build/height and activity/timer without spaces.
function parsePickBuild(raw){
 const t=clean(raw).replace(/heavy[ -]+set/g,'heavyset');return buildPatterns.find(([,pattern])=>pattern.test(t))?.[0]||'';
}
function parsePickActivity(raw){
 const t=clean(raw).replace(/on\s*the\s*phone/g,'on phone').replace(/on\s*phone/g,'on phone').replace(/listening\s*to\s*music/g,'listening to music');
 return activityPatterns.find(([,pattern])=>pattern.test(t))?.[0]||'';
}
function parsePickName(raw){
 const t=clean(raw);return namePatterns.find(([,pattern])=>pattern.test(t))?.[0]||'';
}
function pickpocketTier(mark,physical,activity){
 const rule=marks.get(clean(mark));if(!rule)return null;
 const status=clean(activity).replace('on the phone','on phone');
 const icon=Object.keys(spriteActivities).find(k=>spriteActivities[k]===status);
 const props=clean(physical);
 if(icon===undefined||!rule.status.includes(Number(icon))||!rule.build.some(b=>props.includes(b.toLowerCase())))return null;
 return rule.level;
}
// User-supplied Torn Pickpocketing guide: observed risk groups around CS20–30,
// detailed target advice and recommended skill ranges. Numeric colour thresholds
// are ACH policy, NOT measured success probabilities or server formulas.
// Each activity has [orange skill, green skill]; null green means orange maximum.
// Only guide-listed builds/statuses qualify for promotion. Other known theoretical
// combinations receive red. Explicitly adverse conditions can cap the colour.
const pickGuide = {
 'drunk man': {builds:builds, actions:{stumbling:[1,1],distracted:[1,null]}, caution:['muscular']},
 'drunk woman': {builds:['skinny','average','muscular','heavyset'],actions:{stumbling:[1,1],distracted:[1,null]}},
 'elderly man': {builds:builds,actions:{walking:[1,1]}},
 'elderly woman': {builds:['skinny','average','muscular','heavyset'],actions:{walking:[1,1]}},
 'homeless person': {builds:['average','heavyset'],actions:{begging:[1,1],loitering:[1,null]}},
 'junkie': {builds:['skinny','average','muscular','heavyset'],actions:{stumbling:[1,1],loitering:[1,null]},caution:['muscular']},
 'young man': {builds:['skinny','average','athletic'],actions:{walking:[10,20],'on phone':[10,20],'listening to music':[10,20]}},
 'young woman': {builds:['skinny','average','heavyset'],actions:{walking:[10,35],distracted:[10,40],'on phone':[10,20],'listening to music':[10,25]}},
 'student': {builds:['skinny','average','athletic'],actions:{walking:[15,40],'on phone':[10,20],'listening to music':[10,30],running:[20,50]},caution:['athletic']},
 'classy lady': {builds:['skinny','average','heavyset'],actions:{walking:[20,45],'on phone':[15,35]},prefer:['heavyset'],otherCap:true},
 'laborer': {builds:['skinny','average','athletic','muscular'],actions:{walking:[10,30],'on phone':[10,20],distracted:[20,null]}},
 'postal worker': {builds:['skinny','average'],actions:{walking:[10,30],distracted:[20,null]}},
 'rich kid': {builds:['skinny','average','athletic','heavyset'],actions:{walking:[40,60],'on phone':[40,65],'listening to music':[40,70]},prefer:['skinny','heavyset'],otherDelay:15},
 'sex worker': {builds:['skinny','average','athletic','muscular'],actions:{'on phone':[40,60],distracted:[50,80],soliciting:[55,90]}},
 'thug': {builds:['skinny','average','athletic','muscular'],actions:{running:[40,60],walking:[50,85],loitering:[65,null]},caution:['muscular']},
 'businessman': {builds:builds,actions:{'on phone':[65,90],walking:[85,null]},caution:['skinny']},
 'businesswoman': {builds:['skinny','average','athletic','heavyset'],actions:{'on phone':[65,90],walking:[85,null]},caution:['heavyset']},
 'gang member': {builds:['skinny','average','athletic','muscular'],actions:{loitering:[65,95]},caution:['muscular']},
 'jogger': {builds:['skinny','athletic','muscular'],actions:{walking:[65,90],jogging:[85,null]}},
 'mobster': {builds:['skinny','average','muscular','heavyset'],actions:{walking:[95,null]}},
 'cyclist': {builds:['skinny','average','athletic'],actions:{cycling:[85,null]}},
 'police officer': {builds:['skinny','average','athletic','muscular'],actions:{walking:[Infinity,null],running:[Infinity,null]}}
};
// Community observation tables supplied by user (26 Oct 2023, 13,800 logs for skill bands).
// Conditional cells pool skill levels and lack sample counts; use only a shrunk relative adjustment.
const pickObservedBands = {"businessman":[[64.81,5.58],[74.26,4.21],[76.99,6.28],[79.12,2.2],[88.17,3.23]],"businesswoman":[[66.09,6.96],[73.59,6.11],[77.82,5.64],[87.84,1.35],[93.1,0.86]],"classy lady":[[87.59,2.76],[92.45,1.13],[96.11,1.11],[92.96,0.0],[95.0,0.0]],"cyclist":[[42.22,13.33],[70.0,6.0],[72.22,16.67],[63.64,9.09],[87.56,3.23]],"drunk man":[[96.95,0.51],[97.69,0.0],[100.0,0.0],[92.86,0.0],[100.0,0.0]],"drunk woman":[[98.45,0.0],[96.07,0.56],[98.32,0.0],[100.0,0.0],[100.0,0.0]],"elderly man":[[96.09,0.56],[95.78,2.41],[98.36,0.0],[92.86,0.0],[100.0,0.0]],"elderly woman":[[97.26,0.46],[94.41,0.0],[100.0,0.0],[100.0,0.0],[80.0,0.0]],"gang member":[[71.11,8.89],[72.73,6.06],[92.31,0.0],[83.33,4.17],[89.66,3.45]],"homeless person":[[91.3,0.0],[96.26,0.93],[100.0,0.0],[100.0,0.0],[100.0,0.0]],"jogger":[[69.41,5.88],[72.97,4.05],[87.88,3.03],[95.92,2.04],[93.51,3.25]],"junkie":[[95.42,0.65],[96.2,1.9],[94.74,1.32],[100.0,0.0],[100.0,0.0]],"laborer":[[87.57,1.13],[95.81,1.4],[96.49,1.17],[94.29,1.43],[95.56,0.0]],"mobster":[[42.86,28.57],[53.33,26.67],[57.14,7.14],[91.67,0.0],[91.3,4.35]],"police officer":[[3.13,22.92],[18.99,26.58],[9.38,15.63],[0.0,0.0],[35.71,7.14]],"postal worker":[[92.54,1.49],[89.39,2.27],[95.38,1.54],[100.0,0.0],[100.0,0.0]],"rich kid":[[84.0,3.43],[84.86,2.46],[90.8,2.87],[85.92,1.41],[95.92,0.0]],"sex worker":[[81.91,1.06],[88.21,4.1],[88.28,2.34],[87.18,2.56],[96.55,0.0]],"student":[[92.95,0.64],[91.56,1.69],[96.35,0.73],[100.0,0.0],[100.0,0.0]],"thug":[[81.44,7.22],[83.06,6.01],[87.13,0.99],[90.63,3.13],[97.37,2.63]],"young man":[[88.97,0.76],[94.15,1.42],[93.42,0.94],[95.95,1.16],[95.4,0.0]],"young woman":[[91.48,0.33],[93.52,1.25],[91.16,1.13],[96.09,1.68],[98.94,0.0]]};
const pickObservedConditions = {"young man":{"mean":93.92,"actions":{"walking":[88.1,93.65,94.87,null,null],"on phone":[97.14,93.46,93.55,null,null],"listening to music":[94.44,93.51,98.25,null,null]}},"young woman":{"mean":93.64,"actions":{"walking":[93.02,91.11,null,null,100.0],"distracted":[93.75,93.36,null,null,92.31],"on phone":[95.54,95.37,null,null,95.0],"listening to music":[89.0,94.87,null,null,90.0]}},"student":{"mean":94.94,"actions":{"walking":[96.55,90.1,94.74,null,null],"on phone":[100.0,98.48,90.0,null,null],"listening to music":[93.33,96.83,100.0,null,null],"running":[100.0,96.55,75.0,null,null]}},"drunk man":{"mean":98.07,"actions":{"distracted":[100.0,96.3,100.0,90.0,75.0],"stumbling":[100.0,100.0,100.0,100.0,100.0]}},"drunk woman":{"mean":97.11,"actions":{"distracted":[100.0,96.43,null,100.0,96.77],"stumbling":[96.15,96.08,null,100.0,96.88]}},"elderly man":{"mean":94.64,"actions":{"walking":[97.06,94.12,100.0,80.0,100.0]}},"elderly woman":{"mean":95.63,"actions":{"walking":[97.62,95.92,100.0,50.0,90.0]}},"homeless person":{"mean":97.9,"actions":{"begging":[null,100.0,null,null,92.86],"loitering":[null,96.55,null,null,100.0]}},"junkie":{"mean":95.79,"actions":{"loitering":[100.0,92.86,null,80.0,100.0],"stumbling":[97.78,94.67,null,100.0,100.0]}},"classy lady":{"mean":93.12,"actions":{"walking":[95.56,91.74,null,null,100.0],"on phone":[92.21,92.36,null,null,100.0]}},"laborer":{"mean":95.14,"actions":{"walking":[100.0,96.88,81.82,90.0,null],"distracted":[88.89,93.55,77.78,100.0,null],"on phone":[100.0,98.21,100.0,100.0,null]}},"postal worker":{"mean":93.85,"actions":{"walking":[90.0,95.71,null,null,null],"distracted":[89.47,93.75,null,null,null]}},"rich kid":{"mean":88.91,"actions":{"walking":[92.86,90.32,100.0,null,100.0],"on phone":[89.66,89.23,100.0,null,88.89],"listening to music":[82.05,89.08,91.67,null,80.0]}},"sex worker":{"mean":87.99,"actions":{"distracted":[84.62,84.21,100.0,50.0,null],"on phone":[91.49,93.0,78.57,87.5,null],"soliciting":[73.91,89.09,90.0,71.43,null]}},"thug":{"mean":86.49,"actions":{"walking":[100.0,100.0,85.71,60.0,null],"loitering":[62.5,82.98,85.37,77.78,null],"running":[100.0,88.37,92.0,88.57,null]}},"businessman":{"mean":77.47,"actions":{"walking":[81.08,75.37,50.0,66.67,62.5],"on phone":[70.83,79.2,75.0,86.36,84.0]}},"businesswoman":{"mean":79.3,"actions":{"walking":[77.67,83.33,50.0,null,80.0],"on phone":[78.46,78.54,95.65,null,69.23]}},"gang member":{"mean":81.99,"actions":{"loitering":[74.07,85.71,82.69,80.77,null]}},"jogger":{"mean":85.95,"actions":{"walking":[81.08,null,86.52,88.46,null],"jogging":[73.08,null,88.89,96.15,null]}},"mobster":{"mean":76.56,"actions":{"walking":[100.0,80.0,null,85.71,33.33]}},"cyclist":{"mean":83.39,"actions":{"cycling":[70.83,75.0,84.67,null,null]}},"police officer":{"mean":17.27,"actions":{"walking":[null,6.67,null,25.0,null],"running":[null,22.81,25.0,null,null]}}};
// Equal-weight monotone pooling limits noisy skill-band reversals; cell counts are not supplied.
function pickMonotone(values,sign){const blocks=[];for(const v of values){blocks.push({sum:v*sign,n:1});while(blocks.length>1&&blocks[blocks.length-2].sum/blocks[blocks.length-2].n>blocks[blocks.length-1].sum/blocks[blocks.length-1].n){const b=blocks.pop(),a=blocks.pop();blocks.push({sum:a.sum+b.sum,n:a.n+b.n});}}return blocks.flatMap(b=>Array(b.n).fill(sign*b.sum/b.n));}
const pickSmoothedBands=Object.fromEntries(Object.entries(pickObservedBands).map(([name,rows])=>{const success=pickMonotone(rows.map(r=>r[0]),1),crit=pickMonotone(rows.map(r=>r[1]),-1);return [name,success.map((v,i)=>[v,crit[i]])];}));
const conditionBuilds=['skinny','average','athletic','muscular','heavyset'];
function pickEvidence(name,build,status,skill){
 const band=Number.isFinite(skill)&&skill>=1&&skill<=100?Math.min(4,Math.ceil(skill/20)-1):null;
 const raw=band===null?null:pickObservedBands[name]?.[band];
 const entry=pickObservedConditions[name],index=conditionBuilds.indexOf(build);
 const cell=index<0?null:entry?.actions[status]?.[index]??null;
 // Treat the band estimates as anchors at their midpoints so a new skill band
 // does not cause a sudden change. Keep the original observed band for reference.
 const position=band===null?0:Math.max(0,Math.min(4,(skill-10)/20));
 const start=Math.floor(position),weight=position-start,series=raw?pickSmoothedBands[name]:null;
 const from=series?.[start],to=series?.[Math.ceil(position)];
 const success=from?from[0]+weight*(to[0]-from[0]):null;
 const smoothedCrit=from?from[1]+weight*(to[1]-from[1]):null;
 // Positive outliers have limited influence when sample counts are unknown.
 const conditionAdjustment=cell===null?0:Math.max(-10,Math.min(3,(cell-entry.mean)*0.35));
 const adjusted=success===null?null:Math.max(0,Math.min(100,success+conditionAdjustment));
 return {band,observedSuccess:raw?.[0]??null,observedCrit:raw?.[1]??null,smoothedCrit,conditionalSuccess:cell,adjusted};
}
function pickpocketAssessment(mark,physical,activity,skill){
 const name=clean(mark),rule=marks.get(name),guide=pickGuide[name];
 if(!rule||!guide)return {color:null,source:'unknown',reason:'Target type unavailable'};
 const status=parsePickActivity(activity),props=clean(physical),build=parsePickBuild(props),tier=pickpocketTier(name,props,status);
 const heightOnly=name==='cyclist'&&!build&&PP_MARKS.Cyclist.build.some(b=>props.includes(b.toLowerCase()));
 if((!build&&!heightOnly)||!status)return {color:null,source:'unknown',reason:!status?'Activity unavailable':'Body build unavailable'};
 const statusMatch=rule.status.some(id=>spriteActivities[id]===status),buildMatch=rule.build.some(b=>props.includes(b.toLowerCase()));
 const baseline=tier!==null?(tier===1?'green':tier<=3?'orange':'red'):(rule.level===1&&(statusMatch!==buildMatch)?'orange':'red');
 const level=skill===null||skill===undefined||skill===''?NaN:Number(skill);
 const knownSkill=Number.isFinite(level)&&level>=1&&level<=100;
 const action=guide.actions[status];let color='red',reason='Unverified target conditions';
 if(action&&(guide.builds.includes(build)||heightOnly&&name==='cyclist')){
  let [orangeAt,greenAt]=action;
  const cautiousBuild=guide.caution?.includes(build)||(guide.otherCap&&guide.prefer&&!guide.prefer.includes(build));
  if(guide.caution?.includes(build))orangeAt=Math.min(100,orangeAt+(rule.level===1?0:10));
  if(cautiousBuild)greenAt=null;
  else if(guide.prefer&&!guide.prefer.includes(build)&&greenAt!==null)greenAt+=guide.otherDelay||0;
  if(heightOnly)greenAt=null;
  // Unknown skill: safe green only; moderately unsafe supported cases can be
  // orange, but high tiers are never promoted by guessing the player's skill.
  if(rule.level===6)reason='High critical-failure risk';
  else if(!knownSkill){if(rule.level===1)color=greenAt===1?'green':'orange';else if(rule.level===2&&greenAt!==null)color='orange';reason='Skill unavailable';}
  else if(greenAt!==null&&level>=greenAt){color='green';reason='Favourable for your skill';}
  else if(level>=orangeAt){
   color='orange';reason=cautiousBuild?'Caution with this build':heightOnly?'Build uncertain':greenAt===null?'Caution with this target':'Guide suggests skill '+greenAt+' for green';
  } else reason='Guide suggests skill '+orangeAt+' for caution';
 }
 const evidence=pickEvidence(name,build,status,level);
 // Evidence can lower the guide assessment. Missing pooled condition data
 // cannot substantiate a green recommendation for a known skill.
 if(color!=='red'&&evidence.adjusted!==null){
  if(evidence.smoothedCrit>=8){color='red';reason='High critical-failure risk';}
  else if(evidence.adjusted<65){color='red';reason='Low observed success';}
  else if(color==='green'&&(evidence.adjusted<90||evidence.smoothedCrit>=3||evidence.conditionalSuccess===null)){
   color='orange';reason=evidence.smoothedCrit>=3?'Critical-failure caution':evidence.conditionalSuccess===null?'Limited evidence for this build/activity':'Lower observed success';
  }
 }
 // Rank green candidates by an ordinal score. Critical failures carry more
 // weight than ordinary failures, and whole-point rounding avoids false precision.
 const rank=color==='green'&&evidence.adjusted!==null?Math.round(evidence.adjusted-3*evidence.smoothedCrit):null;
 return {color,source:tier===null?'estimated':'reference',adjusted:color!==baseline,evidence,reason,rank};
}
function pickpocketRisk(mark,physical,activity,skill){return pickpocketAssessment(mark,physical,activity,skill).color;}
if(typeof module==='object'&&module.exports){module.exports.pickpocketRisk=pickpocketRisk;module.exports.pickpocketAssessment=pickpocketAssessment;module.exports.pickpocketTier=pickpocketTier;module.exports.parsePickSprite=parsePickSprite;module.exports.pickpocketRules=PP_MARKS;module.exports.pickpocketGuide=pickGuide;module.exports.pickpocketEvidence=pickEvidence;module.exports.pickpocketObservedBands=pickObservedBands;module.exports.pickpocketObservedConditions=pickObservedConditions;module.exports.parseNativePickSkill=parseNativePickSkill;module.exports.parsePickBuild=parsePickBuild;module.exports.parsePickActivity=parsePickActivity;module.exports.parsePickName=parsePickName;return;}
if(typeof window==='undefined'||window.__BFTD_ACH_PICK_1222__)return;
window.__BFTD_ACH_PICK_1222__=true;
const ATTR='data-ach-pick-risk';
const ROWS='.crime-option,[class*="crimeOptionWrapper"],[class*="crimeOption___"],[data-pickpocket-target],[data-target-name]';
const TITLES='[class*="titleAndProps"], [data-ach-fixture-title]';
const PHYSICAL='[class*="physicalProps"],[data-build],[data-body-build]';
const ACTIVITY='[class*="activity" i],[data-activity],[data-target-activity]';
const TIMERS='[class*="timerCircle" i],[role="timer"],[data-target-timer]';
const CLOCKS=`[data-seconds-remaining],[class*="clock" i],${TIMERS}`;
const TERMINAL_PICK='[data-target-status="expired" i],[data-target-status="gone" i],[data-target-expired="true"]';
const route=()=>achRoute()==='pickpocketing';
const active=achActive;
const visible=e=>!!e?.isConnected&&e.getClientRects().length>0&&!e.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden';
// Native Torn skill controls expose the exact current skill in their accessible label.
function parseNativePickSkill(label){
 const m=String(label??'').trim().match(/^skill\s*:\s*(\d{1,3}(?:\.\d+)?)$/i);
 const n=m?Number(m[1]):NaN;
 return Number.isFinite(n)&&n>=1&&n<=100?n:null;
}
function readNativeSkill(board){
 for(const e of board.querySelectorAll('[aria-label^="Skill:" i],[title^="Skill:" i]')){
  if(!visible(e))continue;
  const n=parseNativePickSkill(e.getAttribute('aria-label'))??parseNativePickSkill(e.title);if(n!==null)return n;
 }
 // Native statistics control: separate Skill label and value, without an aria-label.
 for(const e of board.querySelectorAll('button[class*="statistic" i],[role="button"][class*="statistic" i],[class*="statisticItem" i]')){
  if(!visible(e))continue;
  const label=[...e.querySelectorAll('[class*="label" i],span')].find(x=>visible(x)&&clean(x.textContent)==='skill');
  if(!label)continue;
  for(const v of e.querySelectorAll('[class*="value" i]')){
   if(!visible(v))continue;const raw=String(v.textContent??'').trim();if(!/^\d{1,3}(?:\.\d+)?$/.test(raw))continue;
   const n=Number(raw);if(n>=1&&n<=100)return n;
  }
 }
 return null;
}
function readProgressPair(board){
 const roots=board.querySelectorAll('[class*="progress" i],[class*="skill" i],[class*="level" i],.slick-slide.slick-active');
 for(const r of roots){
  if(!visible(r)||r.closest('.crime-option,[class*="crimeOption"],[data-pickpocket-target],details[data-ach-help-route]'))continue;
  const bounds=r.getBoundingClientRect();if(bounds.width<90)continue;
  const nums=[...r.querySelectorAll('span,div,b,strong,i,svg text')].filter(e=>visible(e)&&/^\d{1,3}$/.test(e.textContent.trim())&&+e.textContent.trim()>=1&&+e.textContent.trim()<=100&&!Array.from(e.children).some(c=>c.textContent.trim()===e.textContent.trim())).map(e=>({n:+e.textContent.trim(),r:e.getBoundingClientRect()})).sort((a,b)=>a.r.left-b.r.left);
  for(const a of nums)for(const b of nums){if(b.n===a.n+1&&b.r.left-a.r.right>Math.max(40,bounds.width*.35)&&Math.abs((a.r.top+a.r.bottom-b.r.top-b.r.bottom)/2)<24)return a.n;}
 }
 return null;
}
function readSkill(board){
 const native=readNativeSkill(board);if(native!==null)return native;
 const progress=readProgressPair(board);if(progress!==null)return progress;
 const nodes=board.querySelectorAll('[data-crime-skill],[data-skill-level],[class*="skillLevel"],[class*="levelValue"],[class*="currentLevel"],[class*="crimeSkill"],[aria-label*="crime skill" i],[title*="crime skill" i]');
 for(const e of nodes){if(!visible(e))continue;
  for(const raw of [e.getAttribute('data-crime-skill'),e.getAttribute('data-skill-level'),e.getAttribute('aria-label'),e.title,e.textContent]){
   const m=String(raw??'').trim().match(/^(?:(?:crime\s+skill|pickpocketing\s+skill|skill(?:\s+level)?|level)\s*[:\s]?\s*)?(\d{1,3}(?:\.\d+)?)$/i);
   if(m&&+m[1]>=1&&+m[1]<=100)return +m[1];
  }
 }
 // Older Torn header structure used by public Pickpocket J.A.R.V.I.S.; avoid reading the next-level marker.
 for(const slide of board.querySelectorAll('.slick-slide.slick-active,.slick-slide:not(.slick-cloned)')){
  if(!visible(slide))continue;
  const s=slide.children[0]?.children[0]?.children[0]?.children[2];const v=String(s?.textContent??'').trim();
  if(/^\d{1,3}(?:\.\d+)?$/.test(v)&&+v>=1&&+v<=100)return +v;
 }
 // Native header progress bars sometimes expose current level directly.
 for(const e of board.querySelectorAll('[role="progressbar"][aria-valuenow]')){
  if(!visible(e)||!/(skill|level)/i.test((e.getAttribute('aria-label')||'')+' '+String(e.className)))continue;
  const n=Number(e.getAttribute('aria-valuenow'));if(n>=1&&n<=100)return n;
 }
 return null;
}
function extract(row){
 const section=[...row.querySelectorAll(TITLES)].find(visible);
 const list=[section?.firstElementChild,...row.querySelectorAll('span,div,p,strong,h3,h4,[role="heading"]')];
 const directText=el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ');
 const matchName=el=>parsePickName(directText(el))||parsePickName(el.getAttribute('aria-label'))||
  parsePickName([...el.childNodes].filter(node=>!node.classList?.contains('ach-pick-label')).map(node=>node.textContent).join(' '));
 const name=list.find(el=>visible(el)&&!el.closest('.ach-pick-label')&&matchName(el));
 const mark=name?matchName(name):parsePickName(row.getAttribute('data-target-name'))||parsePickName(row.getAttribute('data-pickpocket-target'));
 if(!mark)return null;
 // Prefer row or native properties metadata. Broad row text can contain a
 // previous result, an alternate mobile layout, or another target's build.
 const physicalText=el=>[el.getAttribute('data-build'),el.getAttribute('data-body-build'),el.getAttribute('aria-label'),el.getAttribute('title'),el.textContent].filter(Boolean).join(' ');
 const ownProps=[row.getAttribute('data-build'),row.getAttribute('data-body-build')].filter(Boolean).join(' ');
 const physical=ownProps||[...row.querySelectorAll(PHYSICAL),section?.children[1]].filter(visible).map(physicalText).find(text=>parsePickBuild(text)||mark==='cyclist'&&PP_MARKS.Cyclist.build.some(height=>clean(text).includes(height)))||'';
 const build=parsePickBuild(physical);
 const matchActivity=el=>[el.getAttribute('data-activity'),el.getAttribute('data-target-activity'),el.getAttribute('aria-label'),el.getAttribute('title'),el.textContent].map(parsePickActivity).find(Boolean);
 const ownActivity=parsePickActivity(row.getAttribute('data-activity')||row.getAttribute('data-target-activity'));
 const activeNodes=[...row.querySelectorAll(ACTIVITY)].filter(visible);
 const timer=[...row.querySelectorAll(TIMERS)].find(visible);
 const activityNodes=[...activeNodes,...activeNodes.flatMap(el=>[...el.querySelectorAll('[aria-label],[title]')].filter(visible)),timer].filter(Boolean);
 const activityElement=activityNodes.find(matchActivity);
 // Crime Morale reads the actual native sprite offset, including icon-only PDA rows.
 const icon=timer?.querySelector('[class*="icon" i]');
 const sprite=icon?parsePickSprite(getComputedStyle(icon).backgroundPositionY):'';
 const labelledIcon=[...row.querySelectorAll('[role="img"][aria-label],[role="img"][title]')].find(el=>visible(el)&&matchActivity(el));
 const activity=ownActivity||(activityElement?matchActivity(activityElement):'')||sprite||(labelledIcon?matchActivity(labelledIcon):'');
 return {name,act:activityElement||activeNodes[0]||labelledIcon,timer,mark,build,physical,activity};
}
// A disabled action control describes whether the player can act now, not whether
// a target exists. Low nerve and native response animations can disable every button.
function targetUnavailable(row){
 return !!row.closest('[data-available="false"],[data-target-available="false"],[data-unavailable="true"],[data-target-status="unavailable" i]');
}
function pickCountdown(value){
 const text=clean(value);
 if(/^(?:target )?expired$/.test(text))return 0;
 const clock=text.match(/^(\d{1,3}):([0-5]\d)$/);
 if(clock)return Number(clock[1])*60+Number(clock[2]);
 const seconds=text.match(/^(?:(?:expires? in|time (?:left|remaining):?)\s+)?(\d{1,4})\s*(?:s|secs?|seconds?)?(?:\s+(?:left|remaining))?$/);
 return seconds?Number(seconds[1]):null;
}
// Torn owns countdowns and the target list. Only native terminal state can suppress advice.
function targetExpired(row){
 if(row.closest(TERMINAL_PICK))return true;
 const clocks=[...(row.hasAttribute('data-seconds-remaining')?[row]:[]),...row.querySelectorAll(CLOCKS)];
 for(const clock of clocks){
  if(!visible(clock))continue;
  const seconds=[clock.getAttribute('data-seconds-remaining'),clock.getAttribute('aria-label'),clock.getAttribute('title'),clock.textContent].map(pickCountdown).find(n=>n!==null);
  if(seconds!==undefined)return seconds===0;
 }
 return false;
}
let marked=new Set(),labels=new Map(),queued=false,lastSkill=null,skillSource="unavailable",inputCounts={};
// Expose only the skill and counts, not target identities or response contents.
window.ACH_PICKPOCKET_DIAGNOSTICS=()=>({version:'1.2.50',onPickpocketing:route(),skill:route()?lastSkill:null,skillSource:route()?skillSource:null,inputs:route()?{...inputCounts}:null,markedElements:route()?marked.size:0,colors:route()?[...marked].reduce((a,e)=>{const c=e.getAttribute(ATTR);if(c)a[c]=(a[c]||0)+1;return a;},{}):{}});
function clear(){for(const e of marked)e.removeAttribute(ATTR);marked.clear();for(const label of labels.values())label.remove();labels.clear();}
function attemptButton(row){
 return [...row.querySelectorAll('button,[role="button"],[class*="actionButton"]')].find(el=>[el.textContent,el.getAttribute('aria-label'),el.getAttribute('title')].some(text=>/^pickpocket\b/.test(clean(text))));
}
function pickHistoryForRow(row){
 const data=extract(row);
 if(!data)return null;
 const colour=data.name?.getAttribute(ATTR)||data.act?.getAttribute(ATTR);
 return {state:{targetType:data.mark,build:data.build,activity:data.activity,skill:lastSkill},
  recommendation:colour?{action:'pickpocket',colour}:undefined};
}
let pickHistoryGesture;
const pickHistoryId=node=>node?.getAttribute('data-sub-id')??node?.getAttribute('data-target-id');
document.addEventListener('click',event=>{
 if(!event.isTrusted||!route())return;
 const button=event.target?.closest?.('button,[role="button"],[class*="actionButton"]');
 const row=button?.closest(ROWS);
 if(!row||attemptButton(row)!==button)return;
 pickHistoryGesture={at:Date.now(),id:pickHistoryId(row),context:pickHistoryForRow(row)};
},true);
achPickHistoryContext=(id,target)=>{
 if(target){
  const mark=parsePickName(target.targetType??target.name??target.target??target.title);
  if(!mark)return null;
  return {state:{targetType:mark,build:parsePickBuild(target.build),activity:parsePickActivity(target.activity)}};
 }
 if(!route())return null;
 if(id!==null){
  const rows=[...document.querySelectorAll(
   `[data-sub-id="${id}"],[data-target-id="${id}"]`
  )].map(node=>node.closest(ROWS)||node).filter(visible);
  const unique=[...new Set(rows)];
  if(unique.length===1){pickHistoryGesture=null;return pickHistoryForRow(unique[0]);}
 }
 const tap=pickHistoryGesture;
 pickHistoryGesture=null;
 return tap&&Date.now()-tap.at<1500&&(tap.id==null||tap.id===String(id))?tap.context:null;
};
function showPickLabel(target,assessment,best){
 let label=labels.get(target);
 if(!label){label=document.createElement('span');label.className='ach-pick-label';}
 if(label.parentElement!==target)target.append(label);
 const description={green:'Lower risk',orange:'Use caution',red:'Higher risk'};
 const text=best?'Best visible':description[assessment.color]||'Details missing';
 if(label.textContent!==text)label.textContent=text;
 if(label.title!==assessment.reason)label.title=assessment.reason;
 if(label.dataset.achPickLabel!==(assessment.color||'unknown'))label.dataset.achPickLabel=assessment.color||'unknown';
 return label;
}
function render(){
 if(!active())return;
 if(!route()){clear();lastSkill=null;skillSource="unavailable";return;}
 const board=[...document.querySelectorAll('[class*="pickpocketingRoot"],.pickpocketing-root')].find(visible)||document;
 const native=readNativeSkill(board)??(board!==document?readNativeSkill(document):null);
 const progress=native===null?(readProgressPair(board)??(board!==document?readProgressPair(document):null)):null;
 const observedSkill=native??progress??readSkill(board)??(board!==document?readSkill(document):null);
 if(observedSkill!==null){lastSkill=observedSkill;skillSource=native!==null?'native statistic':progress!==null?'progress bar':'other native marker';}
 else if(lastSkill!==null)skillSource='last observed skill';
 inputCounts={targets:0,missingBuild:0,missingActivity:0,green:0,orange:0,red:0,reference:0,estimated:0,adjusted:0};
 const skill=lastSkill;
 const next=new Set(),nextLabels=new Map();
 if(!document.getElementById('ach-pick-css')){const css=document.createElement('style');css.id='ach-pick-css';css.textContent=`[${ATTR}="green"]{color:#36d467!important}[${ATTR}="orange"]{color:#ffab38!important}[${ATTR}="red"]{color:#ff5151!important}[${ATTR}] span,[${ATTR}] div,[${ATTR}] svg,[${ATTR}] i,[${ATTR}] path{color:inherit!important}[${ATTR}] svg{color:inherit!important}[${ATTR}="green"] .CircularProgressbar-path{stroke:#36d467!important}[${ATTR}="orange"] .CircularProgressbar-path{stroke:#ffab38!important}[${ATTR}="red"] .CircularProgressbar-path{stroke:#ff5151!important}[${ATTR}="green"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(65%) sepia(45%) saturate(800%) hue-rotate(85deg)}[${ATTR}="orange"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(79%) sepia(75%) saturate(1000%) hue-rotate(335deg)}[${ATTR}="red"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(42%) sepia(90%) saturate(1800%) hue-rotate(335deg)}
.ach-pick-label{display:inline-block;box-sizing:border-box;max-width:100%;margin-inline-start:.4em;padding:.12em .42em;border-radius:.35em;background:rgba(128,128,128,.2);font:600 11px/1.4 system-ui,sans-serif;vertical-align:middle;white-space:normal}
.ach-pick-label[data-ach-pick-label="green"]{background:#153721;color:#d1ffdc!important}
.ach-pick-label[data-ach-pick-label="orange"]{background:#482b0a;color:#ffe0b4!important}
.ach-pick-label[data-ach-pick-label="red"]{background:#491e21;color:#ffdde0!important}
`; (document.head||document.documentElement).append(css);}
 const candidates=new Set(board.querySelectorAll(ROWS));
 // Fallback to the nearest row enclosing native title, activity and attempt control.
 for(const e of board.querySelectorAll(TITLES)){
  if(e.closest(ROWS))continue;
  let r=e.parentElement;
  for(let i=0;i<6&&r&&r!==board;i++,r=r.parentElement){
   if(r.querySelector(`${ACTIVITY},${TIMERS}`)&&attemptButton(r)){candidates.add(r);break;}
  }
 }
 const uniqueTargets=new Set(),entries=[];
 for(const row of [...candidates].reverse()){
  if(!visible(row))continue;
  // Keep risk colours while a visible target remains, even if its action is disabled
  // or temporarily absent during a redraw. Torn can also report that a target is gone.
  const data=extract(row);
  if(!data||uniqueTargets.has(data.name||row)||(!row.matches('[data-pickpocket-target]')&&!attemptButton(row)&&(!data.physical||!data.activity)))continue;
  uniqueTargets.add(data.name||row);
  if(!targetExpired(row)&&!targetUnavailable(row))entries.push({data,target:data.name||row,assessment:pickpocketAssessment(data.mark,data.physical,data.activity,skill)});
 }
 let best=null;
 for(const entry of entries.reverse()){
  if(entry.assessment.rank!=null&&(!best||entry.assessment.rank>best.assessment.rank))best=entry;
 }
 for(const entry of entries){
  const {data,target,assessment}=entry,color=assessment.color;
  nextLabels.set(target,showPickLabel(target,assessment,entry===best));
  inputCounts.targets++;if(!data.build)inputCounts.missingBuild++;if(!data.activity)inputCounts.missingActivity++;
  if(!color){inputCounts.unmatched=(inputCounts.unmatched||0)+1;continue;}
  inputCounts[color]++;inputCounts[assessment.source]++;if(assessment.adjusted)inputCounts.adjusted++;
  for(const e of [data.name,data.act,data.timer])if(e&&visible(e)){if(e.getAttribute(ATTR)!==color)e.setAttribute(ATTR,color);next.add(e);}
 }
 for(const e of marked)if(!next.has(e))e.removeAttribute(ATTR);
 for(const [target,label] of labels)if(!nextLabels.has(target))label.remove();
 marked=next;labels=nextLabels;
}
function schedule(){if(queued||!active()||(!route()&&!marked.size&&!labels.size))return;queued=true;achMicrotask(()=>{queued=false;try{render();}catch(e){console.warn('[ACH Pickpocket] render error',e?.name);}});}
new MutationObserver(schedule).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','disabled','aria-disabled','aria-hidden','hidden','title','aria-label','data-crime-skill','data-skill-level','data-build','data-body-build','data-target-id','data-sub-id','data-target-name','data-pickpocket-target','data-activity','data-target-activity','data-available','data-target-available','data-unavailable','data-target-status','data-target-expired','data-seconds-remaining','aria-valuenow',ATTR]});
for(const event of ['hashchange','popstate','focus','resize','pageshow','tornpda:tabState'])window.addEventListener(event,schedule);
for(const event of ['touchstart','pointerdown','click'])document.addEventListener(event,e=>{if(e.isTrusted)schedule();},{capture:true,passive:true});
document.addEventListener('visibilitychange',schedule);
setInterval(schedule,750);
schedule();
})();

// ACH inline help: independent, static documentation; does not read game data or change actions.
(function () {
'use strict';
if(typeof window==='undefined'||window.__BFTD_ACH_HELP_1221__)return;
window.__BFTD_ACH_HELP_1221__=true;
const ID='ach-inline-help', CSS='ach-inline-help-css';
const guides=[
 {id:'scamming',title:'Scamming helper',intro:'A green ring marks the suggested response for each readable scam board.',items:[
 'Confirmed board progress is remembered across refreshes and browser restarts in the same browser profile; fresh matching game data is required. Read a target normally, then follow the green ring on its response icon. Select that response and press Torn\u2019s RESPOND control yourself.',
 'On a phone, a green number next to the address shows which response to select when ACH cannot mark the icon. Count the five options from left to right. The ring follows a confirmed choice into the selected response box.',
 'The solver compares all 11 scam types, movement ranges, acceleration, current board hazards and estimated suspicion growth. It prioritises $$$ rewards, then $$ and $.',
 'A ring on the dollar icon means the solver recommends cashing out. If the board requires concern resolution or a hesitation wait, follow Torn\u2019s own controls and reassess after the board updates.',
 'ACH excludes red, concern, sensitivity and hesitation landings in every recommended movement. It explores all six acceleration levels and backward moves. If future suspicion blocks a forecast, a conditional unchanged-board search or safe next step may still be available. Green marks a modeled safe next action, not a guaranteed payout. Check the actual board and reassess after every reply.']},
 {id:'arson',title:'Arson helper',intro:'Open a job\u2019s material picker to see outlines based on its requirements and current stage.',legend:[['green','Green','Best-ranked stocked option for the current stage.'],['red','Red','Unsuitable, unavailable or enough material for now.']],items:[
 'ACH combines visible request labels and readable native request data, checks all detected objectives together, and holds if they conflict or are unreadable. The selected material can keep its outline when the picker closes.',
 'Before ignition, fuel advice uses stock and confirmed placements, remembered across refreshes and browser restarts in the same browser profile. Igniter highlights appear only once fuel is ready or the native action is ignite-only; advice considers the job\u2019s requirements and whether ignition is ready.',
 'The Torning guide and Torn Wiki inform the in-game material ranking, named unique jobs and support choices. The planner holds material advice at dangerous reported intensity, high momentum or nearby responders. Confirm evidence manually if its completion is not shown.',
 'Building identity, confirmed area count and native material eligibility inform the ranking. The visible suspicion reading helps estimate whether there is room for another starter on an insurance job.',
 'The stage readout shows remaining placements for a native quantity, a stocked guide recipe or a starter estimate. Ordinary jobs start small. For uncapped damage targets, starter estimates use liquid stock and the confirmed area count. High visibility needs qualifying placements and an eligible igniter. Before ignition, confirm any evidence request. After ignition, a green fuel means the native forecast shows a shortfall. A green dampener means the forecast exceeds a known cap and any minimum damage is already met. Red means hold that item.']},
 {id:'pickpocketing',title:'Pickpocketing helper',intro:'Read the risk labels beside visible targets. Best visible marks the top green target when ACH detects your skill.',legend:[['green','Green','Lower estimated risk.'],['orange','Orange','Moderate estimated risk.'],['red','Red','Higher estimated risk.']],items:[
 'ACH uses the guide and the supplied 2023 observations for all 22 supported target types. It considers skill, body build and activity, and gives extra weight to critical failures when ranking green targets. Skill-band estimates are smoothed and interpolated over the skill range. Pooled build and activity data make small relative adjustments. The resulting labels describe estimated risk.',
 'Details missing means ACH needs more information about the target. Hover a label on desktop for the main reason. When skill is unavailable, ACH uses its conservative guide fallback. Police remain red, and cyclists and mobsters are capped at orange.',
 'Torn handles target expiry, removal and list refresh. ACH updates recommendations when the visible targets or skill change. Live targets retain their labels at zero nerve.',
 'Choose targets and press PICKPOCKET yourself. ACH_PICKPOCKET_DIAGNOSTICS() shows the skill source, target count and missing inputs.']}
];
const rules=[
 'Select and submit actions yourself using Torn\u2019s controls. ACH needs no API key and makes no additional game requests.',
 'On Torn PDA, set the script\u2019s injection time to Start and reload Torn. Older PDA versions may need a tap inside the crime page.',
 'Saved progress is local to this browser and site. Expired or mismatched jobs are discarded. Clearing site data, private browsing or storage restrictions can erase progress; use one tab per active job.',
 'If highlights are missing, check that only one ACH copy is enabled. On desktop, Alt+Shift+D within the game prints the Scamming and Arson diagnostics in the developer console.'
];
const selectors={scamming:'.scamming-root,[class*="scammingRoot_"]',arson:'.arson-root,[class*="arsonRoot_"]',pickpocketing:'.pickpocketing-root,[class*="pickpocketingRoot"]'};
const route=achRoute;
const active=achActive;
const visible=e=>!!e?.isConnected&&e.getClientRects().length>0&&!e.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden';
function anchorFor(id){const roots=[...document.querySelectorAll(selectors[id])];const root=roots.find(visible);if(root&&root.parentElement)return root;
 // On alternate native layouts, anchor before an exact crime title, never inside a target or inventory cell.
 const label=id.toLowerCase();return [...document.querySelectorAll('h1,h2,h3,[role="heading"],[class*="pageTitle"],[class*="content-title"]')].find(e=>visible(e)&&e.textContent.trim().toLowerCase()===label&&!e.closest('[class*="crimeOption"],.crime-option,#'+ID));}
function make(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function list(items){const ul=make('ul');for(const item of items)ul.append(make('li',item));return ul;}
function crimeHistorySettings(){
 const settings=make('details');
 settings.append(make('summary','ACH settings'));
 const status=make('p','Crime history is saved in this browser profile.');
 status.setAttribute('role','status');
 const download=make('button','Download crime history');
 download.type='button';
 download.id='ach-download-crime-history';
 const fallback=make('details');
 fallback.hidden=true;
 fallback.append(make('summary','Copy history JSON'));
 const output=make('textarea');
 output.readOnly=true;
 output.rows=8;
 output.style.cssText='display:block;width:100%;box-sizing:border-box;font-size:12px';
 output.setAttribute('aria-label','Crime history JSON');
 fallback.append(output);
 settings.append(status,download,fallback);
 settings.addEventListener('toggle',()=>{
  if(!settings.open||!achCrimeJournal)return;
  const {actions,dropped,mode}=achCrimeJournal.status();
  status.textContent=actions+' recorded actions'+(dropped?' · '+dropped+' older actions removed':'')+
   (mode==='persistent'||!actions?'':' · available in this tab only');
 });
 download.addEventListener('click',async()=>{
  if(!achCrimeJournal||download.disabled)return;
  let fileUrl;
  try{
   const data=achCrimeJournal.exportData();
   const json=JSON.stringify(data,null,2)+'\n';
   const fileName='ACH-crime-history-'+new Date().toISOString().slice(0,10)+'.json';
   output.value=json;
   fallback.hidden=false;
   const bridge=window.flutter_inappwebview;
   if(typeof bridge?.callHandler==='function'){
    // Keep the native save sheet tied to this click, including large UTF-8 exports.
    download.disabled=true;
    const bytes=new TextEncoder().encode(json),segments=[];
    for(let i=0;i<bytes.length;i+=8192)segments.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
    const result=await bridge.callHandler('shareFile',{base64Data:btoa(segments.join('')),fileName});
    if(result?.status==='success')return;
    fallback.open=true;
    status.textContent='Use Copy history JSON to save this export.';
    return;
   }
   fileUrl=URL.createObjectURL(new Blob([json],{type:'application/json'}));
   const link=make('a');
   link.href=fileUrl;
   link.download=fileName;
   document.body.append(link);
   try{link.click();}finally{link.remove();}
  }catch{
   status.textContent=fallback.hidden?'Crime history export was unavailable.':'Use Copy history JSON to save this export.';
   if(!fallback.hidden)fallback.open=true;
  }finally{
   if(fileUrl)setTimeout(()=>URL.revokeObjectURL(fileUrl),30000);
   download.disabled=false;
  }
 });
 return settings;
}
function addCSS(){if(document.getElementById(CSS))return;const st=make('style');st.id=CSS;st.textContent=`
#${ID}{box-sizing:border-box;display:block;width:100%;max-width:100%;margin:6px 0 10px;border:1px solid var(--default-panel-divider-color,#777);border-radius:6px;background:var(--default-panel-bg-color,rgba(128,128,128,.09));color:inherit;font:inherit;line-height:1.45;overflow-wrap:anywhere}
#${ID} summary{padding:9px 12px;cursor:pointer;font-weight:700;color:inherit;list-style-position:inside;min-height:22px;outline-offset:-2px}
#${ID} summary:focus-visible{outline:2px solid #438cda} #${ID} .ach-help-body{padding:0 12px 12px} #${ID} .ach-help-current{font-size:.86em;opacity:.85;margin:0 0 10px} #${ID} section{border-top:1px solid rgba(128,128,128,.42);padding:10px 0 3px} #${ID} h4{font-size:1em;font-weight:700;margin:0 0 5px;color:inherit} #${ID} p{margin:5px 0 7px} #${ID} ul{list-style:disc outside;margin:6px 0 6px 20px;padding:0} #${ID} li{margin:4px 0} #${ID} .ach-help-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:5px;margin:7px 0} #${ID} .ach-help-key{display:flex;align-items:flex-start;gap:7px;font-size:.92em} #${ID} .ach-help-dot{width:12px;height:12px;flex:0 0 12px;margin-top:4px;border-radius:3px;background:var(--ach-help-swatch);border:1px solid rgba(128,128,128,.4)} #${ID} .ach-help-key strong{font-weight:700} #${ID} .ach-help-version{font-size:.78em;opacity:.8;margin:8px 0 0} @media(max-width:500px){#${ID} summary{box-sizing:border-box;min-height:44px;padding:10px}#${ID} .ach-help-body{padding:0 10px 10px}}
`; (document.head||document.documentElement).append(st);}
function build(id){const panel=make('details');panel.id=ID;panel.dataset.achHelpRoute=id;panel.append(make('summary','ACH — Help & colour guide'));const body=make('div');body.className='ach-help-body';const current=make('p','Current crime: '+guides.find(g=>g.id===id).title.replace(' helper',''));current.className='ach-help-current';body.append(current);
 if(id==='scamming'){const label=make('label','Scamming goal: '),select=make('select');select.id='ach-scam-goal';for(const [value,title] of [['payout','Highest payout'],['experience','Highest experience (estimated efficiency)']]){const option=make('option',title);option.value=value;select.append(option);}select.value=getScamGoal();select.addEventListener('change',()=>setScamGoal(select.value));label.append(select);body.append(label,make('p','Experience mode uses successful completions per modeled nerve as a proxy; exact hidden crime XP is not known.'));}
 for(const guide of [...guides.filter(g=>g.id===id),...guides.filter(g=>g.id!==id)]){const section=make('section');section.dataset.achHelpTopic=guide.id;section.append(make('h4',guide.title),make('p',guide.intro));if(guide.legend){const legend=make('div');legend.className='ach-help-legend';for(const [key,name,description] of guide.legend){const row=make('div');row.className='ach-help-key';const dot=make('span');dot.className='ach-help-dot';dot.setAttribute('aria-hidden','true');dot.style.setProperty('--ach-help-swatch',({green:'#36d467',yellow:'#ffe22e',orange:'#ffab38',red:'#ff5151'})[key]);const text=make('span');text.append(make('strong',name+' — '),document.createTextNode(description));row.append(dot,text);legend.append(row);}section.append(legend);}section.append(list(guide.items));body.append(section);}
 const general=make('section');general.append(make('h4','General information & troubleshooting'),list(rules));body.append(general,crimeHistorySettings());if(id==='scamming'||id==='arson'){const diagnostic=make('button','Show / copy mobile layout report');diagnostic.type='button';diagnostic.style.cssText='margin:8px 0;max-width:100%;white-space:normal;padding:8px';diagnostic.addEventListener('click',()=>{let output=body.querySelector('.ach-layout-report');if(!output){output=make('textarea');output.className='ach-layout-report';output.readOnly=true;output.rows=8;output.style.cssText='display:block;width:100%;box-sizing:border-box;font-size:12px';diagnostic.after(output);}const data=window.ACH_LAYOUT_REPORT?.();output.value=JSON.stringify(data||{},null,2);output.focus();output.select();try{if(navigator.clipboard?.writeText)navigator.clipboard.writeText(output.value).catch(()=>{});}catch{}});body.append(make('p','If a highlight is missing, open the native popup first, then use this report. It contains structural counts and class names, not email addresses, account details, API keys or game response contents.'),diagnostic);}const version=make('p','Advanced Crime Helper v1.2.50 • Estimates, not guaranteed outcomes.');version.className='ach-help-version';body.append(version);panel.append(body);return panel;}
let previous=null,panel=null,queued=false,wasOpen=false;
function render(){if(!active())return;const id=route();if(id!==previous){panel?.remove();panel=null;wasOpen=false;previous=id;}if(!id)return;const anchor=anchorFor(id);if(!anchor||!anchor.parentElement){if(panel?.isConnected){wasOpen=panel.open;panel.remove();}return;}addCSS();if(!panel){panel=build(id);panel.open=wasOpen;}if(panel.parentElement!==anchor.parentElement||panel.nextElementSibling!==anchor){anchor.before(panel);}if(id==='scamming'){const goal=panel.querySelector('#ach-scam-goal');if(goal&&goal.value!==getScamGoal())goal.value=getScamGoal();let status=panel.querySelector('.ach-scam-status');if(!status){status=make('p');status.className='ach-scam-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_DIAGNOSTICS?.();const c=d?.counters||{};const msg='Foreground: '+(d?.foreground?'yes':'no')+' • Fetch hook: '+(d?.fetchHook?'yes':'no')+' • Requests: '+(c.requests??0)+' • Responses: '+(c.responses??0)+' • Scam responses: '+(c.scamResponses??0)+' • Skipped: '+(c.skipped??0)+' • Errors: '+(c.errors??0)+' • Rings: '+(d?.scammingMarks??0)+' • Boards matched: '+(c.matchedRows??0)+' • No board: '+(c.scamNoBoard??0)+' • No target match: '+(c.scamUnmatched??0)+' • No qualifying move: '+(c.scamNoAdvice??0)+' • Button unavailable: '+(c.scamNoButton??0)+' • DP states: '+(c.scamDPStates??0)+' • Cache hits: '+(c.scamDPCacheHits??0)+' • Fallback recommendations: '+(c.scamFallbacks??0)+' • Search limits: '+(c.scamDPLimits??0)+' • Stop reasons: '+(Object.entries(c.scamDPReasons||{}).map(([k,v])=>k+' '+v).join(', ')||'none')+' • Compact popup: '+(d?.scamCompactPopup?'linked':'not linked')+' • Saved scams: '+(d?.savedScams??0)+' • Storage: '+(d?.progressStorage??'unknown');if(status.textContent!==msg)status.textContent=msg;}if(id==='arson'){let status=panel.querySelector('.ach-arson-status');if(!status){status=make('p');status.className='ach-arson-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_DIAGNOSTICS?.(),c=d?.counters||{};const msg='Foreground: '+(d?.foreground?'yes':'no')+' • Fetch hook: '+(d?.fetchHook?'yes':'no')+' • Arson responses: '+(c.arsonResponses??0)+' • Menus: '+(d?.arsonMenus??0)+' • Slots: '+(c.inventorySlots??0)+' • Jobs matched: '+(c.arsonJobMatches??0)+' • Marks: '+(d?.arsonMarks??0)+(d?.arsonThresholds?.length?' • Stage: '+[...new Set(d.arsonThresholds.map(x=>x.reason||x.decision||(x.ready?'ready to ignite':'fuel placement')))].join('; '):'')+' • Saved jobs: '+(d?.savedArsonJobs??0)+' • Storage: '+(d?.progressStorage??'unknown')+' • Errors: '+(c.errors??0)+(d?.arsonError?' • Render error':'');if(status.textContent!==msg)status.textContent=msg;}if(id==='pickpocketing'){let status=panel.querySelector('.ach-pick-skill-status');if(!status){status=make('p');status.className='ach-pick-skill-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_PICKPOCKET_DIAGNOSTICS?.();const skill=d?.skill;const message=(skill==null?'Detected Pickpocketing skill: unavailable (conservative guide fallback colours).':'Detected Pickpocketing skill: '+skill+' ('+d.skillSource+')')+(d?.inputs?' • Targets: '+d.inputs.targets+' • Green: '+d.inputs.green+' • Missing build: '+d.inputs.missingBuild+' • Missing activity: '+d.inputs.missingActivity+' • Reference: '+(d.inputs.reference||0)+' • Estimated: '+(d.inputs.estimated||0)+' • Changed from reference: '+(d.inputs.adjusted||0)+' • Unknown: '+(d.inputs.unmatched||0):'');if(status.textContent!==message)status.textContent=message;}}
function schedule(){if(queued||!active())return;if(!route()&&!panel)return;queued=true;achMicrotask(()=>{queued=false;try{render();}catch(e){console.warn('[ACH Help] render error',e?.name);}});}
new MutationObserver(schedule).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','aria-label','title','data-crime-skill','data-skill-level','aria-valuenow']});
achUpdateHelp=schedule;
for(const event of ['hashchange','popstate','focus','resize','pageshow','tornpda:tabState'])window.addEventListener(event,schedule);
for(const event of ['touchstart','pointerdown','click'])document.addEventListener(event,e=>{if(e.isTrusted)schedule();},{capture:true,passive:true});document.addEventListener('visibilitychange',schedule);document.addEventListener('resume',schedule);schedule();
})();

})(); // achBootstrap
