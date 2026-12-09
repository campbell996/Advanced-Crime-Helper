// ==UserScript==
// @name         Advanced Crime Helper (ACH)
// @namespace    BFTD.AdvancedCrimeHelper
// @version      1.2.29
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
(function achBootstrap(){
'use strict';
const achOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const achMicrotask=typeof queueMicrotask==='function'?queueMicrotask.bind(globalThis):fn=>Promise.resolve().then(fn);
const achBrowser=typeof window!=='undefined'&&typeof document!=='undefined';
let achTouchUntil=0;
let achFocusLost=false;
const achVisible=()=>achBrowser&&document.visibilityState==='visible'&&!document.hidden;
const achTouchActive=()=>achVisible()&&!achFocusLost&&Date.now()<achTouchUntil;
// Native PDA foreground state, from the app's documented injected cache and events.
const achPage=achBrowser?(typeof unsafeWindow!=='undefined'?unsafeWindow:window):null;
const achValidPdaState=s=>s&&typeof s.isActiveTab==='boolean'&&typeof s.isWebViewVisible==='boolean'&&typeof s.isOnScreen==='boolean';
let achPdaState=achValidPdaState(achPage?.__tornpda?.tab?.state)?achPage.__tornpda.tab.state:null;
let achPdaEventSeen=false;
const achPdaForeground=()=>{if(!achPdaEventSeen&&achValidPdaState(achPage?.__tornpda?.tab?.state))achPdaState=achPage.__tornpda.tab.state;return achPdaState===null?null:achPdaState.isActiveTab&&achPdaState.isWebViewVisible&&achPdaState.isOnScreen;};
const achActive=()=>achVisible()&&!achFocusLost&&(achPdaForeground()??(document.hasFocus()||achTouchActive()));
const achParam=(part,name)=>{const p=new URLSearchParams(part);for(const [key,value] of p)if(key.toLowerCase()===name.toLowerCase())return value;return null;};
const achCrimes=()=>achParam(location.search,'sid')?.toLowerCase()==='crimes';
const achRoute=()=>{
 if(!achCrimes())return null;
 const h=location.hash.toLowerCase(), ids={12:'scamming',13:'arson',5:'pickpocketing'};
 for(const [id,name] of Object.entries(ids))if(new RegExp('(?:^|[/#?&=])'+name+'(?:[/?&#]|$)|(?:^|[?&#])typeid='+id+'(?:[&#/]|$)','i').test(h))return name;
 if(!h||h==='#'||h==='#/')return ids[achParam(location.search,'typeID')]||null;
 return null;
};
if(achBrowser){
 // An actual touch on the visible page is foreground-interaction evidence on WebViews
 // where DOM focus is not yet reported. Never spoof focus, and revoke immediately on exit.
 const stop=()=>{achTouchUntil=0;achFocusLost=true;};
 const touch=e=>{if(!e.isTrusted||!achVisible()||!achCrimes())return;if(e.type==='touchstart'||e.type==='pointerdown'&&e.pointerType==='touch'){achFocusLost=false;achTouchUntil=Date.now()+10000;}};
 for(const type of ['touchstart','pointerdown'])document.addEventListener(type,touch,{capture:true,passive:true});
 window.addEventListener('blur',()=>{if(achPdaForeground()!==true)stop();});window.addEventListener('pagehide',stop);document.addEventListener('freeze',stop);
 window.addEventListener('tornpda:tabState',e=>{if(!achValidPdaState(e.detail))return;achPdaEventSeen=true;achPdaState=e.detail;if(achPdaForeground()&&achVisible())achFocusLost=false;else stop();});
 window.addEventListener('focus',()=>{if(achVisible())achFocusLost=false;});
 document.addEventListener('visibilitychange',()=>{if(!achVisible())stop();else if(document.hasFocus()||achPdaForeground()===true)achFocusLost=false;});
 window.addEventListener('pageshow',()=>{if(achVisible()&&(document.hasFocus()||achPdaForeground()===true))achFocusLost=false;});
}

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
function solve(t,mode='safe'){let result=solveCore(t,mode);
 // Only retry an intact opening when the normal cash search found no qualifying route.
 // Preserve existing payout priorities and the same risk cap; never recommend an unsafe guess.
 if(mode==='cash'&&result.index<0&&result.suspicion?.fresh&&t?.pip===0&&t?.turns===0){
  const extended=solveCore(t,mode,{depth:8});
  if(extended.index>=0)result={...extended,openingRetry:true};
 }
 if(!result.suspicion)return result;for(const x of result.choices){
 if(x.index<4){const steps=x.index===3?x.boosts:0,index=x.index===3?x.follow:x.index,stack=x.index===3?(t.multiplierUsed??0)+x.boosts:(t.multiplierUsed??0),r=ranges(t.scamMethod,stack)?.[index];if(r){const b=t.bar.map(norm),s=result.suspicion;const stress=projectedBar(b,{...s,stage:s.stage+2,samples:Math.max(1,s.samples||0)},steps+1,t.pip);x.stressRed=landingStats(stress,t.pip,r).red;}}}
 return result;}

function solveCore(t,mode='safe',opts={}){
 const bar=Array.isArray(t?.bar)?t.bar.map(norm):null,p=t?.pip,m=t?.multiplierUsed??0;
 const stop=(label,extra={})=>({label,choices:[],index:-1,...extra});
 if(!bar||bar.length!==50||!bar.every(x=>cells.has(x))||!Number.isInteger(p)||p<0||p>49)return stop('Read target / waiting for board');
 if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return stop('Target expired — refresh manually');
 if(bar[p]==='fail')return stop('Red zone — inspect target');
 const info=meritInfo(t,mode,bar);
 if(bar[p]==='hesitation')return stop(validNum(t.expire)&&t.expire-Date.now()/1000<7200?'Hesitation: expiry may precede cooldown; reassess manually':'Wait for hesitation cooldown; reassess after removal',{merit:info});
 if(bar[p]==='concern'){const sc=concernScenarios(t,mode,suspicion(t,bar),bar);return stop(sc.some(x=>x.viable)?'Resolve concern manually, then reassess':'Concern: no viable modeled recovery — consider abandon',{concern:sc,merit:info});}
 if(info&&!info.eligible)return stop(info.text,{merit:info});
 if(info&&!bar.some(k=>mode==='grift'?reward[k]>=2:!!reward[k]))return stop('No qualifying reward zone remains',{merit:info});
 const r=ranges(t.scamMethod,m),rw=reward[bar[p]]||0;
 if(!r)return stop(rw&&!info?'Capitalize available; movement model unavailable':'Movement model unavailable for this tier',{index:rw&&!info?4:-1,merit:info});
 const s=suspicion(t,bar),decep=mode==='decep',grift=mode==='grift',merit=decep||grift,cash=mode==='cash',limit=merit?.10:cash?.1:0,depth=opts.depth??5,cost=merit?.08:cash?.28:.42,penalty=merit?20:cash?14:30;
 const initialMask=eventMask(t);const groupMasks=bar.map((k,i)=>{if(!['concern','hesitation'].includes(k))return 0n;let a=i,z=i;while(a>0&&bar[a-1]===k)a--;while(z<49&&bar[z+1]===k)z++;let mask=0n;for(let j=a;j<=z;j++)mask|=1n<<BigInt(j);return mask;});
 const expiry=validNum(t.expire)&&t.expire>0?t.expire-Date.now()/1000:null;
 const table=displacement[tiers[methodKey(t.scamMethod)]],memo=new Map(),boards=new Map();
 const utility=(k,mask)=>reward[k]?(decep?(mask===15?25:0):grift?(reward[k]>=2?25+reward[k]/10:0):cash?3*reward[k]:reward[k]+1):0;
 const empty={value:0,pathRisk:0,completion:0,highPayout:0,mediumPayout:0,progress:0,index:-1};
 function getBoard(g,p,cleared){if(g===0&&cleared===0n)return bar;const k=`${g}:${p}:${cleared}`;if(!boards.has(k)){const b=cleared?bar.map((v,i)=>(cleared&(1n<<BigInt(i)))?'neutral':v):bar;boards.set(k,projectedBar(b,s,g,p));}return boards.get(k);}
 function eligible(a){return a.red<=limit+1e-10&&a.pathRisk<=limit+1e-10&&(cash?a.completion>0:a.value>0);}
 function byValue(a,b){return b.value-a.value||a.pathRisk-b.pathRisk||a.index-b.index;}
 // Rank cash-out probabilities over the modeled route, including moves after the next landing.
 function byPayout(a, b) {
  return b.highPayout - a.highPayout || b.mediumPayout - a.mediumPayout || b.completion - a.completion || byValue(a, b);
 }
 const compare = cash ? byPayout : byValue;
 function choose(list){return list.filter(eligible).sort(compare)[0]||empty;}
 function actions(pos,stack,left,g,started,mask,cleared,waits){const b=getBoard(g,pos,cleared),list=[];const v=utility(b[pos],mask);
  if(v)list.push({index:4,value:v,red:0,soft:0,reward:1,high:b[pos]==='high'?1:0,pathRisk:0,completion:1,highPayout:b[pos]==='high'?1:0,mediumPayout:b[pos]==='medium'?1:0,progress:0,nerve:3});
  if(left<=0||['fail','concern','hesitation'].includes(b[pos]))return list;
  for(let index=0;index<3;index++){if(index===2&&pos===0)continue;const range=table[index][stack],stats=landingStats(b,pos,range);let value=0,pathRisk=0,completion=0,highPayout=0,mediumPayout=0,progress=0;
   for(const o of stats.outcomes){if(o.critical){value-=penalty;pathRisk++;continue;}
    const flag=bit(o.kind),newFlag=decep&&flag&&!(mask&flag),nextMask=mask|flag;
    // Merit-only continuation scenarios: concern clears after two modeled attempts; hesitation clears after a modeled wait. Not empirical probabilities.
    if(o.kind==='concern'||o.kind==='hesitation'){if(!merit){value-=cash?1.5:3;continue;}const attempts=o.kind==='concern'?2:0;if(o.kind==='hesitation'&&(expiry===null||expiry<(waits+1)*7200)){continue;}if(left<1+attempts){continue;}const child=best(o.end,0,left-1-attempts,g+1+attempts,true,nextMask,cleared|groupMasks[o.landing],waits+(o.kind==='hesitation'?1:0));value+=child.value+(newFlag?1:0)-attempts*cost;pathRisk+=child.pathRisk;completion+=child.completion;highPayout+=child.highPayout;mediumPayout+=child.mediumPayout;progress+=(newFlag?1:0)+child.progress;continue;}
    const extra=o.kind==='sensitivity'?1:0;const child=best(o.end,0,left-1,g+1+extra,true,nextMask,cleared,waits);
    value+=child.value+(newFlag?1:0)-(o.hazard?(merit?.1:cash?1:2):0);pathRisk+=child.pathRisk;completion+=child.completion;highPayout+=child.highPayout;mediumPayout+=child.mediumPayout;progress+=(newFlag?1:0)+child.progress;
   }
   const n=stats.outcomes.length;const {outcomes,...metrics}=stats;list.push({...metrics,index,range,value:value/n-cost,pathRisk:pathRisk/n,completion:completion/n,highPayout:highPayout/n,mediumPayout:mediumPayout/n,progress:progress/n,nerve:3});
  }
  if(stack<5&&left>=2){const child=best(pos,stack+1,left-1,g+(started?1:0),started,mask,cleared,waits);if(child.index>=0&&child.index!==4){const follow=child.index===3?child.follow:child.index;list.push({index:3,value:child.value-cost,red:0,soft:0,reward:0,high:0,pathRisk:child.pathRisk,completion:child.completion,highPayout:child.highPayout,mediumPayout:child.mediumPayout,progress:child.progress,follow,followRed:child.index===3?child.followRed:child.red,boosts:1+(child.index===3?child.boosts:0),nerve:3});}}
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
  if (url.origin !== new URL(base).origin || !['/page.php', '/loader.php'].includes(url.pathname) || url.searchParams.get('sid') !== 'crimesData') return null;
  const body = init?.body;
  const fields = typeof body?.get === 'function' ? body : typeof body === 'string' ? new URLSearchParams(body) : null;
  const typeOf=p=>{if(!p)return null;const direct=p.get('typeID');if(direct!=null)return String(direct);if(typeof p.entries==='function')for(const [k,v] of p.entries())if(String(k).toLowerCase()==='typeid')return String(v);return null;};
  return {type: typeOf(url.searchParams) || typeOf(fields) || null};
 } catch {
  return null;
 }
}
async function requestType(copy) {
 try {
  const contentType = copy.headers.get('content-type') || '';
  if (/^multipart\/form-data\b/i.test(contentType)) return (await copy.formData()).get('typeID');
  return new URLSearchParams(await copy.text()).get('typeID');
 } catch {
  return null;
 }
}
// UI-only adapter. Do not guess an index when the native layout is incomplete.
function visible(e){return !!e&&e.isConnected!==false&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).display!=='none'&&!e.closest('[hidden], [aria-hidden=true]');}
function usable(e){return visible(e)&&!e.disabled&&!e.matches('[disabled], [aria-disabled=true], [class*=disabled___]')&&!e.closest('[disabled], [aria-disabled=true], [inert], [class*=disabled___]');}
function actionLabel(e){return [e.getAttribute('aria-label'),e.getAttribute('title'),e.textContent].map(norm).filter(Boolean);}
function nativeAction(card,sol,keepWhileBusy){
 if(!sol)return null;
 const available = button => usable(button) || (keepWhileBusy?.(button) && visible(button));
 if (Number.isInteger(sol.index) && sol.index >= 0 && sol.index < 5) {
  const elements = [...card.querySelectorAll('.response-type-button')];
  const visibleButtons = elements.filter(visible);
  // Hidden actions occupy a native position when all five share one container.
  const parent = elements[0]?.parentElement;
  const completeGroup = elements.length === 5 && parent && elements.every(button => button.parentElement === parent);
  const buttons = completeGroup ? elements : visibleButtons;
  if (buttons.length !== 5) return null;
  const target = buttons[sol.index];
  return available(target) ? target : null;
 }
 if(sol.concern?.some(x=>x.viable)){const buttons=[...card.querySelectorAll('button, [role=button]')].filter(e=>available(e)&&actionLabel(e).includes('resolve concern'));return buttons.length===1?buttons[0]:null;}
 return null;
}
function syncHighlights(previous,next){for(const e of previous.keys())if(!next.has(e)){e.classList.remove('ach-recommend');e.removeAttribute?.('data-ach-next');}for(const e of next.keys()){if(!e.classList.contains('ach-recommend'))e.classList.add('ach-recommend');if(e.getAttribute('data-ach-next')!=='1')e.setAttribute?.('data-ach-next','1');}return next;}
function scamInteger(v){return typeof v==='string'&&/^\d+$/.test(v.trim())&&Number.isSafeInteger(Number(v))?Number(v):v;}
function parseTargets(data,previous=[]){const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;return raw.filter(x=>x&&typeof x==='object'&&typeof x.email==='string'&&x.email.includes('@')).slice(0,200).map(x=>{const t={subID:x.subID??x.id,email:x.email,scamMethod:String(x.scamMethod??''),pip:scamInteger(x.pip??(x.new&&goodBoard(x.bar)?0:undefined)),bar:goodBoard(x.bar)?x.bar.map(norm):null,multiplierUsed:scamInteger(x.multiplierUsed??0),expire:scamInteger(x.expire),turns:scamInteger(x.turns??0),temptationAttempt:scamInteger(x.temptationAttempt),sensitivityAttempt:scamInteger(x.sensitivityAttempt),hesitationAttempt:scamInteger(x.hesitationAttempt),concernAttempt:scamInteger(x.concernAttempt)};const matches=x.new?[]:previous.filter(old=>sameTarget(old,t));return observeTarget(matches.length===1?matches[0]:null,t);});}
function targetForCard(card, items) {
 const addresses = new Set(items.map(t => norm(t.email)));
 const emails = new Set(String(card.innerText ?? card.textContent ?? '').toLowerCase().match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/g) || []);
 for (const element of card.querySelectorAll('[class*=email___], span, div, p, [aria-label], [title]')) {
  if (visible(element)) for(const label of [element.getAttribute?.('title'),element.getAttribute?.('aria-label')]){const exact=norm(label);if(addresses.has(exact))emails.add(exact);}
  if (element.children.length) continue;
  const email = norm(element.textContent);
  if (addresses.has(email) && visible(element)) emails.add(email);
 }
 const matches = items.filter(t => t.email && emails.has(norm(t.email)));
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
const arsonLowKeys=new Set(['kerosene','methane tank','oxygen tank','potassium nitrate']);
const arsonLowRequirement=x=>/\binsurance\b|\baccidental cause\b/.test(x);
const arsonHighRequirement=x=>/highly suspicious|high.suspicion|suspicious fire/.test(x);
const arsonSpecialRequirement=x=>arsonLowRequirement(x)||arsonHighRequirement(x)||/high.visibility|plant evidence|specific accelerant|accelerant requested|accelerant required/.test(x);
function knownArsonRequirements(text,existing=[]){
 const label=norm(text),result=new Set(existing.map(norm));
 if(/\bcottage\s*dead giveaway\b/.test(label)){result.add('accidental cause requested');result.add('insurance claim required');}
 return [...result];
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
// Only observe native game requests; never issue a request.
function arsonAttempt(input,init,base){try{const u=new URL(typeof input==='string'?input:input?.url??String(input),base),b=init?.body,f=typeof b?.get==='function'?b:typeof b==='string'?new URLSearchParams(b):null;const get=k=>u.searchParams.get(k)??f?.get(k);const id=get('value1'),key=materialIds[get('value2')];return get('step')==='attempt'&&get('typeID')==='13'&&get('crimeID')==='331'&&/^\d+$/.test(id||'')&&arsonFuels[key]?{id,key}:null;}catch{return null;}}
function recordArsonPlacement(ledger,attempt,data){if(!attempt||norm(data?.DB?.outcome?.result)!=='success')return false;const old=ledger.get(attempt.id)||{};ledger.set(attempt.id,{...old,[attempt.key]:(old[attempt.key]||0)+1});return true;}
function mergeArsonResponse(previous,ledger,attempt,data){
 recordArsonPlacement(ledger,attempt,data);
 const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;
 const partial=!!attempt||raw.some(t=>typeof t?.title!=='string'||typeof t?.story!=='string');
 const merged=partial?previous.slice():[];
 for(const row of raw){if(!row||typeof row!=='object')continue;const id=row.subID==null?null:String(row.subID);const old=id===null?null:previous.find(t=>String(t.subID)===id);const t={...old,...row};if(attempt&&id===attempt.id){if(!achOwn(row,'placements'))delete t.placements;if(!achOwn(row,'placedMaterials'))delete t.placedMaterials;}if(typeof t.title!=='string'||typeof t.story!=='string')continue;const pos=id===null?-1:merged.findIndex(x=>String(x.subID)===id);if(pos>=0)merged[pos]=t;else merged.push(t);if(id!==null&&(achOwn(row,'placements')||achOwn(row,'placedMaterials')))ledger.set(id,{...arsonConfirmed(row).placements});}
 if(!raw.length&&!partial)ledger.clear();while(ledger.size>200)ledger.delete(ledger.keys().next().value);
 return merged.slice(0,200);
}
const materialAliases = {'saltpetre':'potassium nitrate','magnesium':'magnesium shavings','oxygen':'oxygen tank','methane':'methane tank','hydrogen':'hydrogen tank','molotov':'molotov cocktail','fire blanket':'blanket'};
const igniters=['windproof lighter','lighter','molotov cocktail','flamethrower'];
const dampeners=['fire extinguisher','sand','blanket'];
function parseArsonMaterial(label){
 const m=norm(label).match(/^(.+?)\s+(\d+(?:[, ]\d{3})*)\s+owned(?:[ ,]+(recommended|requested))?$/);
 if(!m)return null;
 const key=materialAliases[m[1]]||m[1], owned=Number(m[2].replace(/[, ]/g,''));
 if(!Number.isSafeInteger(owned))return null;
 const kind=arsonFuels[key]?.[1]||(igniters.includes(key)?'igniter':dampeners.includes(key)?'damper':null);
 return kind?{key,kind,owned,flag:m[3]}:null;
}
function nativeMaterial(button,wrap=button){
 const labels=[button.getAttribute('data-item-name'),wrap.getAttribute('data-item-name'),button.getAttribute('aria-label'),button.getAttribute('title'),wrap.getAttribute('aria-label'),wrap.getAttribute('title'),...Array.from(wrap.querySelectorAll('img[alt], [aria-label], [title]')).flatMap(x=>[x.getAttribute('alt'),x.getAttribute('aria-label'),x.getAttribute('title')])].filter(Boolean);
 for(const label of labels){const parsed=parseArsonMaterial(label);if(parsed)return parsed;}
 const keys=[...Object.keys(arsonFuels),...Object.keys(materialAliases),...igniters,...dampeners].sort((a,b)=>b.length-a.length);
 for(const label of labels){const value=norm(label);const key=keys.find(k=>value===k||value.startsWith(k+' ')||value.startsWith(k+':'));if(!key)continue;
  const canonical=materialAliases[key]||key,kind=arsonFuels[canonical]?.[1]||(igniters.includes(canonical)?'igniter':dampeners.includes(canonical)?'damper':null);if(!kind)continue;
  const unavailable=/\blocked\b/.test(value);const tail=value.slice(key.length);const number=tail.match(/^[:\s]*(\d[\d,]*)\s*(?:owned|available|left)\b/)?.[1]||tail.match(/^[:\s]*(\d[\d,]*)\s*$/)?.[1]||norm(button.textContent).match(/^(\d[\d,]*)$/)?.[1];
  const owned=number?Number(number.replace(/,/g,'')):0;if(!Number.isSafeInteger(owned))continue;
  return {key:canonical,kind,owned,flag:value.includes('requested')?'requested':value.includes('recommended')?'recommended':undefined,locked:unavailable};
 }
 const itemId=button.getAttribute('data-item-id')||wrap.getAttribute('data-item-id')||[wrap,...wrap.querySelectorAll('[src],[style]')].map(e=>String(e.getAttribute('src')||e.getAttribute('style')||'').match(/\/items\/(\d+)\//)?.[1]).find(x=>materialIds[x]);
 const key=materialIds[itemId];if(key){const n=norm(button.textContent).match(/^([\d,]+)$/)?.[1];return {key,kind:arsonFuels[key]?.[1]||(igniters.includes(key)?'igniter':'damper'),owned:n?Number(n.replace(/,/g,'')):0,locked:false};}
 return null;
}
function arsonActionName(label){return norm(label).match(/^(place|stoke|ignite|dampen)(?:\s+(?:fuel|fire))?\s*(?:[·:|–-]?\s*\d+(?:\s*nerve)?)?$/)?.[1]||null;}
// After ignition, red means hold/no recommended material action, not guaranteed success.
function arsonFireDecision(job,conditions){
 const range=conditions.map(x=>x.match(/(?:damage range|between)[^\d]*(\d+(?:\.\d+)?)\s*%?\s*(?:-|–|—|and|to)\s*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean);
 const floors=conditions.map(x=>x.match(/(?:minimum(?: damage)?|more than|at least|over)[^\d]*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean).map(m=>Number(m[1]));
 const caps=conditions.map(x=>x.match(/(?:maximum(?: damage)?|less than|under|at most)[^\d]*(\d+(?:\.\d+)?)\s*%/)).filter(Boolean).map(m=>Number(m[1]));
 for(const m of range){floors.push(Number(m[1]));caps.push(Number(m[2]));}
 if(Number.isFinite(job.damageCap))caps.push(job.damageCap);
 if(conditions.some(x=>/total destruction/.test(x)))floors.push(100);
 const cap=caps.length?Math.min(...caps):null;
 const unresolved=conditions.some(x=>/damage range|minimum damage|maximum damage|less than|more than/.test(x))&&!range.length&&!floors.length&&!caps.length;
 const goal=floors.length?Math.max(...floors):cap===null&&!unresolved?100:null;
 const forecast=job.projectedDamage, current=job.currentDamage;
 if(job.fireActive===false)return 'hold';
 if(!Number.isFinite(forecast)||unresolved||cap!==null&&goal!==null&&goal>cap)return 'unknown';
 // A forecast above the cap may justify dampening, provided the damage has not already exceeded it.
 if(cap!==null&&forecast>cap&&(!Number.isFinite(current)||current<cap))return 'damper';
 // Only a complete forecast supports concluding that more material is needed.
 // For upper-bound-only jobs do not assume that another placement will fit the cap.
 if(job.fireActive===true&&job.forecastComplete===true&&goal!==null&&forecast<goal&&!(cap!==null&&forecast>=cap))return 'fuel';
 if(job.forecastComplete!==true||job.fireActive!==true)return 'unknown';
 if(goal!==null&&forecast>=goal&&(cap===null||forecast<=cap))return 'hold';
 if(goal===null&&cap!==null&&forecast<=cap)return 'hold';
 return 'unknown';
}
function rankArson(items,job={}){
 const fuels=items.filter(x=>arsonFuels[x.key]);
 const available=items.filter(x=>x.owned>0&&!x.locked);
 const conditions=(job.requirements||[]).map(norm);
 const cap=conditions.some(x=>/maximum damage|damage range|less than|under \d/.test(x));
 const capped=cap||Number.isFinite(job.damageCap);
 const low=conditions.some(arsonLowRequirement);
 const high=conditions.some(arsonHighRequirement);
 const special=conditions.some(x=>arsonSpecialRequirement(x)||!/total destruction|damage range|minimum damage|maximum damage|more than|less than|at least|at most|over \d|under \d|between \d/.test(x));
 const visibility=conditions.some(x=>/high.visibility/.test(x));
 const total=conditions.some(x=>/total destruction/.test(x));
 const categories=conditions.filter(x=>/accelerant/.test(x)).map(x=>/\bliquids?\b/.test(x)?'liquid':/\bsolids?\b/.test(x)?'solid':/\b(?:gaseous|gases|gas)\b/.test(x)?'gas':null);
 const hasNativePreference=fuels.some(x=>x.flag==='requested'||x.flag==='recommended');
 const eligible=x=>(!low||arsonLowKeys.has(x.key))&&categories.every(c=>c?x.kind===c:!hasNativePreference||!!x.flag);
 const order=low?(job.stage==='stoke'?['oxygen tank','methane tank','potassium nitrate','kerosene']:['kerosene','methane tank','hydrogen tank','oxygen tank','potassium nitrate']):visibility?['diesel','magnesium shavings']:high?(job.stage==='stoke'?['magnesium shavings','gasoline']:['gasoline','magnesium shavings']):job.stage==='stoke'?['oxygen tank','potassium nitrate','diesel','hydrogen tank','methane tank','kerosene']:['gasoline','diesel','kerosene','potassium nitrate','magnesium shavings','thermite','oxygen tank','methane tank','hydrogen tank'];
 const score=x=>!eligible(x)?-100:x.flag==='requested'?100:x.flag==='recommended'?90:order.includes(x.key)?60-order.indexOf(x.key)*7:0;
 const marks=new Map();
 // Rank auxiliary materials only when the native game stage calls for them.
 // A positive stock count remains valid during temporary control disabling.
 const rankSupport=(kind,order)=>{
  const pool=items.filter(x=>x.kind===kind&&order.includes(x.key));
  const supportEligible=x=>!(low&&kind==='igniter')||['lighter','windproof lighter'].includes(x.key);
  const priority=x=>(x.flag==='requested'?200:x.flag==='recommended'?100:0)+order.length-order.indexOf(x.key);
  const ranked=available.filter(x=>x.kind===kind&&order.includes(x.key)&&supportEligible(x)).sort((a,b)=>priority(b)-priority(a));
  const keys=[...new Set(ranked.map(x=>x.key))];
  for(const x of pool){const i=keys.indexOf(x.key);marks.set(x.key,i===0?'green':i===1?'yellow':'red');}
  return keys.length>0;
 };
 if(job.previewSupport){rankSupport('igniter',igniters);rankSupport('damper',dampeners);}
 const sorted=fuels.filter(x=>x.owned>0&&!x.locked&&eligible(x)).sort((a,b)=>score(b)-score(a));
 const best=sorted[0];
 const placements=job.placements||{};
 const confirmed=Object.entries(placements).filter(([k,v])=>arsonFuels[k]&&Number.isSafeInteger(v)&&v>0);
 const count=confirmed.filter(([k])=>eligible({key:k,kind:arsonFuels[k][1],flag:items.find(x=>x.key===k)?.flag})).reduce((a,[,v])=>a+v,0);
 const explicitTotal=Number.isSafeInteger(job.requiredFuelCount)&&job.requiredFuelCount>0?job.requiredFuelCount:null;
 const starter=explicitTotal??(job.stage==='place'&&!capped&&!special&&conditions.every(x=>/total destruction|high.visibility|highly suspicious|high.suspicion|insurance (?:claim|requirement)|accidental cause|accelerant/.test(x))?(total?(best?.kind==='liquid'&&Number.isInteger(job.areas)&&job.areas>0&&job.areas<=5?Math.min(5,job.areas+1):null):1):null);
 // The selected fuel can leave the native action labelled PLACE even after enough
 // starters are confirmed. Ignite availability alone does not prove sufficient fuel.
 const incompatiblePlaced=confirmed.some(([k])=>!eligible({key:k,kind:arsonFuels[k][1],flag:items.find(x=>x.key===k)?.flag}));
 const ready=job.stage==='place'&&count>0&&!incompatiblePlaced&&!(low&&high)&&(job.fuelReady===true||(starter!==null&&count>=starter));
 if(job.stage==='stoke'){
  const damageDecision=arsonFireDecision(job,conditions);
  // Damage alone cannot confirm suspicion, visibility, evidence or other special objectives.
  // No unknown state is painted as a completed / all-red recommendation.
  const decision=job.fireActive===false?'hold':(low&&high||job.jobMatched===false||special&&damageDecision!=='damper'?'unknown':damageDecision);
  // Every material, including unavailable choices, starts red after ignition.
  for(const x of items)marks.set(x.key,'red');
  if(decision==='unknown'){
   for(const x of available)if(x.kind==='damper'||arsonFuels[x.key]&&eligible(x))marks.delete(x.key);
  }else if(decision==='damper'){
   if(rankSupport('damper',dampeners))for(const x of items)if(x.kind==='damper'&&marks.get(x.key)!=='green')marks.set(x.key,'red');
  }else if(decision==='fuel'&&best)marks.set(best.key,'green');
  return {marks,starter,count,ready:false,postIgnition:true,decision,damp:decision==='damper',supportKind:decision==='damper'?'damper':undefined};
 }
 if(!job.stage||low&&high||job.jobMatched===false)return {marks:new Map(),starter,count,ready:false};
 if(ready){for(const [k] of confirmed)marks.set(k,'red');rankSupport('igniter',igniters);return {marks,starter,count,ready,supportKind:'igniter'};}
 if(!special&&!job.previewSupport&&job.stage==='place'&&job.igniteReady&&(count===0||starter===null)&&rankSupport('igniter',igniters))return {marks,starter,count,ready:false,supportKind:'igniter'};
 for(const f of fuels){if(f.key===best?.key)marks.set(f.key,special&&count>0&&starter===null?'yellow':'green');else marks.set(f.key,eligible(f)&&score(f)>=39?'yellow':'red');}
 // Special jobs lack a validated optimal starter count; do not imply ignition readiness.
 if(special&&!ready)for(const x of items)if(x.kind==='igniter'&&marks.get(x.key)==='green')marks.set(x.key,'yellow');
 return {marks,starter,count,ready:false};
}
function parseArsonTargets(data){const raw=data?.DB?.crimesByType?.targets;if(!Array.isArray(raw))return null;return raw.filter(t=>typeof t?.title==='string'&&typeof t?.story==='string').slice(0,200);}
function arsonTargetForJob(job,targets){const lines=String(job.innerText??job.textContent??'').split(/\n/).map(norm);const scenario=job.querySelector?.('[class*=scenario___]');const titleStory=job.querySelector?.('[class*=titleAndScenario]');const flat=norm(job.innerText??job.textContent??'');const matches=targets.filter(t=>(flat.includes(norm(t.title+' '+t.story))||flat.includes(norm(t.title+t.story)))||(titleStory&&[norm(t.title+t.story),norm(t.title+' '+t.story)].includes(norm(titleStory.textContent)))||(lines.includes(norm(t.title))&&lines.includes(norm(t.story)))||(scenario&&norm(scenario.textContent)===norm(t.story)&&norm(scenario.previousElementSibling?.textContent)===norm(t.title)));return matches.length===1?matches[0]:null;}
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
function syncArson(previous,next){for(const e of previous.keys())if(!next.has(e))e.removeAttribute('data-ach-arson');for(const [e,c] of next)if(e.getAttribute('data-ach-arson')!==c)e.setAttribute('data-ach-arson',c);return next;}
if(typeof module==='object'&&module.exports){module.exports={solve,ranges,morale,remaining,requestInfo,destination,suspicion,forecastGrowth,projectedBar,landingStats,methodKey,eventMask,observeTarget,griftEligible,meritInfo,clearZone,concernScenarios,sameTarget,nativeAction,syncHighlights,parseTargets,targetForCard,scammingPayload,preservePartialTargets,mergeScamUpdate,parseArsonFuel,chooseArsonFuel,parseArsonMaterial,rankArson,knownArsonRequirements,parseArsonTargets,arsonTargetForJob,arsonConfirmed,syncArson,nativeMaterial,arsonActionName,arsonAttempt,recordArsonPlacement,mergeArsonResponse};return;}
const w=typeof unsafeWindow!=='undefined'?unsafeWindow:window;
// Single instance guard. Do not pretend to install if an old copy is already active.
const oldInstance=Object.keys(w).some(k=>/^__BFTD_ACH_\d+__$/.test(k)&&w[k]===true);
if(oldInstance||w.__BFTD_ACH_1211__){console.warn('[ACH 1.2.29] Another ACH instance is active; disable old copies and reload.');return;}
w.__BFTD_ACH_1211__=true;
const counters={requests:0,responses:0,scamResponses:0,arsonResponses:0,skipped:0,errors:0,renders:0,matchedRows:0,inventorySlots:0,arsonJobMatches:0,scamUnmatched:0,scamNoBoard:0,scamNoAdvice:0,scamNoButton:0,scamOpeningRetries:0};
let runtimeError=null;

let state={targets:[]},seq=0,highlighted=new Map(),epoch=0,interaction=Date.now(),needsRefresh=false;
let windowFocused;
let arsonMarks = new Map(), arsonTargets = [], arsonError=null;
let arsonSelectionCache=new Map(), arsonPlacementLedger=new Map(), arsonPendingPlace=null, arsonMobileOpener=null;
const interactionWindow = 60000;
const waiting = new Set();
const focusWaiters = new Set();
const solutionCache = new Map();
const onCrimes=achCrimes;
const visibleCrimes=()=>achVisible()&&onCrimes();
const active=()=>visibleCrimes()&&achActive();
const recent=()=>Date.now()-interaction<=interactionWindow;
const interacting=()=>active()&&recent();
const awaitingFocus=()=>achPdaForeground()!==false&&windowFocused===undefined&&visibleCrimes()&&recent();
const root=()=>document.querySelector('.scamming-root, [class*=scammingRoot_]');
const scammingHash=()=>achRoute()==='scamming';
const arsonHash=()=>achRoute()==='arson';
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
const original = w.fetch;
if (typeof original === 'function') {
 w.fetch = function (...args) {
  const [input, init] = args;
  syncRoute();
  const info = requestInfo(input, init, location.href);
  if (!info || (achRoute()&&!scammingHash()&&!arsonHash()||location.hash&&location.hash!=='#'&&location.hash!=='#/'&&!scammingHash()&&!arsonHash()) || (info.type && !['12','13'].includes(info.type)) || !onCrimes() || (info.type && info.type !== (arsonHash()?'13':'12'))) return Reflect.apply(original, this, args);
  counters.requests++;
  const n = ++seq;
  if (!interacting() && !awaitingFocus()) {
   counters.skipped++;
   if (!active()) { if(info.type!=='13'&&!arsonHash()) needsRefresh = true; else arsonTargets=[]; }
   return Reflect.apply(original, this, args);
  }

  let bodyCopy;
  if ((!info.type || arsonHash()) && init?.body == null && input?.body && typeof input.clone === 'function') {
   try { bodyCopy = input.clone(); } catch {}
  }
  const requestEpoch = epoch, routeType = arsonHash()?'13':'12';
  const pending = () => epoch === requestEpoch && waiting.has(n);
  const stillCurrent = () => pending() && interacting();
  waiting.add(n);

  async function readResponse(response) {
   let copy;
   try {
    if (!pending() || (!interacting() && !awaitingFocus())) return;
    // Torn may start reading its response as soon as this function yields.
    if (response?.ok) {
     try { copy = response.clone(); } catch {}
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
    if(routeType==='13'){let attempt=arsonAttempt(input,init,location.href);if(!attempt&&arsonBody){try{const f=arsonBody.headers.get('content-type')?.includes('multipart/form-data')?await arsonBody.formData():await arsonBody.text();attempt=arsonAttempt(input,{body:f},location.href);}catch{}}if(!stillCurrent())return;const targets=(type==='13'||attempt||data?.DB?.crimesByType?.targets?.some?.(t=>t?.title&&t?.story&&('flamesPrefetch' in t||'placedMaterials' in t||'placements' in t)))?mergeArsonResponse(arsonTargets,arsonPlacementLedger,attempt,data):null;if(targets!==null){counters.arsonResponses++;arsonTargets=targets;}} else {const targets = scammingPayload(data, type) ? mergeScamUpdate(data, state.targets) : null; if(targets!==null){counters.scamResponses++;updateTargets(n,targets);}}
   } catch {
    counters.errors++;
   } finally {
    for (const branch of [copy, bodyCopy]) {
     if (branch?.body && !branch.bodyUsed) try { void Promise.resolve(branch.body.cancel()).catch(() => {}); } catch {}
    }
    if (epoch === requestEpoch) {
     waiting.delete(n);
     schedule();
    }
   }
  }

  try {
   const result = Reflect.apply(original, this, args);
   // Listen on Torn's promise directly, including across userscript realms.
   Promise.resolve(result).then(readResponse, () => readResponse(null)).catch(()=>{counters.errors++;});
   return result;
  } catch (error) {
   void readResponse(null);
   throw error;
  }
 };
}
// Alternate native transport: observe an existing, user-initiated XMLHttpRequest, if used.
// Never initiate or repeat a request. Capture only on the currently active crime route.
const xhrMeta=new WeakMap();
if(w.XMLHttpRequest?.prototype){
 const xp=w.XMLHttpRequest.prototype,open=xp.open,send=xp.send;
 xp.open=function(method,url,...rest){const result=Reflect.apply(open,this,[method,url,...rest]);xhrMeta.set(this,{url});return result;};
 xp.send=function(body){const m=xhrMeta.get(this);if(!m)return Reflect.apply(send,this,arguments);
  const info=requestInfo(m.url,{body},location.href);if(!info)return Reflect.apply(send,this,arguments);if(!interacting()){if(!active()&&onCrimes()){if(info.type==='12'||!info.type&&!arsonHash())needsRefresh=true;else if(info.type==='13')arsonTargets=[];}return Reflect.apply(send,this,arguments);}
  syncRoute();const routeType=arsonHash()?'13':'12';if(info.type&&info.type!==routeType||location.hash&&!scammingHash()&&!arsonHash())return Reflect.apply(send,this,arguments);
  const n=++seq,requestEpoch=epoch;waiting.add(n);counters.requests++;
  this.addEventListener('loadend',()=>{try{if(epoch!==requestEpoch||!waiting.has(n)||!interacting()||this.status<200||this.status>=300)return;
    const data=this.responseType==='json'?this.response:!this.responseType||this.responseType==='text'?JSON.parse(this.responseText):null;if(!data)return;counters.responses++;
    if(routeType==='12'&&scammingPayload(data,info.type)){const targets=mergeScamUpdate(data,state.targets);if(targets!==null){counters.scamResponses++;updateTargets(n,targets);}}
    else if(routeType==='13'&&info.type==='13'){const targets=mergeArsonResponse(arsonTargets,arsonPlacementLedger,arsonAttempt(m.url,{body},location.href),data);if(targets!==null){counters.arsonResponses++;arsonTargets=targets;}}
   }catch{counters.errors++;}finally{waiting.delete(n);schedule();}},{once:true});
  try{return Reflect.apply(send,this,arguments);}catch(error){waiting.delete(n);throw error;}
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
  [data-ach-arson][data-ach-arson] {outline: 4px solid var(--ach-arson-color) !important;outline-offset:-4px !important;box-shadow: inset 0 0 0 3px var(--ach-arson-color), 0 0 5px var(--ach-arson-color) !important;}
  [data-ach-arson="green"] {--ach-arson-color:#25e65b;}
  [data-ach-arson="yellow"] {--ach-arson-color:#ffe22e;}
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
function cleanup(){highlighted=syncHighlights(highlighted,new Map());clearArsonNotes();}
function arsonJobInfo(job) {
 let requirements = [...job.querySelectorAll('[role=img][class*="requestIcon___"][aria-label], [class*=requestIcon_][title], [class*=requestIcon_][aria-label]')]
  .map(icon => norm(icon.getAttribute('aria-label')||icon.getAttribute('title')))
  .filter(label => label && !arsonMotives.has(label));
 for(const node of job.querySelectorAll('[aria-label],[title]'))if(visible(node))for(const label of [node.getAttribute('aria-label'),node.getAttribute('title')]){const value=norm(label);if(/^(?:insurance claim|insurance requirement|accidental cause|highly suspicious|suspicious fire|high visibility|total destruction|plant evidence|specific accelerant|(?:gaseous|liquid|solid) accelerant)(?:\s|:|$)/.test(value))requirements.push(value);}
 requirements=knownArsonRequirements(job.innerText??job.textContent??'',requirements);
 const actions = [...job.querySelectorAll('button, [role=button]')].filter(visible);
 const names = new Set();
 let igniteReady = false;
 for (const button of actions) {
  for (const label of actionLabel(button)) {
   const name = arsonActionName(label);
   if (name) names.add(name);
   if (name === 'ignite' && usable(button)) igniteReady = true;
  }
 }
 let stage = names.has('place')&&names.has('stoke')?null:names.has('stoke')||names.has('dampen')?'stoke':names.has('place')||names.has('ignite')?'place':null;
 const areaLabels = [...job.querySelectorAll('[aria-label],[title]')].filter(visible).flatMap(node => [node.getAttribute('aria-label'), node.getAttribute('title')]);
 const areas = areaLabels.map(label => norm(label).match(/^(\d+)\s+(?:fire\s+)?areas?$/)?.[1]).find(Boolean);
 const target=arsonTargetForJob(job,arsonTargets);
 if(target)requirements=knownArsonRequirements(target.title+' '+target.story,requirements);
 if(Array.isArray(target?.availableActions)){
  const nativeActions=target.availableActions.map(Number);
  if(nativeActions.includes(332))igniteReady=true;
  if(nativeActions.includes(333)&&!nativeActions.includes(332)&&!names.has('place'))stage='stoke';
 }
 const confirmed=arsonConfirmed(target);
 const tracked=target?.subID!=null?arsonPlacementLedger.get(String(target.subID)):null;
 if(tracked)for(const [k,n] of Object.entries(tracked))confirmed.placements[k]=Math.max(confirmed.placements[k]||0,n);
 for(const node of job.querySelectorAll('[aria-label],[title]'))if(visible(node))for(const text of [node.getAttribute('aria-label'),node.getAttribute('title')]){
  const m=norm(text).match(/^(.+?)\s*[×x]\s*(\d+)\s+placed$|^(\d+)\s+(.+?)\s+placed$/);
  if(m){const name=norm(m[1]||m[4]),k=materialAliases[name]||name,n=Number(m[2]||m[3]);if(arsonFuels[k]&&Number.isSafeInteger(n))confirmed.placements[k]=n;}
 }
 const limits=requirements.map(x=>x.match(/(?:less than|under|maximum(?: damage)?|at most)\s*(\d+(?:\.\d+)?)\s*%|(?:damage range|between)\s*\d+\s*%?\s*(?:-|–|and|to)\s*(\d+)\s*%/)).filter(Boolean).map(m=>Number(m[1]||m[2]));
 return {requirements,stage,igniteReady,areas:areas?Number(areas):null,...confirmed,damageCap:limits.length?Math.min(...limits):null};
}
const arsonRows='.crime-option, [class*="crimeOptionWrapper___"], .crime-option-sections, [class*="sections___"]';
const arsonSelector='[class*="itemSelector___"], [class*="itemSelector"], [data-arson-inventory]';
function arsonJobForSelector(selector,board){
 // Native selectors may be siblings or portalled outside the actual row.
 const within=selector.closest(arsonRows);
 if(within&&arsonJobInfo(within).stage)return within;
 if(within){const parent=within.closest('.crime-option, [class*="crimeOptionWrapper___"]');if(parent&&arsonJobInfo(parent).stage)return parent;}
 if(selector.id){const controls=[...board.querySelectorAll('[aria-controls]')].filter(x=>x.getAttribute('aria-controls').split(/\s+/).includes(selector.id)&&visible(x));const jobs=[...new Set(controls.map(x=>x.closest(arsonRows)).filter(Boolean))];if(jobs.length===1&&arsonJobInfo(jobs[0]).stage)return jobs[0];}
 const candidates=[...board.querySelectorAll(arsonRows)].filter(x=>visible(x)&&!x.contains(selector)&&arsonJobInfo(x).stage);
 const rows=candidates.filter(x=>!candidates.some(y=>y!==x&&x.contains(y)));
 const expanded=rows.filter(x=>[...x.querySelectorAll('[aria-expanded=true]')].some(visible));if(expanded.length===1)return expanded[0];
 // Never attach a shared popup to an arbitrary job if more than one is active.
 if(rows.length===1)return rows[0];
 const menu=selector.getBoundingClientRect();
 const near=rows.map(row=>{const r=row.getBoundingClientRect();return {row,d:Math.min(Math.abs(r.top-menu.bottom),Math.abs(r.bottom-menu.top)),overlap:Math.min(r.right,menu.right)-Math.max(r.left,menu.left)};}).filter(x=>x.overlap>20&&x.d<=24).sort((a,b)=>a.d-b.d);
 // A full-screen mobile picker may have no geometric relation to its job.
 if(arsonMobileOpener&&Date.now()-arsonMobileOpener.time<30000&&(!arsonMobileOpener.menu||arsonMobileOpener.menu===selector)){const matches=rows.filter(x=>x===arsonMobileOpener.node||arsonMobileOpener.identity&&arsonRowIdentity(x)===arsonMobileOpener.identity);if(matches.length===1){arsonMobileOpener.menu=selector;return matches[0];}}
 return near.length&&(!near[1]||near[1].d-near[0].d>8)?near[0].row:null;
}
const arsonColumns={igniters:['lighter','molotov cocktail','flamethrower'],liquids:['gasoline','diesel','kerosene'],solids:['potassium nitrate','magnesium shavings','thermite'],gases:['oxygen tank','methane tank','hydrogen tank'],dampeners:['blanket','sand','fire extinguisher']};
const headingNames=Object.keys(arsonColumns);
const headingQuery='h1,h2,h3,h4,h5,h6,div,span,header,p,strong,label,th,dt,b,small,section,button';
const headingKey=e=>{const t=norm(e.textContent).replace(/:$/,'');return t==='dampers'?'dampeners':t==='ignitors'?'igniters':t;};
function inventoryHeadings(container){const matches=[...container.querySelectorAll(headingQuery)].filter(e=>visible(e)&&headingNames.includes(headingKey(e)));return matches.filter(e=>!matches.some(x=>x!==e&&e.contains(x)));}
function inventoryMenus(){
 const menus=[...document.querySelectorAll(arsonSelector)].filter(visible).filter(x=>!x.querySelector(arsonSelector));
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
 const explicitLock=(button,wrap)=>[button,wrap,...wrap.querySelectorAll('[aria-label],[title],[data-icon]')].some(e=>[e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('data-icon')].some(x=>/^(?:item locked|locked|lock|unavailable item)$/i.test(norm(x))))||/🔒/.test(wrap.textContent);
 const add=(button,wrap,fallback)=>{
  const nativeButton=button;
  if(!visible(button)&&visible(wrap))button=wrap;
  if(seen.has(button)||!visible(button))return;seen.add(button);seen.add(nativeButton);
  const known=nativeMaterial(nativeButton,wrap),stock=visibleStock(button,wrap);
  let m=known||fallback;
  if(!m)return;
  const isLocked=explicitLock(button,wrap)||known?.locked===true;
  // A positive native inventory count is stronger evidence than a generic disabled/lock class.
  const count=known?.owned>0?known.owned:stock;
  if(isLocked&&!(count>0)){locked.push({button,wrap,kind:m.kind,key:m.key});return;}
  if(count!==null&&count!==undefined)m={...m,owned:count,locked:false};
  else if((m.kind==='igniter'||m.kind==='damper')&&!isLocked&&(usable(button)||known||(m.key==='lighter'||m.key==='blanket')))m={...m,owned:1,locked:false};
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
 for(const button of selector.querySelectorAll('button,[role=button]'))if(!seen.has(button))add(button,button.parentElement||button);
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
function arsonSelectedMaterial(node,items,prior){
 const named=nativeMaterial(node,node);
 const labels=[node,...node.querySelectorAll('[aria-label],[title],[data-item-name],img[alt]')].flatMap(e=>[e.getAttribute('aria-label'),e.getAttribute('title'),e.getAttribute('data-item-name'),e.getAttribute('alt')]);
 const explicit=labels.map(x=>norm(x).match(/^(?:selected|change) (?:fuel|material|item|igniter|dampener|damper):?\s+(.+)$/)?.[1]).filter(Boolean).map(x=>[...Object.keys(arsonFuels),...igniters,...dampeners,...Object.keys(materialAliases)].find(k=>x===k||x.startsWith(k+' '))).filter(Boolean).map(k=>materialAliases[k]||k);
 const key=named?.key||explicit[0];if(key)return items.find(m=>m.key===key)||null;
 const tokens=arsonVisualTokens(node);
 // Shared sprite backgrounds are not identities. Prefer tokens unique to a material.
 const unique=new Set(tokens.flatMap(t=>{const matching=items.filter(m=>m.tokens?.includes(t));return matching.length===1?[matching[0]]:[];}));
 if(unique.size===1)return [...unique][0];if(unique.size>1)return null;
 // Last resort: a visible stock badge unique in this job's last observed menu.
 const stock=visibleStock(node,node);if(!(stock>0)){if(stock===0&&prior?.keepAfterPlace&&prior.stock===1&&node.querySelector('img,svg,[style*=background]'))return items.find(m=>m.key===prior.key)||null;if(prior?.manual&&items.some(m=>m.key===prior.key&&['igniter','damper'].includes(m.kind))&&node.querySelector('img,svg,[style*=background]')&&!/^(?:\+|lock|locked)$/.test(norm(node.textContent)))return items.find(m=>m.key===prior.key);return null;}
 const byStock=items.filter(m=>m.owned===stock);
 if(prior?.key&&Number.isSafeInteger(prior.stock)&&prior.stock===stock+1&&prior.keepAfterPlace){const known=items.find(m=>m.key===prior.key);if(known)return known;}
 if(byStock.length===1)return byStock[0];
 // A known selected item with a one-unit stock change may survive native row replacement. This is identity evidence only, not placement evidence.
 if(!byStock.length&&prior&&prior.stock===stock+1){const matches=items.filter(m=>m.owned===stock+1);if(matches.length===1&&matches[0].key===prior.key)return matches[0];}
 return null;
}
function arsonSelectedSlot(job,items,menus,prior,slotRect){
 const actions=[...job.querySelectorAll('button,[role=button]')].filter(e=>visible(e)&&actionLabel(e).some(x=>arsonActionName(x))&&!menus.some(m=>m.contains(e)));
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
 const selected=arsonSelectedSlot(job,items,menus,cached?.selected,cached?.slotRect);if(!selected)return;
 // Remember relative geometry, not the replaced DOM node.
 const r=selected.node.getBoundingClientRect(),j=job.getBoundingClientRect();if(cached)cached.slotRect={x:r.left-j.left,y:r.top-j.top,w:r.width,h:r.height};
 const stock=visibleStock(selected.node,selected.node);
 if(cached)arsonUiConfirmation(cached,selected,stock,info);
 // Update visible inventory count, but never use a decrease to infer a successful placement.
 const current=items.map(m=>m.key===selected.material.key&&stock!==null?{...m,owned:stock}:m);
 if(cached){cached.items=current;cached.selected={key:selected.material.key,stock,manual:cached.selected?.key===selected.material.key&&cached.selected?.manual,keepAfterPlace:cached.selected?.key===selected.material.key&&cached.selected?.keepAfterPlace};}
 const advice=openAdvice||rankArson(current,{...info,previewSupport:true});const color=advice.marks.get(selected.material.key);
 if(cached){cached.lastInfo=info;cached.lastColor=color;cached.lastAdvice={count:advice.count,starter:advice.starter,ready:advice.ready,decision:advice.decision};}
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
 for(const selector of menus){
  const {materials,locked}=arsonInventory(selector);counters.inventorySlots+=materials.length+locked.length;if(!materials.length&&!locked.length)continue;
  const job=arsonJobForSelector(selector,board)|| (board!==document?arsonJobForSelector(selector,document):null);
  if(job)counters.arsonJobMatches++;
  const rawInfo=job?arsonJobInfo(job):null;const identity=job&&(arsonRowIdentity(job)||job);const targetId=job&&arsonTargetForJob(job,arsonTargets)?.subID;let previous=identity&&arsonSelectionCache.get(identity);if(previous?.targetId!=null&&targetId!=null&&String(previous.targetId)!==String(targetId))previous=null;const info=rawInfo?arsonCachedInfo(rawInfo,previous,targetId):null;
  if(info&&!info.stage&&previous?.lastInfo?.stage==='stoke'){info.stage='stoke';if(!info.requirements.length)info.requirements=previous.lastInfo.requirements;}
  // An open selector can still show native requested/recommended flags; do not claim a job match or red transition if ambiguous.
  const advisory={...(info?.stage?info:{stage:'place',requirements:[],jobMatched:false}),previewSupport:true};
  const advice=rankArson(materials,advisory);
  for(const m of materials){const color=advice.marks.get(m.key);if(color){next.set(m.button,color);const wrap=m.button.closest('[class*=itemCellWrap]')||m.wrap;if(wrap&&selector.contains(wrap)&&visible(wrap)&&wrap!==m.button&&wrap.getBoundingClientRect().width>=m.button.getBoundingClientRect().width-2&&wrap.getBoundingClientRect().height<=m.button.getBoundingClientRect().height+24)next.set(wrap,color);}}
  if(advice.postIgnition){for(const x of locked){next.set(x.button,'red');if(x.wrap&&visible(x.wrap))next.set(x.wrap,'red');}}
  if(!advice.postIgnition&&!advice.ready&&!advice.damp){const green=materials.find(m=>advice.marks.get(m.key)==='green'&&arsonFuels[m.key]);if(green)for(const x of locked)if(arsonFuels[x.key])next.set(x.button,x.kind===green.kind?'yellow':'red');}
  for(const x of locked)if(!advice.postIgnition&&(x.kind==='igniter'||x.kind==='damper')){next.set(x.button,'red');if(x.wrap&&visible(x.wrap))next.set(x.wrap,'red');}
  if(job&&info?.stage&&materials.length){const items=arsonMaterialSnapshot(materials),cached=previous||{};cached.items=items;cached.targetId=targetId??cached.targetId;arsonSelectionCache.set(identity,cached);processed.add(job);arsonMirrorSelection(job,items,info,menus,next,advice,cached);}
 }
 // Retain selected-slot colour after the picker closes. Recompute from current job
 // requirements and confirmed placement data, not from a cached colour or timer.
 for(const job of board.querySelectorAll(arsonRows)){
  if(processed.has(job)||!visible(job))continue;
  const identity=arsonRowIdentity(job)||job;const cached=arsonSelectionCache.get(identity);if(!cached)continue;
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
// Arson only: remember which visible inventory cell the player manually selects.
document.addEventListener('click',e=>{
 if(!e.isTrusted||!arsonHash()||!active())return;
 try{
 const action=e.target?.closest?.('button,[role=button]');
 const origin=e.target?.closest?.('[class*=itemCellWrap], [class*=itemCell_], [class*=itemSelect], [data-item-id]')||action;
 if(origin&&!inventoryMenus().some(m=>m.contains(origin))){const job=origin.closest(arsonRows);const label=actionLabel(origin).join(' ');const isMaterial=/itemCell|itemSelect/i.test(String(origin.className))||/\b(?:select|change|choose)\s+(?:an?\s+)?(?:material|fuel|item|igniter|dampener)\b/i.test(label);if(job&&isMaterial&&arsonJobInfo(job).stage){arsonMobileOpener={node:job,identity:arsonRowIdentity(job),time:Date.now()};}else if(job&&action&&!isMaterial)arsonMobileOpener=null;}
 if(action&&actionLabel(action).some(t=>arsonActionName(t)==='place')){
  arsonPendingPlace=null;
  const job=action.closest(arsonRows);const cached=job&&arsonSelectionCache.get(arsonRowIdentity(job)||job);
  if(cached?.selected){cached.selected.keepAfterPlace=true;
   if(arsonFuels[cached.selected.key]&&Number.isSafeInteger(cached.selected.stock)&&cached.selected.stock>0){
    const info=arsonCachedInfo(arsonJobInfo(job),cached,cached.targetId);
    arsonPendingPlace={cache:cached,key:cached.selected.key,stock:cached.selected.stock,count:info.placements[cached.selected.key]||0,time:Date.now(),before:arsonResultBadges()};
   }
  }
 }else if(action&&actionLabel(action).some(t=>arsonActionName(t)||/^(?:inquire|breach|plant|collect|finish)(?:\s+\d+)?$/.test(t)))arsonPendingPlace=null;
 for(const menu of inventoryMenus()){ 
  if(!menu.contains(e.target))continue;const job=arsonJobForSelector(menu,document);if(!job)continue;
  const {materials}=arsonInventory(menu);const selected=materials.find(m=>m.button.contains(e.target)||m.wrap?.contains(e.target));if(!selected||selected.locked||selected.owned<=0)continue;
  const identity=arsonRowIdentity(job)||job,items=arsonMaterialSnapshot(materials);
  arsonSelectionCache.set(identity,{...arsonSelectionCache.get(identity),items,selected:{key:selected.key,stock:selected.owned,manual:true},targetId:arsonTargetForJob(job,arsonTargets)?.subID??arsonSelectionCache.get(identity)?.targetId});
 }}catch{};
},true);
function cachedAdvice(t){if(validNum(t.expire)&&t.expire>0&&t.expire<=Date.now()/1000)return {label:'Target expired — refresh manually',index:-1,choices:[]};const k=JSON.stringify([t.scamMethod,t.pip,t.bar,t.multiplierUsed,t.turns,t.temptationAttempt,t.sensitivityAttempt,t.hesitationAttempt,t.concernAttempt,t.calibration,t.expire]);if(!solutionCache.has(k)){if(solutionCache.size>=300)solutionCache.delete(solutionCache.keys().next().value);solutionCache.set(k,solve(t,'cash'));}return solutionCache.get(k);}
function render() {
 syncRoute();
 counters.renders++;
 if (!active()) return;
 if (arsonHash()) { try {renderArson(document.querySelector('.arson-root, [class*="arsonRoot_"]') || document);} catch(error){arsonError=String(error?.message||error); } return; }
 clearArsonNotes();
 if (needsRefresh || !state.targets.length || (location.hash && !scammingHash())) { cleanup(); return; }
 const board = root() || (scammingHash()?document:null);
 if (!board) { cleanup(); return; }
 style();
 const next = new Map();
 counters.matchedRows=0;
 counters.scamUnmatched=counters.scamNoBoard=counters.scamNoAdvice=counters.scamNoButton=counters.scamOpeningRetries=0;
 for (const card of board.querySelectorAll('.crime-option, [class*=crimeOptionWrapper___]')) {
  if (!visible(card)) continue;
  const target = targetForCard(card, state.targets);
  if (!target) {counters.scamUnmatched++;continue;}
  if (!target.bar) {counters.scamNoBoard++;continue;}
  counters.matchedRows++;
  const keepWhileBusy = button => {const old=highlighted.get(button);return old===target || (old&&sameTarget(old,target)&&old.pip===target.pip&&old.turns===target.turns&&JSON.stringify(old.bar)===JSON.stringify(target.bar));};
  const advice=cachedAdvice(target);
  if(advice.openingRetry)counters.scamOpeningRetries++;
  const button = nativeAction(card, advice, button=>keepWhileBusy(button)||(Number.isInteger(advice.index)&&advice.index>=0&&advice.index<5&&!!target.bar));
  if (button) next.set(button, target);
  else if(advice.index<0&&!advice.concern?.some(x=>x.viable))counters.scamNoAdvice++;
  else counters.scamNoButton++;
 }
 highlighted = syncHighlights(highlighted, next);
}
let renderQueued = false;
function schedule() {
 if (renderQueued || !active()) return;
 renderQueued = true;
 // Both board insertion and fresh data can arrive independently before the next paint.
 achMicrotask(() => { renderQueued = false; try { render(); } catch(error) { counters.errors++; runtimeError=String(error?.name||'Error'); } });
}
function invalidateRequests() {
 epoch++;
 waiting.clear();
 releaseFocusWaiters();
}
function resetRoute() {
 arsonMobileOpener=null;
 invalidateRequests();
 needsRefresh = false;
 state.targets = [];
 arsonTargets = [];
 arsonPlacementLedger.clear();
 solutionCache.clear();
 cleanup();
}
function suspend() {
 arsonMobileOpener=null;
 if(arsonHash())arsonPendingPlace=null;
 if (waiting.size) {if(arsonHash())arsonTargets=[];else needsRefresh=true;}
 invalidateRequests();
 interaction = 0;
 // Leave static DOM marks untouched; do not inspect or render an unfocused page.
}
function resume() {
 windowFocused = true;
 interaction = Date.now();
 releaseFocusWaiters();
 schedule();
}
let lastRoute=arsonHash()?'arson':scammingHash()||!location.hash?'scamming':'other';
function syncRoute() {
 const route=arsonHash()?'arson':scammingHash()||!location.hash?'scamming':'other';
 if(!onCrimes()||route!==lastRoute)resetRoute();
 if(route!==lastRoute&&active())interaction=Date.now();
 lastRoute=route;
}
function changeRoute(){syncRoute();schedule();}
for (const type of ['pointerdown','touchstart','keydown','click','wheel']) {
 document.addEventListener(type, event => { if (event.isTrusted && visibleCrimes() && (document.hasFocus() || achTouchActive() || achPdaForeground()===true)) resume(); }, {capture:true,passive:true});
}
window.addEventListener('blur', () => { if(achPdaForeground()!==true){windowFocused = false; suspend();} });
window.addEventListener('tornpda:tabState',()=>{if(achPdaForeground()===null)return;if(achActive())resume();else{windowFocused=false;suspend();}});
window.addEventListener('focus', resume);
window.addEventListener('pagehide',()=>{windowFocused=false;suspend();});
window.addEventListener('pageshow',()=>{if(achActive())resume();});
document.addEventListener('freeze',()=>{windowFocused=false;suspend();});
window.addEventListener('resize', schedule);
window.addEventListener('hashchange', changeRoute);
window.addEventListener('popstate', changeRoute);
document.addEventListener('visibilitychange', () => {
 if (document.visibilityState !== 'visible') suspend();
 else if (achActive()) resume();
});

const observer = new MutationObserver(schedule);
observer.observe(document, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','disabled','aria-disabled','aria-hidden','aria-label','title','hidden','inert','open','data-ach-next','data-ach-arson']});
setInterval(() => {
 if (!highlighted.size) return;
 if (!active()) return;
 else if ([...highlighted.values()].some(t => validNum(t?.expire) && t.expire > 0 && t.expire <= Date.now()/1000)) schedule();
}, 1000);
// Retry visible native DOM markers on either crime; no network polling.
setInterval(()=>{if(active()&&(arsonHash()||scammingHash()||!location.hash)){if(focusWaiters.size)releaseFocusWaiters();schedule();}},750);
w.ACH_DIAGNOSTICS=()=>{const foreground=active();const result={version:'1.2.29',foreground,visible:document.visibilityState==='visible',crimesRoute:onCrimes(),focused:document.hasFocus(),touchActive:achTouchActive(),nativePdaForeground:achPdaForeground(),fetchHook:w.fetch===installedFetch,css:!!document.getElementById('ach-css'),counters:{...counters},runtimeError,arsonError:arsonError?'Arson render error':null};if(!foreground)return result;const menus=arsonHash()?inventoryMenus():[];return {...result,route:arsonHash()?'arson':scammingHash()||root()?'scamming':'other',scammingRows:root()?.querySelectorAll('.crime-option').length||0,responseButtons:root()?.querySelectorAll('.response-type-button').length||0,scammingMarks:highlighted.size,confirmedBoards:state.targets.filter(t=>goodBoard(t.bar)).length,needsRefresh,arsonHeadings:arsonHash()?inventoryHeadings(document).length:0,arsonMenus:menus.length,arsonMaterials:menus.map(m=>arsonInventory(m).materials.length),arsonMarks:arsonMarks.size,arsonTrackedPlacements:[...arsonPlacementLedger.values()].reduce((n,x)=>n+Object.values(x).reduce((a,b)=>a+b,0),0),arsonSelectedJobs:[...arsonSelectionCache.values()].filter(x=>x.selected).length,arsonThresholds:[...arsonSelectionCache.values()].filter(x=>x.selected&&x.lastAdvice).map(x=>x.lastAdvice),arsonColors:[...arsonMarks.values()].reduce((a,c)=>(a[c]=(a[c]||0)+1,a),{}),scamSolverEligible:state.targets.filter(t=>goodBoard(t.bar)&&Number.isInteger(t.pip)&&achOwn(tiers,methodKey(t.scamMethod))).length};};
// A trusted hotkey captures structural counts while the game, not DevTools, has focus.
document.addEventListener('keydown',e=>{if(e.isTrusted&&e.altKey&&e.shiftKey&&e.code==='KeyD'&&active()){try{const report=w.ACH_DIAGNOSTICS();console.info('[ACH diagnostic] '+JSON.stringify(report));}catch{console.info('[ACH diagnostic] Failed to inspect active layout');}}},true);
console.info('[ACH 1.2.29] Loaded. Alt+Shift+D in the game logs structural counts.');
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
// Guide-informed adaptive bands, not server probabilities. Skill thresholds are intentionally conservative.
// Native React elements may concatenate build/height and activity/timer without spaces.
function parsePickBuild(raw){
 const t=clean(raw);return builds.find(k=>new RegExp('(?:^|[^a-z])'+k+'(?=$|[^a-z])','i').test(t))||'';
}
function parsePickActivity(raw){
 const t=clean(raw).replace(/on\s*the\s*phone/g,'on phone').replace(/on\s*phone/g,'on phone').replace(/listening\s*to\s*music/g,'listening to music');
 return activities.find(k=>new RegExp('(?:^|[^a-z])'+k+'(?=$|[^a-z])','i').test(t))||'';
}
function parsePickName(raw){
 const t=clean(raw);return [...marks.keys()].find(k=>t===k||new RegExp('^'+k+'\\s*(?=\\d+\\s*[ms]\\b|[★☆✦✧]|$)').test(t))||'';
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
function pickEvidence(name,build,status,skill){
 const band=Number.isFinite(skill)&&skill>=1&&skill<=100?Math.min(4,Math.ceil(skill/20)-1):null;
 const raw=band===null?null:pickObservedBands[name]?.[band],base=band===null?null:pickSmoothedBands[name]?.[band];
 const entry=pickObservedConditions[name],index=['skinny','average','athletic','muscular','heavyset'].indexOf(build);
 const cell=index<0?null:entry?.actions[status]?.[index]??null;
 const adjusted=base?Math.max(0,Math.min(100,base[0]+(cell===null?0:Math.max(-10,Math.min(5,(cell-entry.mean)*0.35))))):null;
 return {band,observedSuccess:raw?.[0]??null,observedCrit:raw?.[1]??null,smoothedCrit:base?.[1]??null,conditionalSuccess:cell,adjusted};
}
function pickpocketAssessment(mark,physical,activity,skill){
 const name=clean(mark),rule=marks.get(name),guide=pickGuide[name];if(!rule||!guide)return {color:null,source:'unknown'};
 const status=parsePickActivity(activity),props=clean(physical),build=parsePickBuild(props),tier=pickpocketTier(name,props,status);
 const heightOnly=!build&&PP_MARKS.Cyclist.build.some(b=>props.includes(b.toLowerCase()));
 if((!build&&!heightOnly)||!status)return {color:null,source:'unknown'};
 const statusMatch=rule.status.some(id=>spriteActivities[id]===status),buildMatch=rule.build.some(b=>props.includes(b.toLowerCase()));
 const baseline=tier!==null?(tier===1?'green':tier<=3?'orange':'red'):(rule.level===1&&(statusMatch!==buildMatch)?'orange':'red');
 const level=skill===null||skill===undefined||skill===''?NaN:Number(skill);
 const knownSkill=Number.isFinite(level)&&level>=1&&level<=100;
 const action=guide.actions[status];let color='red';
 if(action&&(guide.builds.includes(build)||heightOnly&&name==='cyclist')){
  let [orangeAt,greenAt]=action;
  if(guide.caution?.includes(build)) {orangeAt=Math.min(100,orangeAt+(rule.level===1?0:10));greenAt=null;}
  if(guide.prefer&&!guide.prefer.includes(build)) {if(guide.otherCap)greenAt=null;else if(greenAt!==null)greenAt+=guide.otherDelay||0;}
  if(heightOnly)greenAt=null;
  // Unknown skill: safe green only; moderately unsafe supported cases can be
  // orange, but high tiers are never promoted by guessing the player's skill.
  if(!knownSkill){if(rule.level===1)color=greenAt===1?'green':'orange';else if(rule.level===2&&greenAt!==null)color='orange';}
  else if(greenAt!==null&&level>=greenAt)color='green';
  else if(level>=orangeAt)color='orange';
 }
 const evidence=pickEvidence(name,build,status,level);
 // Green is a guide-based recommendation, not a promise. The data can downgrade
 // a recommendation but never promotes a condition the guide considers unsafe.
 // Small-sample anomalies are possible, so avoid claiming exact joint probabilities.
 if(knownSkill&&evidence.adjusted!==null){
  if(evidence.adjusted<65||evidence.smoothedCrit>=8)color='red';
  else if(color==='green'&&(evidence.adjusted<90||evidence.smoothedCrit>=3))color='orange';
 }
 return {color,source:tier===null?'estimated':'reference',adjusted:color!==baseline,evidence};
}
function pickpocketRisk(mark,physical,activity,skill){return pickpocketAssessment(mark,physical,activity,skill).color;}
if(typeof module==='object'&&module.exports){module.exports.pickpocketRisk=pickpocketRisk;module.exports.pickpocketAssessment=pickpocketAssessment;module.exports.pickpocketTier=pickpocketTier;module.exports.parsePickSprite=parsePickSprite;module.exports.pickpocketRules=PP_MARKS;module.exports.pickpocketGuide=pickGuide;module.exports.pickpocketEvidence=pickEvidence;module.exports.pickpocketObservedBands=pickObservedBands;module.exports.pickpocketObservedConditions=pickObservedConditions;module.exports.parseNativePickSkill=parseNativePickSkill;module.exports.parsePickBuild=parsePickBuild;module.exports.parsePickActivity=parsePickActivity;module.exports.parsePickName=parsePickName;return;}
if(typeof window==='undefined'||window.__BFTD_ACH_PICK_1222__)return;
window.__BFTD_ACH_PICK_1222__=true;
const ATTR='data-ach-pick-risk';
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
   const m=String(raw??'').trim().match(/^(?:(?:crime\s+skill|pickpocketing\s+skill|skill(?:\s+level)?|level)\s*[:\s]?\s*)?(\d{1,3})(?:\.\d+)?$/i);
   if(m&&+m[1]>=1&&+m[1]<=100)return +m[1];
  }
 }
 // Older Torn header structure used by public Pickpocket J.A.R.V.I.S.; avoid reading the next-level marker.
 for(const slide of board.querySelectorAll('.slick-slide.slick-active,.slick-slide:not(.slick-cloned)')){
  if(!visible(slide))continue;
  const s=slide.children[0]?.children[0]?.children[0]?.children[2];const v=String(s?.textContent??'').trim();
  if(/^\d{1,3}(?:\.\d+)?$/.test(v)&&+v>=1&&+v<=100)return Math.floor(+v);
 }
 // Native header progress bars sometimes expose current level directly.
 for(const e of board.querySelectorAll('[role="progressbar"][aria-valuenow]')){
  if(!visible(e)||!/(skill|level)/i.test((e.getAttribute('aria-label')||'')+' '+String(e.className)))continue;
  const n=Number(e.getAttribute('aria-valuenow'));if(n>=1&&n<=100)return Math.floor(n);
 }
 return null;
}
function extract(row){
 const section=row.querySelector('[class*="titleAndProps"], [data-ach-fixture-title]');
 const list=section?.children?.length?[section.children[0],...row.querySelectorAll('span,div,p,strong,h3,h4')]:[...row.querySelectorAll('span,div,p,strong,h3,h4')];
 const matchName=e=>parsePickName([...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' '))||parsePickName(e.textContent);
 let name=list.find(e=>visible(e)&&matchName(e));if(!name)return null;
 const mark=matchName(name);
 const phys=row.querySelector('[class*=physicalProps___],[class*=physicalPropsButton],[data-build]');const prop=clean([phys?.getAttribute('data-build'),phys?.getAttribute('aria-label'),phys?.title,phys?.textContent,section?.children[1]?.textContent,row.textContent].filter(Boolean).join(' '));
 const build=parsePickBuild(prop);
 let act=row.querySelector('[class*="activity"], [data-activity]');
 const matchActivity=e=>parsePickActivity([e.getAttribute('data-activity'),e.getAttribute('aria-label'),e.getAttribute('title'),e.textContent,...[...e.querySelectorAll('[aria-label],[title],[data-activity]')].map(x=>[x.getAttribute('aria-label'),x.getAttribute('title'),x.getAttribute('data-activity')].filter(Boolean).join(' '))].filter(Boolean).join(' '));
 if(!act||!matchActivity(act))act=[...row.querySelectorAll('span,div,p,[title],[aria-label]')].reverse().find(e=>visible(e)&&matchActivity(e));
 // Crime Morale reads the actual native sprite offset, including icon-only PDA rows.
 const timer=row.querySelector('[class*="timerCircle___"]');
 const icon=timer?.querySelector('[class*="icon___"]');
 const sprite=icon?parsePickSprite(getComputedStyle(icon).backgroundPositionY):'';
 const activity=sprite||(act?matchActivity(act):'');
 // Use the native physical properties rather than a broad row containing outcome text.
 const physical=phys?clean([phys.textContent,phys.getAttribute('data-build'),phys.getAttribute('aria-label'),phys.title].filter(Boolean).join(' ')):clean(section?.children[1]?.textContent||prop);
 return {name,act:act||timer,timer,mark,build,physical,activity};
}
// A disabled action control describes whether the player can act now, not whether
// a target exists. Low nerve and native response animations can disable every button.
function targetUnavailable(row){
 return !!row.closest('[data-available="false"],[data-target-available="false"],[data-unavailable="true"],[data-target-status="expired" i],[data-target-status="unavailable" i],[data-target-status="gone" i]');
}
let marked=new Set(),queued=false,lastSkill=null,skillSource="unavailable",inputCounts={targets:0,missingBuild:0,missingActivity:0,green:0,orange:0,red:0,reference:0,estimated:0,adjusted:0};
// Expose only the skill and counts, not target identities or response contents.
window.ACH_PICKPOCKET_DIAGNOSTICS=()=>({version:'1.2.29',onPickpocketing:route(),skill:route()?lastSkill:null,skillSource:route()?skillSource:null,inputs:route()?{...inputCounts}:null,markedElements:route()?marked.size:0,colors:route()?[...marked].reduce((a,e)=>{const c=e.getAttribute(ATTR);if(c)a[c]=(a[c]||0)+1;return a;},{}):{}});
function clear(){for(const e of marked)e.removeAttribute(ATTR);marked.clear();}
function render(){
 if(!active())return;
 if(!route()){clear();lastSkill=null;skillSource="unavailable";return;}
 const board=document.querySelector('[class*="pickpocketingRoot"],.pickpocketing-root')||document;
 const native=readNativeSkill(board)??(board!==document?readNativeSkill(document):null);
 const progress=native===null?(readProgressPair(board)??(board!==document?readProgressPair(document):null)):null;
 const observedSkill=native??progress??readSkill(board)??(board!==document?readSkill(document):null);
 if(observedSkill!==null){lastSkill=observedSkill;skillSource=native!==null?'native statistic':progress!==null?'progress bar':'other native marker';}
 else if(lastSkill!==null)skillSource='last observed skill';
 inputCounts={targets:0,missingBuild:0,missingActivity:0,green:0,orange:0,red:0,reference:0,estimated:0,adjusted:0};
 const skill=lastSkill;
 const next=new Set();
 if(!document.getElementById('ach-pick-css')){const css=document.createElement('style');css.id='ach-pick-css';css.textContent=`[${ATTR}="green"]{color:#36d467!important}[${ATTR}="orange"]{color:#ffab38!important}[${ATTR}="red"]{color:#ff5151!important}[${ATTR}] span,[${ATTR}] div,[${ATTR}] svg,[${ATTR}] i,[${ATTR}] path{color:inherit!important}[${ATTR}] svg{color:inherit!important}[${ATTR}="green"] .CircularProgressbar-path{stroke:#36d467!important}[${ATTR}="orange"] .CircularProgressbar-path{stroke:#ffab38!important}[${ATTR}="red"] .CircularProgressbar-path{stroke:#ff5151!important}[${ATTR}="green"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(65%) sepia(45%) saturate(800%) hue-rotate(85deg)}[${ATTR}="orange"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(79%) sepia(75%) saturate(1000%) hue-rotate(335deg)}[${ATTR}="red"] [class*="icon___"]{filter:brightness(0) saturate(100%) invert(42%) sepia(90%) saturate(1800%) hue-rotate(335deg)}`; (document.head||document.documentElement).append(css);}
 const candidates=new Set(board.querySelectorAll('.crime-option,[class*="crimeOptionWrapper"],[class*="crimeOption___"],[data-pickpocket-target]'));
 // Fallback to the nearest row enclosing native title, activity and attempt control.
 for(const e of board.querySelectorAll('[class*="titleAndProps"]')){
  let r=e;for(let i=0;i<6&&r&&r!==board;i++,r=r.parentElement){if(r.querySelector('[class*="activity"],[data-activity]')&&[...r.querySelectorAll('button,[role="button"]')].some(b=>/^pickpocket\b/i.test(clean(b.textContent)))){candidates.add(r);break;}}
 }
 for(const row of candidates){
  if(!visible(row)||targetUnavailable(row))continue;
  const attempt=[...row.querySelectorAll('button,[role="button"], [class*="actionButton"]')].find(b=>/^pickpocket(?:\s*\d+)?$/i.test(clean(b.textContent))||/^pickpocket\b/i.test(clean(b.getAttribute('aria-label'))));
  // Keep risk colours while a visible target remains, even if its action is disabled
  // or temporarily absent during a redraw. Explicit target unavailability is handled above.
  const data=extract(row);if(!data||(!attempt&&(!data.build||!data.activity)))continue;
  const assessment=pickpocketAssessment(data.mark,data.physical,data.activity,skill);const color=assessment.color;
  inputCounts.targets++;if(!data.build)inputCounts.missingBuild++;if(!data.activity)inputCounts.missingActivity++;if(!color){inputCounts.unmatched=(inputCounts.unmatched||0)+1;continue;}inputCounts[color]++;inputCounts[assessment.source]++;if(assessment.adjusted)inputCounts.adjusted++;
  for(const e of [data.name,data.act,data.timer])if(e&&visible(e)){if(e.getAttribute(ATTR)!==color)e.setAttribute(ATTR,color);next.add(e);}
 }
 for(const e of marked)if(!next.has(e))e.removeAttribute(ATTR);marked=next;
}
function schedule(){if(queued||!active()||(!route()&&!marked.size))return;queued=true;achMicrotask(()=>{queued=false;try{render();}catch(e){console.warn('[ACH Pickpocket] render error',e?.name);}});}
new MutationObserver(schedule).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','disabled','aria-disabled','aria-hidden','hidden','title','aria-label','data-crime-skill','data-skill-level','data-activity','data-available','data-target-available','data-unavailable','data-target-status','aria-valuenow',ATTR]});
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
 'Read a target normally, then follow the green ring on its response icon. Select that response and press Torn’s RESPOND control yourself.',
 'The solver compares all 11 scam types, movement ranges, acceleration, current board hazards and estimated suspicion growth. It prioritises $$$ rewards, then $$ and $.',
 'A ring on the dollar icon means the solver recommends cashing out. If the board requires concern resolution or a hesitation wait, follow Torn’s own controls and reassess after the board updates.',
 'An opening board with no qualifying route gets a longer search under the same risk limit. No ring means the board or button is unavailable, a special event needs attention, or no route meets the model’s risk limit. A highlighted move can still fail.']},
 {id:'arson',title:'Arson helper',intro:'Inventory outlines and the selected material box indicate the current recommendation for that in-game job.',legend:[['green','Green','Best ranked available option.'],['yellow','Yellow','Acceptable alternative, not the best.'],['red','Red','Unsuitable option or no more of that material recommended.']],items:[
 'Open the material selector for a job. Review its native requirements and the colour of the selected item. Place materials manually; the selected box should retain its colour after the inventory closes or a confirmed placement updates the row.',
 'Fuel readiness uses confirmed placement evidence and known or estimated job thresholds. A red fuel outline can mean stop placing fuel. Igniter and dampener rankings describe relative suitability, not permission to act immediately.',
 'After ignition, the helper considers available forecasts and job objectives. Green indicates a recommended follow-up; red indicates a poor choice or no additional action recommended. Unmarked options mean the available evidence is insufficient.',
 'Check every native objective yourself, especially special requirements and insurance conditions. Damage alone does not prove success. Unknown live response fields, estimated thresholds and forecasts can make advice incomplete; successful claims and maximum payouts are not guaranteed.']},
 {id:'pickpocketing',title:'Pickpocketing helper',intro:'Target names and activity indicators show estimated in-game difficulty.',legend:[['green','Green','Lower estimated risk.'],['orange','Orange','Moderate estimated risk.'],['red','Red','Higher estimated risk.']],items:[
 'Uses the supplied Pickpocketing guide for all 22 supported target types, current skill, body build and native activity. The Crime Morale 1.4.15 (tobytorn, MIT) table is retained for reference matching and native icon detection, not as the final colour rule. Guide skill ranges and supplied 2023 observations inform the colour thresholds. Skill-band data is smoothed to limit noisy reversals; pooled activity/build rates are only relative modifiers. Exact thresholds are conservative ACH estimates, not measured joint success probabilities. Unknown skill permits only safe green or moderate orange recommendations. Police remain red; cyclists and mobsters are capped at orange.',
 'Colours recalculate when skill, build or activity changes or new targets appear. Higher skill may improve a suitable orange or red target; unsuitable combinations and dangerous targets remain cautious. Visible targets retain colours at zero nerve or when their action buttons are temporarily disabled.',
 'Explicitly unavailable, expired or removed targets are not recommended. An unmarked target is unavailable or lacks recognised information; a green target is not a guaranteed success.',
 'Choose targets and press PICKPOCKET yourself. No automatic actions or extra game requests are made.','If colours are missing, inspect ACH_PICKPOCKET_DIAGNOSTICS() for target, unmatched and missing-input counts. No skill reading is required for highlighting.']}
];
const rules=['ACH is advisory only. All game actions remain manual; no API key or additional game requests are needed.','Only the three helpers listed here currently have active inline highlighting.','If highlights are missing, ensure only one ACH version is enabled and reload Torn. Alt+Shift+D while the game has focus logs structural diagnostics for Scamming and Arson in the developer console.','On Torn PDA: install this same script with Injection time = Start. Reload the game. Native active-tab state is used when available; older PDA versions may require a tap inside the crime page. Hidden or background pages are not processed.','The help dropdown is informational only. It does not alter strategies, settings, nerve or native controls. On PDA, use Start injection; if native tab state is unavailable, tap the visible crime page.'];
const selectors={scamming:'.scamming-root,[class*="scammingRoot_"]',arson:'.arson-root,[class*="arsonRoot_"]',pickpocketing:'.pickpocketing-root,[class*="pickpocketingRoot"]'};
const route=achRoute;
const active=achActive;
const visible=e=>!!e?.isConnected&&e.getClientRects().length>0&&!e.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(e).visibility!=='hidden';
function anchorFor(id){const roots=[...document.querySelectorAll(selectors[id])];const root=roots.find(visible);if(root&&root.parentElement)return root;
 // On alternate native layouts, anchor before an exact crime title, never inside a target or inventory cell.
 const label=id.toLowerCase();return [...document.querySelectorAll('h1,h2,h3,[role="heading"],[class*="pageTitle"],[class*="content-title"]')].find(e=>visible(e)&&e.textContent.trim().toLowerCase()===label&&!e.closest('[class*="crimeOption"],.crime-option,#'+ID));}
function make(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function list(items){const ul=make('ul');for(const item of items)ul.append(make('li',item));return ul;}
function addCSS(){if(document.getElementById(CSS))return;const st=make('style');st.id=CSS;st.textContent=`
#${ID}{box-sizing:border-box;display:block;width:100%;max-width:100%;margin:6px 0 10px;border:1px solid var(--default-panel-divider-color,#777);border-radius:6px;background:var(--default-panel-bg-color,rgba(128,128,128,.09));color:inherit;font:inherit;line-height:1.45;overflow-wrap:anywhere}
#${ID} summary{padding:9px 12px;cursor:pointer;font-weight:700;color:inherit;list-style-position:inside;min-height:22px;outline-offset:-2px}
#${ID} summary:focus-visible{outline:2px solid #438cda} #${ID} .ach-help-body{padding:0 12px 12px} #${ID} .ach-help-current{font-size:.86em;opacity:.85;margin:0 0 10px} #${ID} section{border-top:1px solid rgba(128,128,128,.42);padding:10px 0 3px} #${ID} h4{font-size:1em;font-weight:700;margin:0 0 5px;color:inherit} #${ID} p{margin:5px 0 7px} #${ID} ul{list-style:disc outside;margin:6px 0 6px 20px;padding:0} #${ID} li{margin:4px 0} #${ID} .ach-help-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:5px;margin:7px 0} #${ID} .ach-help-key{display:flex;align-items:flex-start;gap:7px;font-size:.92em} #${ID} .ach-help-dot{width:12px;height:12px;flex:0 0 12px;margin-top:4px;border-radius:3px;background:var(--ach-help-swatch);border:1px solid rgba(128,128,128,.4)} #${ID} .ach-help-key strong{font-weight:700} #${ID} .ach-help-version{font-size:.78em;opacity:.8;margin:8px 0 0} @media(max-width:500px){#${ID} summary{padding:10px}#${ID} .ach-help-body{padding:0 10px 10px}}
`; (document.head||document.documentElement).append(st);}
function build(id){const panel=make('details');panel.id=ID;panel.dataset.achHelpRoute=id;panel.append(make('summary','ACH — Help & colour guide'));const body=make('div');body.className='ach-help-body';const current=make('p','Current crime: '+guides.find(g=>g.id===id).title.replace(' helper',''));current.className='ach-help-current';body.append(current);
 for(const guide of [...guides.filter(g=>g.id===id),...guides.filter(g=>g.id!==id)]){const section=make('section');section.dataset.achHelpTopic=guide.id;section.append(make('h4',guide.title),make('p',guide.intro));if(guide.legend){const legend=make('div');legend.className='ach-help-legend';for(const [key,name,description] of guide.legend){const row=make('div');row.className='ach-help-key';const dot=make('span');dot.className='ach-help-dot';dot.setAttribute('aria-hidden','true');dot.style.setProperty('--ach-help-swatch',({green:'#36d467',yellow:'#ffe22e',orange:'#ffab38',red:'#ff5151'})[key]);const text=make('span');text.append(make('strong',name+' — '),document.createTextNode(description));row.append(dot,text);legend.append(row);}section.append(legend);}section.append(list(guide.items));body.append(section);}
 const general=make('section');general.append(make('h4','General information & troubleshooting'),list(rules));body.append(general);const version=make('p','Advanced Crime Helper v1.2.29 • Estimates, not guaranteed outcomes.');version.className='ach-help-version';body.append(version);panel.append(body);return panel;}
let previous=null,panel=null,queued=false,wasOpen=false;
function render(){if(!active())return;const id=route();if(id!==previous){panel?.remove();panel=null;wasOpen=false;previous=id;}if(!id)return;const anchor=anchorFor(id);if(!anchor||!anchor.parentElement){if(panel?.isConnected){wasOpen=panel.open;panel.remove();}return;}addCSS();if(!panel){panel=build(id);panel.open=wasOpen;}if(panel.parentElement!==anchor.parentElement||panel.nextElementSibling!==anchor){anchor.before(panel);}if(id==='scamming'){let status=panel.querySelector('.ach-scam-status');if(!status){status=make('p');status.className='ach-scam-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_DIAGNOSTICS?.();const c=d?.counters||{};const msg='Foreground: '+(d?.foreground?'yes':'no')+' • Fetch hook: '+(d?.fetchHook?'yes':'no')+' • Requests: '+(c.requests??0)+' • Responses: '+(c.responses??0)+' • Scam responses: '+(c.scamResponses??0)+' • Skipped: '+(c.skipped??0)+' • Errors: '+(c.errors??0)+' • Rings: '+(d?.scammingMarks??0)+' • Boards matched: '+(c.matchedRows??0)+' • No board: '+(c.scamNoBoard??0)+' • No target match: '+(c.scamUnmatched??0)+' • No qualifying move: '+(c.scamNoAdvice??0)+' • Button unavailable: '+(c.scamNoButton??0)+' • Extended opening routes: '+(c.scamOpeningRetries??0);if(status.textContent!==msg)status.textContent=msg;}if(id==='arson'){let status=panel.querySelector('.ach-arson-status');if(!status){status=make('p');status.className='ach-arson-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_DIAGNOSTICS?.(),c=d?.counters||{};const msg='Foreground: '+(d?.foreground?'yes':'no')+' • Fetch hook: '+(d?.fetchHook?'yes':'no')+' • Arson responses: '+(c.arsonResponses??0)+' • Menus: '+(d?.arsonMenus??0)+' • Slots: '+(c.inventorySlots??0)+' • Jobs matched: '+(c.arsonJobMatches??0)+' • Marks: '+(d?.arsonMarks??0)+' • Errors: '+(c.errors??0)+(d?.arsonError?' • Render error':'');if(status.textContent!==msg)status.textContent=msg;}if(id==='pickpocketing'){let status=panel.querySelector('.ach-pick-skill-status');if(!status){status=make('p');status.className='ach-pick-skill-status';panel.querySelector('.ach-help-current').after(status);}const d=window.ACH_PICKPOCKET_DIAGNOSTICS?.();const skill=d?.skill;const message=(skill==null?'Detected Pickpocketing skill: unavailable (conservative guide fallback colours).':'Detected Pickpocketing skill: '+skill+' ('+d.skillSource+')')+(d?.inputs?' • Targets: '+d.inputs.targets+' • Green: '+d.inputs.green+' • Missing build: '+d.inputs.missingBuild+' • Missing activity: '+d.inputs.missingActivity+' • Reference: '+(d.inputs.reference||0)+' • Estimated: '+(d.inputs.estimated||0)+' • Changed from reference: '+(d.inputs.adjusted||0)+' • Unknown: '+(d.inputs.unmatched||0):'');if(status.textContent!==message)status.textContent=message;}}
function schedule(){if(queued||!active())return;if(!route()&&!panel)return;queued=true;achMicrotask(()=>{queued=false;try{render();}catch(e){console.warn('[ACH Help] render error',e?.name);}});}
new MutationObserver(schedule).observe(document,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','aria-label','title','data-crime-skill','data-skill-level','aria-valuenow']});
for(const event of ['hashchange','popstate','focus','resize','pageshow','tornpda:tabState'])window.addEventListener(event,schedule);
for(const event of ['touchstart','pointerdown','click'])document.addEventListener(event,e=>{if(e.isTrusted)schedule();},{capture:true,passive:true});document.addEventListener('visibilitychange',schedule);schedule();
})();

})(); // achBootstrap
