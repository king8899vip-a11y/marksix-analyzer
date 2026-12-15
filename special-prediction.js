/* Immutable next-draw special-number prediction dashboard. */
(()=>{
 const section=document.getElementById('special');
 if(!section)return;
 const root=document.createElement('div');
 root.id='specialPredictionDashboard';
 const head=section.querySelector('.section-head');
 section.insertBefore(root,head||section.firstChild);
 const css=document.createElement('style');
 css.textContent=`
 #specialPredictionDashboard{margin:12px 0 24px}
 #specialPredictionDashboard .forecast-card{background:var(--card,#fff);color:var(--text,#162033);border:1px solid var(--line,rgba(125,125,125,.22));border-radius:14px;padding:16px;margin:12px 0}
 #specialPredictionDashboard .forecast-pool{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;margin-top:12px}
 #specialPredictionDashboard .forecast-number{color:var(--text,#162033);border-radius:11px;border:1px solid rgba(125,125,125,.23);text-align:center;padding:12px 2px;background:rgba(125,125,125,.07)}
 #specialPredictionDashboard .forecast-number b{display:block;font-size:24px;font-variant-numeric:tabular-nums}
 #specialPredictionDashboard .forecast-number small{display:block;font-size:11px;opacity:.75}
 #specialPredictionDashboard .forecast-number.hit{background:#b91c1c!important;border-color:#991b1b!important;color:#fff!important}
 #specialPredictionDashboard .forecast-meta{font-size:13px;color:var(--muted,#718096);opacity:1;line-height:1.6}
 #specialPredictionDashboard .forecast-history{display:flex;gap:9px;flex-wrap:wrap}
 #specialPredictionDashboard .forecast-history span{border:1px solid rgba(125,125,125,.25);padding:5px 8px;border-radius:8px}
 #specialPredictionDashboard .forecast-error{color:var(--text,#162033);border:1px solid #dc2626;border-radius:9px;padding:12px}
 #specialPredictionDashboard .forecast-verify-list{display:grid;gap:9px;margin-top:12px}
 #specialPredictionDashboard .forecast-verify-item{border:1px solid var(--line,#e6ebf2);border-radius:11px;padding:10px 12px;background:var(--bg,rgba(125,125,125,.05))}
 #specialPredictionDashboard .forecast-verify-top{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:14px}
 #specialPredictionDashboard .forecast-verify-top a{color:var(--blue,#246bfd);font-weight:700}
 #specialPredictionDashboard .forecast-verify-top time{color:var(--muted,#718096);font-size:12px}
 #specialPredictionDashboard .forecast-verify-top .verify-status{margin-left:auto;font-weight:700}
 #specialPredictionDashboard .verify-status.is-hit{color:#b91c1c}
 #specialPredictionDashboard .verify-top10{font-variant-numeric:tabular-nums;line-height:2.2;font-size:14px;overflow-wrap:anywhere}
 #specialPredictionDashboard .verify-top10 strong{border-radius:5px;background:#b91c1c;color:#fff;padding:3px 5px}
 #specialPredictionDashboard .forecast-verify-item summary{cursor:pointer;color:var(--blue,#246bfd);font-size:13px;padding-top:6px}
 #specialPredictionDashboard .forecast-verify-item details p{margin:6px 0}
 @media(max-width:380px){#specialPredictionDashboard .forecast-verify-top{font-size:13px;gap:5px 8px}#specialPredictionDashboard .forecast-verify-top .verify-status{margin-left:0}}

 #specialPredictionDashboard h2,#specialPredictionDashboard h3,#specialPredictionDashboard p{color:inherit}
 #specialPredictionDashboard .forecast-card .forecast-meta{color:var(--muted,#718096)}
 body.dark #specialPredictionDashboard .forecast-number{background:#202b3d;color:#edf3ff;border-color:#36455e}
 body.dark #specialPredictionDashboard .forecast-number.hit{color:#fff!important}
 `;
 document.head.append(css);
 const fmt=n=>String(n).padStart(2,'0');
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const numbers=(top,hit)=>top.map((x,i)=>`<div class="forecast-number ${x.number===hit?'hit':''}"><b>${fmt(x.number)}</b><small>Top ${i+1}</small></div>`).join('');

 function buildVerifiedDetails(data,allDraws){
   if(!Array.isArray(allDraws)||!allDraws.length)return null;
   const latest20=allDraws.filter(d=>/^\\d{2}\\/\\d{3}$/.test(d.issue||'')&&Number.isInteger(d.special))
     .sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,20);
   if(!latest20.length)return null;
   const saved=[data.previous,...(data.verifiedHistory||[])].filter(validForecast);
   const byIssue=new Map(saved.filter(x=>x.sourceThroughIssue&&x.sourceThroughIssue<x.targetIssue).map(x=>[x.targetIssue,x]));
   let archived=0,hit10=0,missing=0;
   const rows=latest20.map(draw=>{
     const record=byIssue.get(draw.issue);
     const valid=record&&record.actualSpecial===draw.special;
     if(!valid){
       missing++;
       return '<div class="forecast-verify-item"><div class="forecast-verify-top"><a href="./draw/'+safe(draw.issue.replace('/','-'))+'/">第 '+safe(draw.issue)+' 期</a><time>'+safe(draw.date)+'</time><span>特別號 '+fmt(draw.special)+'</span><span class="verify-status">無事前存檔</span></div><p class="forecast-meta">無法核驗當期預測；不計入命中率。</p></div>';
     }
     archived++;
     const hitIndex=record.top10.findIndex(x=>x.number===draw.special);
     const rank=hitIndex<0?null:hitIndex+1;
     if(rank!==null)hit10++;
     const nums=record.top10.map(x=>x.number===draw.special?'<strong>'+fmt(x.number)+'</strong>':fmt(x.number)).join(' · ');
     return '<div class="forecast-verify-item"><div class="forecast-verify-top"><a href="./draw/'+safe(draw.issue.replace('/','-'))+'/">第 '+safe(draw.issue)+' 期</a><time>'+safe(draw.date)+'</time><span>特別號 '+fmt(draw.special)+'</span><span class="verify-status'+(rank?' is-hit':'')+'">'+(rank?'命中 Top'+rank:'未命中 Top10')+'</span></div><details><summary>查看當期開獎前預測 Top10</summary><p class="verify-top10">'+nums+'</p><p class="forecast-meta">預測存檔時間 '+safe(record.generatedAt?.replace('T',' ').slice(0,19))+' UTC；依據至第 '+safe(record.sourceThroughIssue)+' 期。<a href="./data/predictions/special-'+safe(draw.issue.replace('/','-'))+'.json" target="_blank" rel="noopener noreferrer">查看當期原始預測檔案</a></p></details></div>';
   }).join('');
   const summary=archived? 'Top10 命中 '+hit10+'/'+archived+' 期（'+(hit10/archived*100).toFixed(1)+'%）' : '暫無可驗證預測';
   const html='<div class="forecast-card"><h3>最近'+latest20.length+'期特別號預測命中明細</h3><p class="forecast-meta">已留檔並核驗：'+archived+' 期；無事前存檔：'+missing+' 期；'+summary+'。只計算有開獎前真實預測檔案的期數，缺檔不視為命中或失敗。</p><div class="forecast-verify-list">'+rows+'</div><p class="forecast-meta">紅色標記為實際特別號出現在當期預測Top10的排名。點擊每期可核對完整10碼和原始存檔。歷史命中不代表未來機率提高。</p></div>';
   const stats=Object.fromEntries([1,3,6,10].map(k=>{
     const hits=latest20.filter(draw=>{
       const rec=byIssue.get(draw.issue);
       return rec&&rec.actualSpecial===draw.special&&rec.top10.slice(0,k).some(x=>x.number===draw.special);
     }).length;
     return [k,{hits,total:archived,rate:archived?Number((hits/archived*100).toFixed(2)):null}];
   }));
   return {html,stats};
 }
 function drawOverdue(history,data){
   const next=history?.nextDraw;
   if(!next?.date||!data?.current||next.issue!==data.current.targetIssue)return false;
   const time=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
   const parts=Object.fromEntries(time.map(x=>[x.type,x.value]));
   const today=parts.year+'-'+parts.month+'-'+parts.day;
   const hhmm=parts.hour+':'+parts.minute;
   // Use a conservative grace period after the advertised 21:30 draw.
   return today>next.date||(today===next.date&&hhmm>='21:45');
 }
 function nextIssue(issue){
   const m=/^(\d{2})\/(\d{3})$/.exec(issue||'');
   return m?m[1]+'/'+String(Number(m[2])+1).padStart(3,'0'):null;
 }
 const validForecast=record=>record&&/^\d{2}\/\d{3}$/.test(record.targetIssue||'')
   &&Array.isArray(record.top10)&&record.top10.length===10
   &&new Set(record.top10.map(x=>x.number)).size===10
   &&record.top10.every(x=>Number.isInteger(x.number)&&x.number>=1&&x.number<=49);
 async function fromHomepage(data,draw){
   if(!draw||!/^\d{2}\/\d{3}$/.test(draw.issue||'')
      ||!Number.isInteger(draw.special)||draw.special<1||draw.special>49
      ||draw.issue<=data.latestResultIssue)return {data,live:false};
   const output={...data};
   const history=[...(data.verifiedHistory||[])];
   const all=[data.current,data.previous,...history].filter(validForecast);
   const locked=all.find(x=>x.targetIssue===draw.issue&&x.sourceThroughIssue<draw.issue);
   if(locked){
     const hit=locked.top10.findIndex(x=>x.number===draw.special);
     const verified={...locked,actualSpecial:draw.special,hitRank:hit>=0?hit+1:null};
     output.previous=verified;
     if(!history.some(x=>x.targetIssue===draw.issue))history.unshift(verified);
     const recent=history.filter(x=>x.actualSpecial!=null).sort((a,b)=>b.targetIssue.localeCompare(a.targetIssue)).slice(0,20);
     output.verifiedHistory=recent;
     output.recent20=Object.fromEntries([1,3,6,10].map(k=>{
       const hits=recent.filter(x=>x.hitRank!==null&&x.hitRank<=k).length;
       return [k,{hits,total:recent.length,rate:recent.length?Math.round(hits/recent.length*10000)/100:null}];
     }));
   }else{
     output.previous=null;
   }
   output.latestResultIssue=draw.issue;
   const target=nextIssue(draw.issue);
   const possible=all.find(x=>x.targetIssue===target&&x.sourceThroughIssue===draw.issue);
   output.current=possible||null;
   if(!output.current&&target){
     // Only load a real, immutable per-issue archive. Never recompute after results.
     try{
       const url='./data/predictions/special-'+target.replace('/','-')+'.json?ts='+Date.now();
       const response=await fetch(url,{cache:'no-store'});
       if(response.ok){
         const archived=await response.json();
         if(validForecast(archived)&&archived.targetIssue===target&&archived.sourceThroughIssue===draw.issue)
           output.current=archived;
       }
     }catch{}
   }
   return {data:output,live:true,unverified:!locked};
 }
 function render(data,overdue=false,live=false,unverified=false,allDraws=[]){
   const details=buildVerifiedDetails(data,allDraws);
   const current=data.current, previous=data.previous, stats=details?.stats||data.recent20||{};
   let html='<div class="section-head"><h2>特别号观察池 · '+(overdue?'等待官方核实':'下一期预测')+'</h2></div>';
   if(live)html+='<p class="forecast-meta" role="status">已同步首页第 '+safe(data.latestResultIssue)+' 期最新开奖结果。'+(unverified?'该期缺少开奖前预测档案，无法验证命中。':'预测验证已按开奖前留档号码即时更新。')+'</p>';
   if(current){
    if(overdue)html+='<div class="forecast-card" role="status"><b>本期已到开奖时段，官方结果仍未同步。</b><p>第 '+safe(current.targetIssue)+' 期为开奖前锁定的历史预测，不是下一期的新预测。待官方结果确认后，会显示验证并生成下期预测。</p></div>';
    html+=`<div class="forecast-card"><h3>第 ${safe(current.targetIssue)} 期 · ${overdue?'待核实的开奖前预测':'开奖前锁定预测'}</h3><p class="forecast-meta">依据截至 ${safe(current.sourceThroughIssue)} 期历史记录 · 预测锁定时间：${safe(current.generatedAt?.replace('T',' ').slice(0,19))} UTC · 重点观察前6码，完整保留Top10</p><div class="forecast-pool">${numbers(current.top10,null)}</div><p class="forecast-meta">此处为历史数据模型排序，不代表公平开奖的客观命中概率提高。</p></div>`;
   }else{
    const expected=nextIssue(data.latestResultIssue);
    html+='<div class="forecast-card" role="status"><h3>第 '+safe(expected||'下一')+' 期预测待生成</h3><p>首页开奖结果已更新，但下一期的开奖前预测档案还没有同步完成。不会用上一期号码冒充新预测。</p><p class="forecast-meta">下方保留上一期已锁定的预测与开奖结果验证，数据生成后将自动刷新显示。</p></div>';
   }
   html+='<div class="section-head"><h2>上一期预测验证</h2></div>';
   if(previous){
    const hit=previous.hitRank;
    html+=`<div class="forecast-card"><h3>第 ${safe(previous.targetIssue)} 期 · 实际特别号 ${fmt(previous.actualSpecial)}</h3><p>${hit?'命中 Top '+hit+'（红色标记）':'未命中 Top10'}</p><div class="forecast-pool">${numbers(previous.top10,previous.actualSpecial)}</div><p class="forecast-meta">本期号码沿用开奖前保存的预测档案，未按开奖结果重新排序。</p></div>`;
   }else html+='<p class="forecast-meta">目前尚无可验证的旧期预测档案；不补造历史命中记录。</p>';
   html+='<div class="forecast-card"><h3>最近20期已存档预测验证</h3><div class="forecast-history">';
   for(const k of [1,3,6,10]){let r=stats[k];html+=`<span>Top${k}：${r?.total?`${r.hits}/${r.total} (${r.rate}%)`:'暂无完整记录'}</span>`;}
   html+='</div><p class="forecast-meta">只统计开奖前真实存档的预测，样本少于20期时显示实际样本数。</p></div>';
   html+=details?.html||'<div class="forecast-card"><h3>最近20期預測命中明細</h3><p class="forecast-meta">完整歷史開獎資料暫不可用，無法安全逐期對照；請稍後重新載入。</p></div>';
   root.innerHTML=html;
   const oldPool=document.querySelector('#specialPool'),oldRank=document.querySelector('#specialRanking');
   for(const el of [oldPool,oldRank]){if(el){el.style.display='none';if(el.previousElementSibling?.classList.contains('section-head'))el.previousElementSibling.style.display='none';}}
 }
 
 // If summary.json is behind the archived predictions, locate the already-locked
 // next issue's immutable archive without recomputing a prediction client-side.
 async function loadArchivedNext(data){
   const lastIssue=data?.latestResultIssue;
   const expected=nextIssue(lastIssue);
   if(!expected||data.current?.targetIssue===expected)return data;
   try{
     const url='./data/predictions/special-'+expected.replace('/','-')+'.json?t='+Date.now();
     const response=await fetch(url,{cache:'no-store'});
     if(!response.ok)return data;
     const archive=await response.json();
     if(validForecast(archive)&&archive.targetIssue===expected&&archive.sourceThroughIssue===lastIssue){
       return {...data,current:{...archive,actualSpecial:null,hitRank:null}};
     }
   }catch{}
   return data;
 }
 async function reload(){
  try{
   const r=await fetch('./data/predictions/summary.json?ts='+Date.now(),{cache:'no-store'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const data=await r.json();
   if(!data||!Array.isArray(data.current?.top10)&&!Array.isArray(data.verifiedHistory))throw Error('预测档案格式错误');
   let overdue=false,history=null;
   try{
    const h=await fetch('./data/history.json?ts='+Date.now(),{cache:'no-store'});
    if(h.ok){history=await h.json();overdue=drawOverdue(history,data);}
   }catch{}
   const historyLatest=Array.isArray(history?.draws)?history.draws.filter(x=>/^\\d{2}\\/\\d{3}$/.test(x.issue||'')).sort((a,b)=>b.issue.localeCompare(a.issue))[0]:null;
   const latestDraw=historyLatest&&(!window.MarkSixLatestDraw||historyLatest.issue>window.MarkSixLatestDraw.issue)?historyLatest:window.MarkSixLatestDraw;
   const merged=await fromHomepage(data,latestDraw);
   const reconciled=await loadArchivedNext(merged.data);
   render(reconciled,merged.live?false:overdue,merged.live,merged.unverified,history?.draws||[]);
  }catch(e){root.innerHTML='<div class="forecast-card forecast-error">特别号预测档案暂时无法加载：'+safe(e.message)+'。不展示旧版号码，请稍后刷新。</div>';
   const p=document.getElementById('specialPool');if(p)p.style.display='none';
  }
 }
 let updateQueued=false;
 document.addEventListener('marksix:latest-draw',()=>{
   if(updateQueued)return;
   updateQueued=true;
   queueMicrotask(()=>{updateQueued=false;reload()});
 });
 reload();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)reload()});
 setInterval(()=>{if(!document.hidden)reload()},60*1000);
})();