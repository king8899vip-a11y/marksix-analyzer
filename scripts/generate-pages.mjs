import schedule from '../schedule.js';
import {generateComparison} from './generate-comparison.mjs';
import {generatePortal} from './generate-portal.mjs';
import {toTraditional} from './traditionalize.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
let domain='';try{domain=(await readFile(new URL('CNAME',root),'utf8')).trim()}catch(e){if(e.code!=='ENOENT')throw e}
if(domain&&!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain))throw Error('Invalid custom domain');
const canonicalBase=domain?'https://'+domain:'https://king8899vip-a11y.github.io/marksix-analyzer';
const h=JSON.parse(await readFile(new URL('data/history.json',root),'utf8'));
const Z={horse:[1,13,25,37,49],snake:[2,14,26,38],dragon:[3,15,27,39],rabbit:[4,16,28,40],tiger:[5,17,29,41],ox:[6,18,30,42],mouse:[7,19,31,43],pig:[8,20,32,44],dog:[9,21,33,45],rooster:[10,22,34,46],monkey:[11,23,35,47],goat:[12,24,36,48]};
const CN={horse:'马',snake:'蛇',dragon:'龙',rabbit:'兔',tiger:'虎',ox:'牛',mouse:'鼠',pig:'猪',dog:'狗',rooster:'鸡',monkey:'猴',goat:'羊'};
const fifth=h.draws.filter(d=>d.date>='2026-05-05').sort((a,b)=>a.issue.localeCompare(b.issue));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));


async function nextSpecialForecastHtml(wrapperId=''){
 // Only publish a real immutable future-issue forecast already stored before
 // the draw, never regenerate predictions using the actual winning number.
 const last=fifth.at(-1);
 if(!last)return '';
 const next=schedule.forecastTarget(h,last);
 const slug=next?.replace('/','-');
 let archive=null;
 if(slug)try{archive=JSON.parse(await readFile(new URL('data/predictions/special-'+slug+'.json',root),'utf8'))}
 catch(e){if(e.code!=='ENOENT')throw e}
 const valid=archive&&archive.targetIssue===next&&archive.sourceThroughIssue===last.issue
  &&Array.isArray(archive.top10)&&archive.top10.length===10
  &&new Set(archive.top10.map(x=>x.number)).size===10
  &&archive.top10.every(x=>Number.isInteger(x.number)&&x.number>=1&&x.number<=49)
  &&Number.isFinite(Date.parse(archive.generatedAt))&&Date.parse(archive.generatedAt)<Date.parse(h.nextDraw.date+'T13:30:00Z');
 const targetDate=h.nextDraw?.issue===next?h.nextDraw.date:null;
 const pad=n=>String(n).padStart(2,'0');
 const label='<div class="special-next-header"><span class="special-next-eyebrow">特別號觀察池 · 下一期預測</span><h2>'+(next?'第 '+esc(next)+' 期':'下期待官方公布')+'</h2>'+(targetDate?'<p>預定開獎日期：'+esc(targetDate)+'</p>':'')+'</div>';
 if(!valid){
  return '<section class="special-next-forecast"'+(wrapperId?' id="'+esc(wrapperId)+'"':'')+' data-result-issue="'+esc(last.issue)+'" aria-label="下一期特別號預測">'+label+'<p class="special-next-note">下一期開獎前預測檔案尚未完成鎖定，暫不顯示未經存檔的號碼。</p></section>';
 }
 const time=new Date(archive.generatedAt).toLocaleString('zh-HK',{timeZone:'Asia/Hong_Kong',hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
 const balls=archive.top10.map((x,i)=>'<div class="special-next-ball"><b>'+pad(x.number)+'</b><small>Top'+(i+1)+'</small></div>').join('');
 return '<section class="special-next-forecast"'+(wrapperId?' id="'+esc(wrapperId)+'"':'')+' data-result-issue="'+esc(last.issue)+'" aria-label="下一期特別號預測">'
  +label+'<div class="special-next-balls">'+balls+'</div>'
  +'<p class="special-next-note">依據截至第 '+esc(last.issue)+' 期的歷史資料 · 預測存檔時間：'+esc(time)+'（香港時間）</p>'
  +'<p class="special-next-note">前6名為重點觀察，完整保存Top10。排名僅供歷史研究，不代表公平開獎機率提高。</p>'
  +'<a class="special-next-archive-link" href="/marksix-analyzer/data/predictions/special-'+slug+'.json">核對開獎前原始預測存檔</a>'
  +'</section>';
}

async function specialRecentTenHtml(wrapperId=''){
 // Render the approved card-based screenshot style as HTML at build time:
 // it remains usable even when the client prediction API is unavailable.
 const latest20=fifth.slice(-20).reverse();
 const recordByIssue=new Map();
 const pad=n=>String(n).padStart(2,'0');
 for(const draw of latest20){
  const slug=draw.issue.replace('/','-');
  let archive=null;
  try{archive=JSON.parse(await readFile(new URL('data/predictions/special-'+slug+'.json',root),'utf8'))}
  catch(e){if(e.code!=='ENOENT')throw e}
  const valid=archive&&archive.targetIssue===draw.issue&&archive.sourceThroughIssue<draw.issue
   &&Array.isArray(archive.top10)&&archive.top10.length===10
   &&new Set(archive.top10.map(x=>x.number)).size===10
   &&archive.top10.every(x=>Number.isInteger(x.number)&&x.number>=1&&x.number<=49)
   &&Number.isFinite(Date.parse(archive.generatedAt))
   &&Date.parse(archive.generatedAt)<Date.parse(draw.date+'T13:30:00Z');
  if(valid)recordByIssue.set(draw.issue,archive);
 }
 const verified=latest20.filter(x=>recordByIssue.has(x.issue));
 const rankFor=(draw,archive)=>archive.top10.findIndex(x=>x.number===draw.special);
 const counts=[1,3,6,10].map(k=>{
  const hits=verified.filter(x=>rankFor(x,recordByIssue.get(x.issue))>=0&&rankFor(x,recordByIssue.get(x.issue))<k).length;
  return '<div class="forecast-review-top-stat"><span>Top'+k+'</span><strong>'+hits+'/'+verified.length+'</strong></div>';
 }).join('');
 const last10=latest20.slice(0,10);
 let tenValid=0,tenHits=0;
 const items=last10.map(draw=>{
  const archive=recordByIssue.get(draw.issue);
  const heading='<span class="forecast-review-issue-info"><b>第 '+esc(draw.issue)+' 期</b><small>'+esc(draw.date)+' · 特別號 '+pad(draw.special)+'</small></span>';
  if(!archive){
   return '<div class="forecast-review-item forecast-review-missing"><div class="forecast-review-issue-head">'+heading+'<span class="forecast-review-result">無事前存檔</span></div><p class="forecast-review-note">本期沒有可核驗的開獎前預測，不計入命中率。</p></div>';
  }
  tenValid++;
  const position=rankFor(draw,archive);
  if(position>=0)tenHits++;
  const status=position>=0?'命中 Top'+(position+1):'未命中';
  const balls=archive.top10.map((x,i)=>
   '<div class="forecast-review-ball'+(x.number===draw.special?' hit':'')+'"><b>'+pad(x.number)+'</b><small>#'+(i+1)+'</small></div>'
  ).join('');
  return '<details class="forecast-review-item"><summary class="forecast-review-issue-head">'
   +heading+'<span class="forecast-review-result'+(position>=0?' hit':'')+'">'+status+'</span><span class="forecast-review-chevron" aria-hidden="true">⌄</span></summary>'
   +'<div class="forecast-review-expanded"><p>當期開獎前預測 Top10（依原始排名）</p><div class="forecast-review-balls">'+balls+'</div>'
   +'<p class="forecast-review-note">依據至第 '+esc(archive.sourceThroughIssue)+' 期 · 預測保存：'+esc(archive.generatedAt)+' UTC</p>'
   +'<a href="/marksix-analyzer/data/predictions/special-'+draw.issue.replace('/','-')+'.json" rel="noopener noreferrer">查看原始預測檔案</a></div></details>';
 }).join('');
 const summary='<div class="forecast-review-top-summary"><h3>最近20期已存檔預測驗證</h3><div class="forecast-review-top-grid">'+counts+'</div>'
  +'<p>僅統計開獎前已保存的預測，不補造歷史記錄。</p></div>';
 const review='<details class="forecast-review-accordion" open><summary class="forecast-review-header">'
  +'<span><strong>最近10期預測回顧</strong><small>點擊期號查看當期預測號碼</small></span><span class="forecast-review-arrow" aria-hidden="true">⌄</span></summary>'
  +'<div class="forecast-review-body"><div class="forecast-review-metrics">'
  +'<div><strong>'+tenValid+'</strong><span>已驗證</span></div>'
  +'<div><strong>'+tenHits+'</strong><span>Top10命中</span></div>'
  +'<div><strong>'+(tenValid?(tenHits/tenValid*100).toFixed(0):'—')+'%</strong><span>歷史命中率</span></div>'
  +'</div><div class="forecast-review-items">'+items+'</div>'
  +'<p class="forecast-review-note">只統計實際有事前存檔的期數；歷史預測不保證未來開獎結果。</p>'
  +'</div></details>';
 return '<section class="forecast-review-dashboard"'+(wrapperId?' id="'+esc(wrapperId)+'"':'')+' aria-label="特別號最近10期預測回顧">'+summary+review+'</section>';
}

const jsonLd=value=>JSON.stringify(value).replace(/</g,'\\u003c');
function seoMetadata(path,title,description){
 const url=canonicalBase+'/'+path.replace(/index\.html$/,'');
 const parts=path.split('/').filter(Boolean);
 const section={'draw':'开奖记录','number':'号码资料','zodiac':'生肖资料','archive':'历史记录','special':'特别号统计','machine':'机器专题','search':'搜索资料'};
 const crumbs=[{'@type':'ListItem',position:1,name:'首页',item:canonicalBase+'/'}];
 if(parts.length>2&&section[parts[0]])crumbs.push({'@type':'ListItem',position:2,name:section[parts[0]],item:canonicalBase+'/'+parts[0]+'/'});
 crumbs.push({'@type':'ListItem',position:crumbs.length+1,name:title.split('｜')[0],item:url});
 const page={'@context':'https://schema.org','@type':'WebPage',name:title,description,url,inLanguage:'zh-Hant',isPartOf:{'@type':'WebSite',name:'六合彩数据中心',url:canonicalBase+'/'},breadcrumb:{'@type':'BreadcrumbList',itemListElement:crumbs}};
 const draw=path.match(/^draw\/(\d{2})-(\d{3})\/index\.html$/);
 const row=draw?fifth.find(d=>d.issue===draw[1]+'/'+draw[2]):null;
 if(row)page.dateModified=row.date;
 return '<script type="application/ld+json">'+jsonLd(page)+'</script>';
}
const shell=(title,desc,body)=>`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="index,follow"><link rel="stylesheet" href="/marksix-analyzer/styles.css?v=3.3.1"><link rel="stylesheet" href="/marksix-analyzer/font-accessibility.css?v=1.0.4"></head><body><div class="app-shell"><header class="topbar"><div><div class="brand">六合彩数据中心</div><div class="subtitle">Mark Six Data Hub · 历史数据统计</div></div><button id="themeBtn" class="icon-btn" type="button" aria-label="切换黑白主题">◐</button></header><main><nav class="portal-breadcrumbs" aria-label="资料导航"><a href="/marksix-analyzer/">首页</a><a href="/marksix-analyzer/draw/">开奖</a><a href="/marksix-analyzer/number/">号码</a><a href="/marksix-analyzer/zodiac/">生肖</a><a href="/marksix-analyzer/search/">搜索</a></nav>${body}<p class="fineprint"><a href="/marksix-analyzer/">返回数据中心</a> · 历史统计不代表未来开奖概率。</p></main></div><script src="/marksix-analyzer/theme-sync.js?v=1.0.0" defer></script><script src="/marksix-analyzer/config.js?v=3.1.1" defer></script><script src="/marksix-analyzer/analytics.js?v=3.1.1" defer></script></body></html>`;
async function enrichSeo(path){
 const pad=n=>String(n).padStart(2,'0');
 const hLink=d=>'<a href="/marksix-analyzer/draw/'+d.issue.replace('/','-')+'/">'+d.issue+'</a>';
 const details=path.match(/^draw\/(\d{2})-(\d{3})\/index\.html$/);
 if(details){
  const idx=fifth.findIndex(d=>d.issue===details[1]+'/'+details[2]);
  if(idx<0)return '';
  const d=fifth[idx],previous=idx>0?fifth[idx-1]:null;
  const repeats=previous?d.main.filter(n=>previous.main.includes(n)):[];
  const summary=d.main.map(n=>{
   const prev=[...fifth.slice(0,idx)].reverse().find(x=>x.main.includes(n));
   return '<tr><th style="padding:8px"><a href="/marksix-analyzer/number/'+pad(n)+'/">'+pad(n)+'</a></th><td style="padding:8px">'+(prev?hLink(prev)+'（'+prev.date+'）':'本样本首次出现')+'</td></tr>';
  }).join('');
  return '<section class="card explanation"><h2>当期号码历史对照</h2><p>这组数据来自当前已收录的第五代搅珠机历史记录，并非未来预测。</p>'+
    (previous?'<p>与上一期 '+hLink(previous)+' 相比，6个正选号码中共有<strong>'+repeats.length+'</strong>个重复：'+(repeats.map(pad).join('、')||'无')+'。</p>':'<p>本期是第五代样本的首期，没有可对照的更早样本。</p>')+
    '<div style="overflow-x:auto"><table><caption>正选号码在本期之前的最近一次正选记录</caption><thead><tr><th>号码</th><th>上一出现期数</th></tr></thead><tbody>'+summary+'</tbody></table></div>'+
    '<p>特别号 <a href="/marksix-analyzer/number/'+pad(d.special)+'/">'+pad(d.special)+'</a>，对应2026年生肖为'+(CN[Object.keys(Z).find(k=>Z[k].includes(d.special))]||'未知')+'。号码对应年份仅限2026年适用，不用于其他年份。</p></section>';
 }
 const number=path.match(/^number\/(\d{2})\/index\.html$/);
 if(number){
  const n=Number(number[1]),last=[...fifth].reverse().find(d=>d.main.includes(n)||d.special===n);
  const wins=[10,20,50].map(size=>{
   const rows=fifth.slice(-size);
   return '<tr><th>最近'+rows.length+'期</th><td>'+rows.filter(d=>d.main.includes(n)).length+'</td><td>'+rows.filter(d=>d.special===n).length+'</td></tr>';
  }).join('');
  return '<section class="card explanation"><h2>'+pad(n)+'号近10／20／50期出现次数</h2><p>正选与特别号分开计数，方便对照历史频率，不用于预测后续开奖。</p><div style="overflow-x:auto"><table><thead><tr><th>样本范围</th><th>正选出现</th><th>特别号出现</th></tr></thead><tbody>'+wins+'</tbody></table></div>'+
   '<p>最近一次出现：'+(last?hLink(last)+'，开奖日期'+last.date+(last.special===n?'（特别号）':'（正选）'):'第五代样本中尚无记录')+'。</p></section>';
 }
 const zodiac=path.match(/^zodiac\/([a-z]+)\/index\.html$/);
 if(zodiac&&Z[zodiac[1]]){
  const nums=Z[zodiac[1]];
  const wins=[10,20,50].map(size=>{
   const rows=fifth.slice(-size);
   return '<tr><th>最近'+rows.length+'期</th><td>'+rows.filter(d=>nums.some(n=>d.main.includes(n)||d.special===n)).length+'</td><td>'+rows.filter(d=>nums.includes(d.special)).length+'</td></tr>';
  }).join('');
  return '<section class="card explanation"><h2>生肖近10／20／50期命中统计</h2><p>当期7个号码里只要有任何1个属于该生肖，就计为命中1期；同期开奖重复出现不重复计数。特别号计数单独列示。</p><div style="overflow-x:auto"><table><thead><tr><th>范围</th><th>命中期数</th><th>特别号期数</th></tr></thead><tbody>'+wins+'</tbody></table></div><p>当前2026年生肖号码为：'+nums.map(n=>'<a href="/marksix-analyzer/number/'+pad(n)+'/">'+pad(n)+'</a>').join('、')+'。</p></section>';
 }
 if(path==='special/index.html'){
  const sample=fifth.slice(-50);
  const counts=Array.from({length:49},(_,i)=>{
   const number=i+1;
   return {number,total:fifth.filter(d=>d.special===number).length,recent:sample.filter(d=>d.special===number).length,draw:[...fifth].reverse().find(d=>d.special===number)};
  });
  const wins=[20,50,fifth.length].map(size=>{
   const rows=fifth.slice(-size);
   return '<tr><th>最近'+rows.length+'期</th><td>'+rows.length+'</td><td>'+new Set(rows.map(d=>d.special)).size+'</td></tr>';
  }).join('');
  const body=counts.map(c=>'<tr><th scope="row"><a href="/marksix-analyzer/number/'+pad(c.number)+'/">'+pad(c.number)+'</a></th><td>'+c.total+'</td><td>'+c.recent+'</td><td>'+(c.draw?hLink(c.draw)+'（'+c.draw.date+'）':'樣本內未出現')+'</td></tr>').join('');
  return '<section class="card explanation"><h2>香港六合彩特別號歷史統計｜研究範圍與計算方式</h2><p>本站將每期唯一的特別號與6個正選號碼分開計算。數據涵蓋第五代攪珠機已核實的'+fifth.length+'期，最近一期為'+(fifth.at(-1)?.issue||'—')+'（'+(fifth.at(-1)?.date||'—')+'）。以下數字是已發生結果，不代表下一期推薦號碼。</p><div style="overflow-x:auto"><table><caption>各樣本期數中出現過多少個不同特別號</caption><thead><tr><th>統計範圍</th><th>期數</th><th>不重複的特別號</th></tr></thead><tbody>'+wins+'</tbody></table></div><h2>01–49特別號次數對照</h2><p>每行都可進入該號碼的獨立歷史頁，核查正選與特別號的差異。最近50期與全樣本不是相同期間，請注意樣本大小。</p><div style="overflow-x:auto"><table><caption>截至'+(fifth.at(-1)?.date||'最新一期')+'的特別號累計次數與最近50期</caption><thead><tr><th scope="col">號碼</th><th scope="col">全樣本</th><th scope="col">近'+sample.length+'期</th><th scope="col">最近特別號期數</th></tr></thead><tbody>'+body+'</tbody></table></div><h3>特別號很久沒有出現，下一期更容易中嗎？</h3><p>不能這樣推斷。在公平抽取條件下，任一指定號碼成為特別號的理論機率為1/49，歷史遺漏與上期結果不會提高下期出現的機率。長期觀察到的差異也可能只是隨機波動。</p><h3>特別號和正選號碼統計有什麼差別？</h3><p>每期正選有6個號碼，特別號只有1個，因此應分開計算並使用各自合理的理論機率。本站的觀察池屬歷史研究及事前排名記錄，只有開獎前已保存的預測才應納入事後驗證，不能用回填結果宣稱準確。</p><p>相關資料：<a href="/marksix-analyzer/draw/">香港六合彩歷史開獎紀錄</a> · <a href="/marksix-analyzer/number/">49個號碼統計</a> · <a href="/marksix-analyzer/machine/compare/">第五代攪珠機前後對比</a> · <a href="/marksix-analyzer/methodology/">統計方法與官方來源</a>。</p></section>';
 }

 return '';
}
async function put(path,html){
 const relative='../'.repeat(path.split('/').length-1)||'./';
 const title=html.match(/<title>([^<]*)<\/title>/)?.[1]||'六合彩数据中心';
 const description=html.match(/<meta name="description" content="([^"]*)"/)?.[1]||'';
 html=html.replace('<p class="fineprint">',(await enrichSeo(path))+'<p class="fineprint">');
 html=html.replaceAll('/marksix-analyzer/',relative);
 html=html.replace("</head>",'<link rel="canonical" href="'+canonicalBase+'/'+path.replace('index.html','')+'">'+seoMetadata(path,title,description)+'</head>');
 html=toTraditional(html.replace('</body>','<script type="module" src="'+relative+'locale-zh-hant.js?v=2.1.3"></script></body>'));
 const u=new URL(path,root);await mkdir(new URL('./',u),{recursive:true});await writeFile(u,html);
}

for(const d of fifth){const slug=d.issue.replace('/','-');await put(`draw/${slug}/index.html`,shell(`${d.issue}期开奖结果｜六合彩数据中心`,`香港六合彩${d.date}第${d.issue}期開獎結果，列出6個正選號碼與1個特別號，另有與上期重複號碼、當期每個號碼的歷史出現紀錄及官方數據來源，方便查核。`,`<section class="hero card"><div class="hero-kicker">开奖记录</div><h1>${d.issue}</h1><p>${d.date}</p></section><div class="section-head"><h2>开奖号码</h2></div><div class="card explanation"><h3>${d.main.map(n=>String(n).padStart(2,'0')).join(' · ')} + ${String(d.special).padStart(2,'0')}</h3><p>正选6个号码；特别号：<b>${String(d.special).padStart(2,'0')}</b></p></div><div class="card explanation"><h2>开奖资料说明</h2><p>第${d.issue}期于${d.date}开奖。正选号码按数值大小排列，不代表出球先后顺序。特别号单独计数。</p><p>数据来源：<a href="https://bet.hkjc.com/ch/marksix/results" rel="nofollow noopener noreferrer">香港赛马会开奖结果</a>。如有差异，以香港马会正式公布为准。</p><p><a href="/marksix-analyzer/draw/">其他期开奖结果</a> · <a href="/marksix-analyzer/special/">特别号统计</a></p></div>`))}
for(let n=1;n<=49;n++){const mains=fifth.filter(d=>d.main.includes(n)),special=fifth.filter(d=>d.special===n),z=Object.keys(Z).find(k=>Z[k].includes(n));await put(`number/${String(n).padStart(2,'0')}/index.html`,shell(`${String(n).padStart(2,'0')}号历史数据｜六合彩号码统计`,`查詢香港六合彩${String(n).padStart(2,'0')}號歷史數據：第五代攪珠機樣本正選與特別號出現次數、最近10／20／50期統計、最近一次開獎紀錄及對應生肖，提供可核對的資料來源。`,`<section class="hero card"><div class="hero-kicker">号码数据库</div><h1>${String(n).padStart(2,'0')}号 · ${CN[z]}</h1><p>第五代搅珠机样本</p></section><div class="metric-grid"><div class="metric card"><span>正选出现</span><strong>${mains.length}次</strong></div><div class="metric card"><span>特别号出现</span><strong>${special.length}次</strong></div></div><div class="card explanation"><h3>最近记录</h3><p>${[...fifth].reverse().filter(d=>d.main.includes(n)||d.special===n).slice(0,10).map(d=>'<a href="/marksix-analyzer/draw/'+d.issue.replace('/','-')+'/">'+d.issue+'</a> · '+d.date+(d.special===n?' · 特别号':'')).join('<br>')||'暂无'}</p></div><div class="card explanation"><h3>${String(n).padStart(2,'0')}号统计说明</h3><p>第五代搅珠机统计范围自2026年5月5日起，共${fifth.length}期。正选6球与特别号分开统计。</p><p>最近20期：该号正选出现${fifth.slice(-20).filter(d=>d.main.includes(n)).length}期，特别号出现${fifth.slice(-20).filter(d=>d.special===n).length}期。</p><p>历史频率不能用于保证未来开奖结果。<a href="/marksix-analyzer/number/">查看其他号码</a> · <a href="/marksix-analyzer/draw/">核对开奖记录</a></p></div>`))}
for(const [k,nums] of Object.entries(Z)){const hits=fifth.filter(d=>nums.some(n=>[...d.main,d.special].includes(n))),r=fifth.slice(-10).filter(d=>nums.some(n=>[...d.main,d.special].includes(n))).length;await put(`zodiac/${k}/index.html`,shell(`${CN[k]}生肖数据｜六合彩生肖统计`,`2026年香港六合彩${CN[k]}生肖號碼對照及歷史統計，查看所屬號碼、第五代攪珠機樣本最近10／20／50期命中次數、特別號出現紀錄與命中率計算方法。`,`<section class="hero card"><div class="hero-kicker">生肖数据库</div><h1>${CN[k]}生肖</h1><p>${nums.map(n=>'<a class="hero-number" href="/marksix-analyzer/number/'+String(n).padStart(2,'0')+'/">'+String(n).padStart(2,'0')+'</a>').join(' · ')}</p></section><div class="metric-grid"><div class="metric card"><span>累计命中</span><strong>${hits.length}/${fifth.length}</strong></div><div class="metric card"><span>最近10期</span><strong>${r}/${Math.min(10,fifth.length)}</strong></div></div><div class="card explanation"><h2>最近20期命中与计算方法</h2><p>最近${Math.min(20,fifth.length)}期，${CN[k]}生肖命中${fifth.slice(-20).filter(d=>nums.some(n=>d.main.includes(n)||d.special===n)).length}期。同期开奖出现多个该生肖号码，也只计命中1期。</p><p>本页采用2026年生肖与号码映射；其他农历年份的映射可能不同，不能直接套用。历史命中不代表下一期概率提高。</p><p><a href="/marksix-analyzer/zodiac/">12生肖目录</a> · <a href="/marksix-analyzer/draw/">核对开奖</a></p></div>`))}
await put('special/index.html',shell('香港六合彩特別號歷史統計｜01–49次數及近50期分布','香港六合彩特別號歷史統計：查閱01–49號在第五代攪珠機時期的出現次數、近20與50期的特別號分布，以及觀察池預測與事前存檔的統計方法。',`<section class="hero card"><div class="hero-kicker">独立统计</div><h1>特别号数据库</h1><p>每期1个特别号，与6个正选分开统计。</p></section>${await nextSpecialForecastHtml()}${await specialRecentTenHtml()}<div class="card explanation"><h3>01–49特别号累计次数</h3><p>${Array.from({length:49},(_,i)=>{const n=i+1;return String(n).padStart(2,'0')+'：'+fifth.filter(d=>d.special===n).length+'次'}).join('<br>')}</p></div>`));
await put('machine/5th-gen/index.html',shell('第五代搅珠机数据｜六合彩数据中心','香港六合彩第五代攪珠機歷史資料專題：查看2026年5月5日起的開獎樣本、最近期號、正選與特別號頻率，並比較第四代與第五代時期的數據變化及研究局限。',`<section class="hero card"><div class="hero-kicker">机器专题</div><h1>第五代搅珠机</h1><p>自2026-05-05（26/047）起独立统计。</p></section><div class="metric-grid"><div class="metric card"><span>当前样本</span><strong>${fifth.length}期</strong></div><div class="metric card"><span>最新期号</span><strong>${fifth.at(-1)?.issue}</strong></div></div><div class="card explanation"><h3>统计原则</h3><p>正选、特别号与生肖分别统计；历史异常仅描述样本，不证明机器偏差，也不代表未来概率。</p></div>`));
await put('methodology/index.html',shell("统计方法与数据来源｜六合彩数据中心","解释六合彩开奖结果、生肖、号码和特别号的历史统计口径、来源和模型局限。","<section class=\"hero card\"><div class=\"hero-kicker\">方法与来源</div><h1>统计方法与数据来源</h1><p>理解开奖记录、生肖命中率与特别号统计的计算方式。</p></section>\n<div class=\"card explanation\"><h2>数据来自哪里？</h2><p>主要依据<a href=\"https://bet.hkjc.com/ch/marksix/results\" rel=\"nofollow noopener noreferrer\">香港赛马会正式开奖结果</a>。如有差异，以官方正式资料为准。每期记录6个正选号码与1个特别号，页面按大小排序不代表出球顺序。</p></div>\n<div class=\"card explanation\"><h2>号码历史次数怎么计算？</h2><p>第五代搅珠机数据从2026年5月5日起独立统计。每期6个正选号码分别计1次正选出现，特别号单独计1次，不将两种次数混合。最近20期是从最新20期开奖结果中计算。</p><p>历史频率不会改变下一次公平抽取时各号码的客观概率。</p></div>\n<div class=\"card explanation\"><h2>生肖命中率怎么计算？</h2><p>生肖号码对照采用2026年适用映射。同期开奖的7个号码里，只要有至少1个属于指定生肖，即计命中1期；即使多个号码属于该生肖，也不能在同一期重复计数。命中率＝命中期数 ÷ 样本期数。</p><p>生肖号码会随农历年份变动，不能直接将2026年的对应关系套用于全部历史年份。</p></div>\n<div class=\"card explanation\"><h2>特别号历史统计等于预测吗？</h2><p>不等于。特别号统计描述已经发生的结果。观察池为事前模拟排名，只在开奖前已存档的预测才纳入开奖后命中验证，未存档的历史期数不会补造。</p><p>在公平开奖假设下，指定一个号码成为特别号的理论概率为1/49。近期出现次数或遗漏并不能保证未来命中。</p></div>\n<div class=\"card explanation\"><h2>机器更换对比能说明什么？</h2><p>换机前后等量样本的频率差异只描述历史数据，不是逐台机器的严格对照实验，也不证明未来概率会偏离理论值。</p><p><a href=\"/marksix-analyzer/machine/compare/\">查看换机前后统计</a> · <a href=\"/marksix-analyzer/draw/\">查阅开奖记录</a> · <a href=\"/marksix-analyzer/special/\">特别号历史次数</a></p></div>"));
const base=canonicalBase;
const portalPaths=await generatePortal(h,put,shell);
await generateComparison(h,put,shell);
const urls=['/machine/compare/','/',...portalPaths,...fifth.map(d=>'/draw/'+d.issue.replace('/','-')+'/'),...Array.from({length:49},(_,i)=>'/number/'+String(i+1).padStart(2,'0')+'/'),...Object.keys(Z).map(k=>'/zodiac/'+k+'/'),'/special/','/machine/5th-gen/','/methodology/'];
const latestContentDate=fifth.at(-1)?.date||h.draws[0]?.date;
const urlsUnique=[...new Set(urls)];
const sitemapEntry=path=>{
 let modified=latestContentDate;
 const match=path.match(/^\/draw\/(\d{2})-(\d{3})\/$/);
 if(match)modified=fifth.find(d=>d.issue===match[1]+'/'+match[2])?.date;
 const archive=path.match(/^\/archive\/(\d{4})\/$/);
 if(archive)modified=h.draws.filter(d=>d.date.startsWith(archive[1])).sort((a,b)=>b.date.localeCompare(a.date))[0]?.date;
 return '<url><loc>'+base+path+'</loc>'+(modified?'<lastmod>'+modified+'</lastmod>':'')+'</url>';
};
await writeFile(new URL('sitemap.xml',root),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urlsUnique.map(sitemapEntry).join('\n')+'\n</urlset>\n');
await writeFile(new URL('robots.txt',root),`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
const homeURL=new URL('index.html',root);let home=await readFile(homeURL,'utf8');home=home.replaceAll('href="/marksix-analyzer/','href="./').replace(/<link rel="canonical" href="[^"]*"\s*\/>/,'<link rel="canonical" href="'+canonicalBase+'/" />');const nextForecast=await nextSpecialForecastHtml('specialNextForecastCard');
const fallbackReview=await specialRecentTenHtml('specialPredictionRecent10Fallback');
home=home.replace(/<!-- special-next-forecast:start -->[\s\S]*?<!-- special-next-forecast:end -->/g,'');
home=home.replace(/<!-- special-review-fallback:start -->[\s\S]*?<!-- special-review-fallback:end -->/g,'');
// Place the review directly below the "特別號分析" title, not after the
// lengthy legacy rankings. It must remain visible without loading JavaScript.
const specialAnchor='<section id="special" class="page"><div class="page-title"><button class="back">‹</button><div><h2>特別號分析</h2><p>每期1個特別號，理論單號概率 1/49</p></div></div>';
if(!home.includes(specialAnchor))throw Error('Cannot locate homepage special heading to publish review');
home=home.replace(specialAnchor,specialAnchor+'<!-- special-next-forecast:start -->'+nextForecast.replaceAll('/marksix-analyzer/','./')+'<!-- special-next-forecast:end -->'+'<!-- special-review-fallback:start -->'+fallbackReview.replaceAll('/marksix-analyzer/','./')+'<!-- special-review-fallback:end -->');
home=toTraditional(home.replace('<html lang="zh-Hant">','<html lang="zh-Hant">'));
 await writeFile(homeURL,home);
const recoveryRoot=domain?'/':'/marksix-analyzer/';await writeFile(new URL('404.html',root),'<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>页面未找到｜六合彩数据中心</title><link rel="stylesheet" href="'+recoveryRoot+'styles.css?v=3.1.1"></head><body><main class="app-shell"><section class="card explanation"><h1>页面未找到</h1><p>这个地址可能已变更，请从数据中心重新选择。</p><p><a href="'+recoveryRoot+'">返回数据中心</a> · <a href="'+recoveryRoot+'draw/">开奖记录</a></p></section></main></body></html>');
console.log(`Generated V2.0 SEO pages: ${urls.length}`);
