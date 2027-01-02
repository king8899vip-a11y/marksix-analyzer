async function fetchLiveResult(request,signal){
 const url=window.APP_CONFIG?.LIVE_RESULTS_URL || 'https://api.yjyq.com/latest';
 if(!url)return fetch('https://info.cld.hkjc.com/graphql/base/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal});
 const r=await fetch(url,{cache:'no-store',signal});
 if(!r.ok)throw Error('结果服务暂不可用');
 const data=await r.json();
 // Read the publication as a unit; an older schedule is never paired with newer live numbers.
 if(!data.nextDraw){try{const p=await fetch('./data/history.json?t='+Date.now(),{cache:'no-store',signal});if(p.ok){const h=await p.json();if(h.draws?.[0]?.issue===data.latest?.issue)data.nextDraw=h.nextDraw;}}catch{}}

 if(!Array.isArray(data.draws))throw Error('结果服务格式异常');
 return {ok:true,json:async()=>({data:{nextDraw:data.nextDraw,lotteryDraws:data.draws.map(d=>({year:Number('20'+d.issue.split('/')[0]),no:Number(d.issue.split('/')[1]),drawDate:d.date,status:'Result',drawResult:{drawnNo:d.main,xDrawnNo:d.special}}))}})};
}
function numberWithZodiac(n,s=false){const cell=document.createElement('div');cell.className='draw-number';cell.appendChild(ball(n,s));const label=document.createElement('small');label.className='draw-zodiac';label.textContent=zodiacOf(n);cell.appendChild(label);return cell}
let snapshot=null,historyCache=null;
const Z={马:[1,13,25,37,49],蛇:[2,14,26,38],龙:[3,15,27,39],兔:[4,16,28,40],虎:[5,17,29,41],牛:[6,18,30,42],鼠:[7,19,31,43],猪:[8,20,32,44],狗:[9,21,33,45],鸡:[10,22,34,46],猴:[11,23,35,47],羊:[12,24,36,48]};
function colorFor(n){const r=[1,2,7,8,12,13,18,19,23,24,29,30,34,35,40,45,46],b=[3,4,9,10,14,15,20,25,26,31,36,37,41,42,47,48];return r.includes(n)?'red':b.includes(n)?'blue':'green'}
function ball(n,s=false){const d=document.createElement('div');d.className=`ball ${colorFor(n)}`;d.textContent=String(n).padStart(2,'0');if(s)d.title='特别号';return d}
function setText(s,v){const e=document.querySelector(s);if(e)e.textContent=v}
function payout(name){return name==='马'?0.8:1.08}
function roi(h,n,name){const o=payout(name);return((h*o-(n-h))/n)*100}
function hit(draw,nums){return nums.some(x=>[...draw.main,draw.special].includes(x))}
function zodiacStats(draws){
 const n=draws.length;
 return Object.entries(Z).map(([name,nums])=>{
  const hits=draws.filter(d=>hit(d,nums)).length;
  const window20=draws.slice(-20),recent20=window20.filter(d=>hit(d,nums)).length;
  const window10=draws.slice(-10),recent=window10.filter(d=>hit(d,nums)).length;
  const recent20Rate=window20.length?recent20/window20.length*100:0;
  const recent20R=window20.length?roi(recent20,window20.length,name):0;
  const hitRate=n?hits/n*100:0,R=n?roi(hits,n,name):0;
  const score=hitRate*.4+Math.max(0,Math.min(100,50+R*2))*.25+recent*10*.1+Math.max(0,100-Math.abs(recent*10-hitRate)*2)*.05;
  return{name,nums,hits,hitRate,R,recent,recent20,recent20Total:window20.length,recent10Total:window10.length,recent20Rate,recent20R,score}
 }).sort((a,b)=>b.score-a.score)
}
function specialStats(draws){
 const zodiacRanks=zodiacStats(draws);
 const n=draws.length;
 const raw=Array.from({length:49},(_,i)=>{
  const num=i+1,idx=[];draws.forEach((d,j)=>{if(d.special===num)idx.push(j)});
  const count=idx.length,gap=count?n-1-idx.at(-1):null,recent5=draws.slice(-5).filter(d=>d.special===num).length,recent10=draws.slice(-10).filter(d=>d.special===num).length,recent20=draws.slice(-20).filter(d=>d.special===num).length;
  const intervals=idx.slice(1).map((v,k)=>v-idx[k]),avgGap=intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:49;
  const cycleFit=Math.max(0,1-Math.abs(gap-avgGap)/Math.max(avgGap,1));
  const main20=draws.slice(-20).filter(d=>d.main.includes(num)).length;
  const zodiacName=Object.keys(Z).find(z=>Z[z].includes(num)),zRank=zodiacRanks.findIndex(z=>z.name===zodiacName);
  const parts={
   recent:Math.min(30,recent5*12+recent10*6+recent20*2),
   gap:count?Math.min(10,(gap||0)*.3):0,
   cycle:cycleFit*18,
   frequency:Math.min(12,count*3),
   main:Math.min(10,main20*1.5),
   zodiac:Math.max(0,7-zRank*.55)
  };
  const score=Object.values(parts).reduce((a,b)=>a+b,0);
  return{n:num,count,gap,recent5,recent10,recent20,avgGap,cycleFit,main20,zodiacName,parts,score}
 });
 return raw.sort((a,b)=>b.score-a.score||((b.gap||0)-(a.gap||0))||a.n-b.n)
}
function specialWalkForwardBacktest(draws,minTrain=20){
 const rows=[],ks=[1,3,6,10];
 for(let i=minTrain;i<draws.length;i++){
  const rank=specialStats(draws.slice(0,i)),actual=draws[i].special,pos=rank.findIndex(x=>x.n===actual)+1;
  rows.push({issue:draws[i].issue,actual,rank:pos})
 }
 const coverage={};ks.forEach(k=>{const hits=rows.filter(x=>x.rank>0&&x.rank<=k).length;coverage[k]={hits,total:rows.length,rate:rows.length?hits/rows.length*100:0,random:k/49*100,lift:rows.length?(hits/rows.length)/(k/49):0}});
 return{total:rows.length,coverage,rows}
}
function recalc(history){
 const draws=history.draws.filter(d=>d.date>='2026-05-05').sort((a,b)=>a.issue.localeCompare(b.issue)),n=draws.length;
 if(!n)return snapshot;
 const counts=Object.fromEntries(Array.from({length:49},(_,i)=>[i+1,0]));draws.forEach(d=>d.main.forEach(x=>counts[x]++));
 const zs=zodiacStats(draws),ss=specialStats(draws);
 const nr=Object.entries(counts).map(([k,v])=>({n:+k,v,label:Object.keys(Z).find(z=>Z[z].includes(+k))})).sort((a,b)=>b.v-a.v).slice(0,10),latest=draws.at(-1);
 return{...snapshot,nextDraw:history.nextDraw,checkedAt:history.checkedAt||new Date().toISOString(),latest,sampleCount:n,hotNumber:nr[0].n,hotZodiac:zs[0].name,numberRanking:nr.map((x,i)=>({n:x.n,label:x.label,score:`${x.v}次 / ${n}期`,note:i?'第五代累计':'当前正选频率最高'})),zodiacRanking:zs.map(x=>({name:x.name,nums:x.nums.map(v=>String(v).padStart(2,'0')).join(' · '),note:`近20期命中 ${x.recent20}/${x.recent20Total} (${x.recent20Rate.toFixed(1)}%) · 近10期 ${x.recent}/${x.recent10Total} · 近20期ROI ${x.recent20R>=0?'+':''}${x.recent20R.toFixed(1)}%`,trend:`评分 ${x.score.toFixed(1)}`})),specialPool:ss.slice(0,6).map(x=>x.n),specialRanking:ss.slice(0,12),specialBacktest:specialWalkForwardBacktest(draws)}
}
function walkForwardBacktest(history,minTrain=15){
 const draws=history.draws.filter(d=>d.date>='2026-05-05').sort((a,b)=>a.issue.localeCompare(b.issue));
 const rows=[];
 for(let i=minTrain;i<draws.length;i++){
  const train=draws.slice(0,i),target=draws[i],rank=zodiacStats(train),pick=rank[0];
  const won=hit(target,pick.nums),profit=won?payout(pick.name):-1;
  rows.push({issue:target.issue,date:target.date,pick:pick.name,won,profit,score:pick.score});
 }
 const total=rows.length,wins=rows.filter(x=>x.won).length,profit=rows.reduce((a,b)=>a+b.profit,0),roiPct=total?profit/total*100:0;
 let cur=0,maxLose=0;rows.forEach(r=>{if(r.won)cur=0;else{cur++;maxLose=Math.max(maxLose,cur)}});
 const last20=rows.slice(-20),lastWins=last20.filter(x=>x.won).length,lastProfit=last20.reduce((a,b)=>a+b.profit,0),lastRoi=last20.length?lastProfit/last20.length*100:0;
 const byPick={};rows.forEach(r=>byPick[r.pick]=(byPick[r.pick]||0)+1);
 return{rows,total,wins,hitRate:total?wins/total*100:0,roiPct,maxLose,last20:last20.length,lastWins,lastHitRate:last20.length?lastWins/last20.length*100:0,lastRoi,byPick}
}
async function loadHistory(){const r=await fetch('./data/history.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('history');return r.json()}
function renderLatest(){setText('#nextDrawSchedule',MarkSixSchedule.text(snapshot.nextDraw,snapshot.latest));setText('#sampleCount',snapshot.sampleCount);setText('#hotNumber',String(snapshot.hotNumber).padStart(2,'0'));setText('#hotZodiac',snapshot.hotZodiac);setText('#latestMeta',`${snapshot.latest.date} · ${snapshot.latest.issue}`);const w=document.querySelector('#latestBalls');w.innerHTML='';const withZodiac=(n,s=false)=>{const cell=document.createElement('div');cell.className='draw-number';cell.appendChild(ball(n,s));const label=document.createElement('small');label.className='draw-zodiac';label.textContent=zodiacOf(n);cell.appendChild(label);return cell};snapshot.latest.main.forEach(n=>w.appendChild(withZodiac(n)));const sp=document.querySelector('#specialBall');sp.innerHTML='';sp.appendChild(withZodiac(snapshot.latest.special,true));
 const liveDraw={issue:snapshot.latest.issue,date:snapshot.latest.date,special:snapshot.latest.special};
 window.MarkSixLatestDraw=liveDraw;window.MarkSixNextDraw=snapshot.nextDraw;
 document.dispatchEvent(new CustomEvent('marksix:latest-draw',{detail:liveDraw}));
}
function renderRankings(){const nr=document.querySelector('#numberRanking');nr.innerHTML='';snapshot.numberRanking.forEach((x,i)=>nr.insertAdjacentHTML('beforeend',`<div class="rank-row"><div class="rank-no">${i+1}</div><div class="rank-main"><b>${String(x.n).padStart(2,'0')} · ${x.label}</b><small>${x.note}</small></div><div class="rank-value">${x.score}</div></div>`));const zr=document.querySelector('#zodiacRanking');zr.innerHTML='';snapshot.zodiacRanking.forEach((x,i)=>zr.insertAdjacentHTML('beforeend',`<div class="rank-row"><div class="rank-no">${i+1}</div><div class="rank-main"><b>${x.name} · ${x.nums}</b><small>${x.note}</small></div><div class="rank-value">${x.trend}</div></div>`));const sp=document.querySelector('#specialPool');sp.innerHTML='';snapshot.specialPool.forEach(n=>sp.insertAdjacentHTML('beforeend',`<span class="chip">${String(n).padStart(2,'0')}</span>`));let sr=document.querySelector('#specialRanking');if(sr){sr.innerHTML='';(snapshot.specialRanking||[]).forEach((x,i)=>sr.insertAdjacentHTML('beforeend',`<div class="rank-row"><div class="rank-no">${i+1}</div><div class="rank-main"><b>${String(x.n).padStart(2,'0')}</b><small>近5/10/20期 ${x.recent5}/${x.recent10}/${x.recent20} · 遗漏 ${x.gap==null?'未开过':x.gap+'期'} · 平均间隔 ${x.avgGap.toFixed(1)} · ${x.zodiacName||''}</small></div><div class="rank-value" title="近期 ${x.parts?.recent?.toFixed(1)||'-'} / 遗漏 ${x.parts?.gap?.toFixed(1)||'-'} / 周期 ${x.parts?.cycle?.toFixed(1)||'-'} / 历史频率 ${x.parts?.frequency?.toFixed(1)||'-'} / 正选活跃 ${x.parts?.main?.toFixed(1)||'-'} / 生肖辅助 ${x.parts?.zodiac?.toFixed(1)||'-'}">预测分 ${x.score.toFixed(1)}</div></div>`))}}
function renderSpecialValidation(){
 const bt=snapshot.specialBacktest;if(!bt)return;
 let card=document.querySelector('#specialValidation');
 if(!card){card=document.createElement('div');card.id='specialValidation';card.className='card explanation';document.querySelector('#specialRanking')?.after(card)}
 if(!card)return;
 const row=k=>{const x=bt.coverage?.[k];return x?`Top ${k}：${x.hits}/${x.total}（${x.rate.toFixed(1)}%）｜随机基准 ${x.random.toFixed(1)}%｜Lift ${x.lift.toFixed(2)}×`:''};
 card.innerHTML=`<h3>特别号滚动样本外验证</h3><p class="fineprint">每期只使用此前数据排序01–49；未开过的号码不再因“超长遗漏”获得奖励。</p><p>${[1,3,6,10].map(row).join('<br>')}</p>`;
}
function renderBacktest(h){
 const bt=walkForwardBacktest(h);
 let card=document.querySelector('#backtestCard');
 if(!card){card=document.createElement('div');card.id='backtestCard';card.className='card explanation'}
 const machine=document.querySelector('#machine');if(machine&&machine.querySelector('.page-title')?.nextElementSibling!==card)machine.querySelector('.page-title').after(card);
 const edge=bt.roiPct>0&&bt.lastRoi>0;
 card.innerHTML=`<h3>滚动样本外回测</h3>
 <p class="fineprint">每一期只使用当时之前的数据选“第一名生肖”，再检查下一期是否命中，避免偷看未来。</p>
 <div class="metric-grid">
  <div class="metric card"><span>累计命中</span><strong>${bt.wins}/${bt.total}</strong></div>
  <div class="metric card"><span>累计命中率</span><strong>${bt.hitRate.toFixed(1)}%</strong></div>
  <div class="metric card"><span>累计ROI</span><strong>${bt.roiPct>=0?'+':''}${bt.roiPct.toFixed(1)}%</strong></div>
  <div class="metric card"><span>最大连输</span><strong>${bt.maxLose}期</strong></div>
 </div>
 <p><b>最近${bt.last20}期：</b>${bt.lastWins}/${bt.last20} 命中（${bt.lastHitRate.toFixed(1)}%），ROI ${bt.lastRoi>=0?'+':''}${bt.lastRoi.toFixed(1)}%。</p>
 <p class="notice">${edge?'回测目前为正，但仍不足以证明下一期有可重复优势。':'目前没有稳定样本外优势，不应把历史第一名当成高概率预测。'}</p>`;
}
function renderHistory(h){let p=document.querySelector('#historyPanel');if(!p){p=document.createElement('details');p.id='historyPanel';p.className='card explanation';document.querySelector('#machine').append(p)}p.innerHTML='<summary>历史开奖记录</summary>';const years=[...new Set(h.draws.map(d=>d.date.slice(0,4)))];const label=document.createElement('label');label.textContent='选择年份： ';const sel=document.createElement('select');years.forEach(y=>{const o=document.createElement('option');o.value=y;o.textContent=y+'年';sel.append(o)});label.append(sel);p.append(label);const rows=document.createElement('div');p.append(rows);function draw(){rows.innerHTML='';const ds=h.draws.filter(d=>d.date.startsWith(sel.value));const c=document.createElement('p');c.className='fineprint';c.textContent=`共 ${ds.length} 期 · 由新到旧`;rows.append(c);ds.forEach(d=>{const r=document.createElement('p');r.textContent=`${d.date} · ${d.issue}：${d.main.map(n=>String(n).padStart(2,'0')).join(' ')} ｜ 特别号 ${String(d.special).padStart(2,'0')}`;rows.append(r)})}sel.addEventListener('change',draw);draw()}
let pickMode='random';
let pickRollingTimer=null;
function sampleUnique(pool,count,weights=null){const items=[...pool],out=[];for(let k=0;k<count;k++){let idx;if(weights){const w=items.map(n=>weights[n]||1),sum=w.reduce((a,b)=>a+b,0);let r=Math.random()*sum;idx=0;for(;idx<w.length;idx++){r-=w[idx];if(r<=0)break}if(idx>=items.length)idx=items.length-1}else idx=Math.floor(Math.random()*items.length);out.push(items[idx]);items.splice(idx,1)}return out.sort((a,b)=>a-b)}
function generatePick(){
 const pool=Array.from({length:49},(_,i)=>i+1),weights={};
 (snapshot?.numberRanking||[]).forEach((x,i)=>weights[x.n]=Math.max(1.2,3.6-i*.3));
 const main=sampleUnique(pool,6,pickMode==='weighted'?weights:null),remain=pool.filter(n=>!main.includes(n));
 const special=sampleUnique(remain,1,pickMode==='weighted'?weights:null)[0];
 const w=document.querySelector('#pickResult');
 if(!w)return;
 w.replaceChildren();
 main.forEach(n=>w.appendChild(numberWithZodiac(n)));
 const plus=document.createElement('span');plus.textContent='+';w.appendChild(plus);
 w.appendChild(numberWithZodiac(special,true));
}
function updatePickControls(rolling,message){
 const start=document.querySelector('#pickStartBtn'),stop=document.querySelector('#pickStopBtn');
 if(start)start.disabled=rolling;
 if(stop)stop.disabled=!rolling;
 const result=document.querySelector('#pickResult'),status=document.querySelector('#pickStatus');
 if(result){result.classList.toggle('is-rolling',rolling);result.setAttribute('aria-busy',String(rolling))}
 if(status)status.textContent=message;
}
function stopPickRoll(finalize=true){
 if(pickRollingTimer!==null){clearInterval(pickRollingTimer);pickRollingTimer=null}
 if(finalize)generatePick();
 updatePickControls(false,finalize?'已停止：显示最终的6个正选号码和1个特别号。':'已停止滚动。');
}
function startPickRoll(){
 if(pickRollingTimer!==null)return;
 generatePick();
 updatePickControls(true,'号码正在滚动，点击「结束」停止。');
 pickRollingTimer=setInterval(()=>{
  if(document.hidden||!document.getElementById('home')?.classList.contains('active')){stopPickRoll(false);return}
  generatePick();
 },110);
}
function showPage(id){if(!document.getElementById(id)?.classList.contains("page"))return;if(id!=='home'&&pickRollingTimer!==null)stopPickRoll(false);document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===id));document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.target===id));window.scrollTo({top:0,behavior:'smooth'})}
function bindUI(){
 document.addEventListener('click',e=>{const nav=e.target.closest('[data-target]');if(nav)showPage(nav.dataset.target);if(e.target.closest('.back'))showPage('home')});
 document.querySelectorAll('.seg').forEach(b=>b.addEventListener('click',()=>{
  if(pickRollingTimer!==null)stopPickRoll(false);
  document.querySelectorAll('.seg').forEach(x=>x.classList.remove('active'));b.classList.add('active');
  pickMode=b.dataset.mode;generatePick();
  updatePickControls(false,'已切换模式，点击「开始」滚动号码。');
 }));
 document.querySelector('#pickStartBtn')?.addEventListener('click',startPickRoll);
 document.querySelector('#pickStopBtn')?.addEventListener('click',()=>stopPickRoll(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&pickRollingTimer!==null)stopPickRoll(false)});
}
function renderModelSummary(h){const bt=walkForwardBacktest(h),top=snapshot.zodiacRanking?.[0];let e=document.querySelector('#modelSummary');if(!e){e=document.createElement('div');e.id='modelSummary';e.className='card explanation';document.querySelector('#machine').append(e)}const valid=bt.total>=20&&bt.roiPct>0&&bt.lastRoi>0;e.innerHTML=`<h3>模型 v2.0 · 固定规则</h3><p><b>当前单肖第一：</b>${top?.name||'—'}　<b>模型状态：</b>${valid?'样本外暂为正':'暂无稳定样本外优势'}</p><p class="fineprint">最近${bt.last20}期：${bt.lastWins}/${bt.last20}命中 · ROI ${bt.lastRoi>=0?'+':''}${bt.lastRoi.toFixed(1)}% ｜ 累计ROI ${bt.roiPct>=0?'+':''}${bt.roiPct.toFixed(1)}%</p><p class="fineprint">26/099：临时备用机事件，仅标记观察，不参与人工加权。</p>`}
function renderStatus(){let s=document.querySelector('#updateStatus');if(!s){s=document.createElement('p');s.id='updateStatus';s.className='notice';document.querySelector('.latest-card').after(s)}s.textContent=`开奖来源：香港赛马会 · 第五代样本 ${snapshot.sampleCount} 期 · 已自动重算号码/生肖/ROI/滚动回测。`}
// The official stream can publish a draw before GitHub Pages publishes the
// matching *next* pre-draw forecast. Only switch to a new draw after the
// complete, immutable draw+prediction bundle and page HTML are available.
const displayedResultIssue=()=>document.querySelector('#specialNextForecastCard')?.getAttribute?.('data-result-issue')||null;
const displayedNextForecast=()=>document.querySelector('#specialNextForecastCard .special-next-header h2')?.textContent?.match(/\d{2}\/\d{3}/)?.[0]||null;
async function synchronizedDrawAndPrediction(expectedIssue){
 const nonce=Date.now();
 const [historyResponse,forecastResponse]=await Promise.all([
  fetch('./data/history.json?sync='+nonce,{cache:'no-store'}),
  fetch('./data/predictions/summary.json?sync='+nonce,{cache:'no-store'})
 ]);
 if(!historyResponse.ok||!forecastResponse.ok)return null;
 const [drawHistory,forecast]=await Promise.all([historyResponse.json(),forecastResponse.json()]);
 const last=drawHistory?.draws?.[0];
 const next=forecast?.current;
 if(!last||last.issue<expectedIssue||forecast.latestResultIssue!==last.issue)return null;
 if(next&&(next.sourceThroughIssue!==last.issue||!/^\d{2}\/\d{3}$/.test(next.targetIssue||'')
  ||next.targetIssue<=last.issue||!Array.isArray(next.top10)||next.top10.length!==10
  ||new Set(next.top10.map(x=>x.number)).size!==10
  ||!next.top10.every(x=>Number.isInteger(x.number)&&x.number>=1&&x.number<=49)
  ||(drawHistory.nextDraw?.issue&&next.targetIssue!==drawHistory.nextDraw.issue)))return null;
 // CDN propagation can lag a pushed JSON file. Verify the HTML too before
 // refreshing to prevent landing on a half-updated page.
 const pageResponse=await fetch('./?syncProbe='+encodeURIComponent(next?.targetIssue||last.issue)+'&t='+nonce,{cache:'no-store'});
 if(!pageResponse.ok)return null;
 const html=await pageResponse.text();
 if(!html.includes('id="specialNextForecastCard"')
   ||(next&&!html.includes('第 '+next.targetIssue+' 期'))
   ||(!next&&(!html.includes('data-result-issue="'+last.issue+'"')||!html.includes('下一期開獎前預測檔案尚未完成鎖定')))
   ||!html.includes('forecast-review-top-summary'))return null;
 return {last,next,drawHistory,forecast};
}
function activateSynchronizedPage(bundle){
 const displayed=displayedNextForecast();
 const visibleResult=displayedResultIssue();
 if(bundle.next&&displayed===bundle.next.targetIssue&&(!visibleResult||visibleResult===bundle.last.issue))return false;
 if(!bundle.next&&visibleResult===bundle.last.issue&&displayed===(bundle.forecast.nextTargetIssue||null))return false;
 const url=new URL(window.location.href);
 url.searchParams.set('draw-sync',bundle.last.issue.replace('/','-'));
 const panel=document.querySelector('.page.active')?.id;
 if(panel&&panel!=='home')url.hash=panel;
 window.location.replace(url.href);
 return true;
}
async function refreshResults(){try{
 const loaded=await loadHistory();
 const currentStaticTarget=displayedNextForecast();
 if((currentStaticTarget&&loaded?.draws?.[0]?.issue>=currentStaticTarget)||(displayedResultIssue()&&loaded?.draws?.[0]?.issue>displayedResultIssue())||(!currentStaticTarget&&displayedResultIssue())){
  const bundle=await synchronizedDrawAndPrediction(loaded.draws[0].issue);
  // Do not show a newer result with the old prediction card.
  if(!bundle)return;
  if(activateSynchronizedPage(bundle))return;
 }if(historyCache?.draws){const merged=new Map(loaded.draws.map(d=>[d.issue,d]));historyCache.draws.forEach(d=>{if(!merged.has(d.issue))merged.set(d.issue,d)});loaded.draws=[...merged.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue));}historyCache=loaded;
 snapshot=recalc(historyCache);
 if(!snapshot)throw Error('无可用历史数据');
 renderLatest();renderRankings();renderSpecialValidation();renderBacktest(historyCache);renderModelSummary(historyCache);renderTrafficHub(historyCache);if(pickRollingTimer===null)generatePick();renderStatus();document.querySelector("#loadError")?.remove()
}catch(e){
 console.error(e);
 let box=document.querySelector('#loadError');
 if(!box){box=document.createElement('div');box.id='loadError';box.className='notice';document.querySelector('.hero').after(box)}
 box.textContent='数据加载失败：'+(e&&e.message?e.message:'未知错误')+'。请刷新页面重试。'
}}
async function boot(){bindUI();const requested=window.location.hash.slice(1);if(['home','numbers','zodiac','special','machine'].includes(requested))showPage(requested);await refreshResults();startOfficialSync();setInterval(()=>{if(!document.hidden)refreshResults()},(window.APP_CONFIG?.REFRESH_MINUTES||30)*60000)}boot();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister()))).catch(()=>{}));
function verifiedOfficialDraws(rows){if(!Array.isArray(rows))throw Error('官方数据格式异常');const completed=rows.filter(r=>r.status==='Result').map(r=>{const main=r.drawResult?.drawnNo,special=r.drawResult?.xDrawnNo;if(!/^\d{4}$/.test(String(r.year))||!Number.isInteger(r.no)||r.no<1||r.no>999||!Array.isArray(main)||main.length!==6||![...main,special].every(n=>Number.isInteger(n)&&n>=1&&n<=49)||new Set([...main,special]).size!==7)throw Error('官方号码未完整确认');const date=String(r.drawDate).slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('开奖日期异常');return{issue:String(r.year).slice(-2)+'/'+String(r.no).padStart(3,'0'),date,main:[...main].sort((a,b)=>a-b),special}});if(!completed.length)throw Error('暂未取得已确认结果');return completed.sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue))}
function startOfficialSync(){const card=document.createElement('details');card.className='card explanation';const title=document.createElement('summary');title.textContent='官方结果同步';const status=document.createElement('p');status.setAttribute('role','status');status.textContent='正在核对香港赛马会结果…';const note=document.createElement('p');note.className='fineprint';note.textContent='网页可见时每15秒检查；官方发布完整结果后更新。号码按大小排列，不代表出球顺序。';const button=document.createElement('button');button.className='primary';button.textContent='立即核对';card.append(title,status,note,button);document.querySelector('.latest-card').after(card);let busy=false,timer=null,lastChecked=null;
const request={variables:{lastNDraw:100},query:'query marksixResult($lastNDraw: Int){lotteryDraws(lastNDraw:$lastNDraw){year no drawDate status drawResult{drawnNo xDrawnNo}}}'};
async function check(){if(busy||document.hidden)return;clearTimeout(timer);busy=true;button.disabled=true;try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);let response;try{response=await fetchLiveResult(request,controller.signal)}finally{clearTimeout(timeout)}if(!response.ok)throw Error('官方连接暂不可用');const body=await response.json();if(body.errors)throw Error('官方服务暂不可用');const draws=verifiedOfficialDraws(body.data?.lotteryDraws),latest=draws[0];if(snapshot?.latest&&(latest.date<snapshot.latest.date||latest.issue<snapshot.latest.issue))throw Error('结果服务返回旧期号');const changed=JSON.stringify(snapshot?.latest)!==JSON.stringify(latest);if(displayedNextForecast()&&latest.issue>=displayedNextForecast()&&(!snapshot||changed)){
 const paired=await synchronizedDrawAndPrediction(latest.issue);
 if(!paired){
  status.textContent='官方第'+latest.issue+'期結果已確認，下一期特別號預測正在同步；暫保留上一個完整版本。';
  return;
 }
 if(activateSynchronizedPage(paired))return;
}if(snapshot){historyCache.nextDraw=body.data.nextDraw|| (historyCache.nextDraw?.basedOnIssue===latest.issue?historyCache.nextDraw:MarkSixSchedule.pending(latest));snapshot.nextDraw=historyCache.nextDraw;}if(snapshot&&changed){snapshot.latest=latest;if(historyCache?.draws){const merged=new Map(historyCache.draws.map(d=>[d.issue,d]));draws.forEach(d=>merged.set(d.issue,d));historyCache={...historyCache,draws:[...merged.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue)),checkedAt:new Date().toISOString()};snapshot=recalc(historyCache);renderRankings();renderSpecialValidation();renderBacktest(historyCache);renderModelSummary(historyCache);}renderLatest();renderTrafficHub(historyCache);renderStatus()}if(snapshot)renderLatest();lastChecked=new Date().toLocaleString('zh-CN',{timeZone:'Asia/Hong_Kong',hour12:false});status.textContent='已连接官方 · 最新确认 '+latest.issue+'期 · 核对时间 '+lastChecked+'（香港时间）'}catch(e){status.textContent='暂时无法核对官方结果，保留原显示数据。'+(lastChecked?'上次成功核对：'+lastChecked+'。':'')+'15秒后重试。'}finally{busy=false;button.disabled=false;if(!document.hidden)timer=setTimeout(check,15000)}}
button.addEventListener('click',check);document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden)check()});check()}

function zodiacOf(n){return Object.keys(Z).find(z=>Z[z].includes(n))||''}
function renderTrafficHub(h){
 const draws=h.draws.filter(d=>d.date>='2026-05-05').sort((a,b)=>a.issue.localeCompare(b.issue));
 const latest=draws.at(-1),traffic=document.querySelector('#trafficHub'),nums=document.querySelector('#numberHub'),zods=document.querySelector('#zodiacHub');
 if(!traffic||!nums||!zods||!latest)return;
 traffic.innerHTML='';
 const recentDraws=draws.slice(-20).reverse();
 const two=n=>String(n).padStart(2,'0');
 const recentCell=(n,special=false)=>'<span class="recent-draw-cell'+(special?' is-special':'')+'"><span class="recent-draw-ball"'+(special?' title="特别号"':'')+'>'+two(n)+'</span><small class="recent-draw-zodiac">'+zodiacOf(n)+'</small></span>';
 const recentHtml=recentDraws.map(d=>'<a class="recent-draw-item" href="./draw/'+encodeURIComponent(d.issue.replace('/','-'))+'/"><span class="recent-draw-meta"><b>第'+d.issue+'期</b><time>'+d.date+'</time></span><span class="recent-draw-balls">'+d.main.map(n=>recentCell(n)).join('')+recentCell(d.special,true)+'</span></a>').join('');
 const recentBlock='<details class="recent-draws-panel"><summary>最近20期开奖记录 <small>当前 '+recentDraws.length+' 期 · 点击查看号码</small></summary><div class="recent-draw-list">'+recentHtml+'</div></details>';
 traffic.insertAdjacentHTML('afterbegin',recentBlock);
 const counts=Object.fromEntries(Array.from({length:49},(_,i)=>[i+1,0]));draws.forEach(d=>d.main.forEach(n=>counts[n]++));
 nums.innerHTML=Array.from({length:49},(_,i)=>{const n=i+1;return '<a class="hub-num" href="./number/'+String(n).padStart(2,'0')+'/">'+String(n).padStart(2,'0')+'<small>'+counts[n]+'次</small></button>'}).join('');
 const slugs={马:"horse",蛇:"snake",龙:"dragon",兔:"rabbit",虎:"tiger",牛:"ox",鼠:"mouse",猪:"pig",狗:"dog",鸡:"rooster",猴:"monkey",羊:"goat"};const zs=zodiacStats(draws);zods.innerHTML=zs.map(x=>'<a class="hub-zodiac" href="./zodiac/'+slugs[x.name]+'/">'+x.name+'<small>'+x.hitRate.toFixed(1)+'%</small></button>').join('');
 document.querySelectorAll('[data-num]').forEach(b=>b.onclick=()=>showNumberDetail(+b.dataset.num,draws));
 document.querySelectorAll('[data-zodiac]').forEach(b=>b.onclick=()=>showZodiacDetail(b.dataset.zodiac,draws));
}
function detailHost(){
 let d=document.querySelector('#hubDetail');if(!d){d=document.createElement('div');d.id='hubDetail';d.className='card detail-sheet';document.querySelector('#numberHub')?.after(d)}return d
}
function showNumberDetail(n,draws){
 const main=draws.filter(d=>d.main.includes(n)),special=draws.filter(d=>d.special===n),last=[...draws].reverse().find(d=>d.main.includes(n)||d.special===n);
 const recent10=draws.slice(-10).filter(d=>d.main.includes(n)||d.special===n).length,z=zodiacOf(n),d=detailHost();
 d.innerHTML='<h3>'+String(n).padStart(2,'0')+'号 · '+z+'</h3><p>第五代正选出现 <b>'+main.length+'</b> 次｜特别号 <b>'+special.length+'</b> 次｜最近10期出现 <b>'+recent10+'</b> 期。</p><p>最近出现：'+(last?last.issue+' · '+last.date:'暂无')+'</p><p class="seo-copy">本页数据由开奖记录自动计算。历史频率只描述过去样本，不代表下一期开奖概率。</p>';
 d.scrollIntoView({behavior:'smooth',block:'center'});
}
function showZodiacDetail(name,draws){
 const nums=Z[name],hits=draws.filter(d=>hit(d,nums)),recent=draws.slice(-10).filter(d=>hit(d,nums)).length,d=detailHost();
 d.innerHTML='<h3>'+name+'生肖数据</h3><p>号码：'+nums.map(n=>String(n).padStart(2,'0')).join(' · ')+'</p><p>第五代累计命中 <b>'+hits.length+'/'+draws.length+'</b>（'+(hits.length/draws.length*100).toFixed(1)+'%）｜最近10期 <b>'+recent+'/10</b>。</p><p class="seo-copy">同一期出现多个同生肖号码只计算一次生肖命中，避免重复放大热度。</p>';
 d.scrollIntoView({behavior:'smooth',block:'center'});
}
