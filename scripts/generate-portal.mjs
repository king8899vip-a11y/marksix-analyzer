import {readFile,writeFile} from 'node:fs/promises';
const base='/marksix-analyzer/';
const names={horse:'马',snake:'蛇',dragon:'龙',rabbit:'兔',tiger:'虎',ox:'牛',mouse:'鼠',pig:'猪',dog:'狗',rooster:'鸡',monkey:'猴',goat:'羊'};
const item=(href,title,note='')=>`<a class="card catalog-item" href="${base}${href}"><b>${title}</b><small>${note}</small></a>`;
const hero=(title,description)=>`<section class="hero card"><div class="hero-kicker">资料导航</div><h1>${title}</h1><p>${description}</p></section>`;
export async function generatePortal(h,put,shell){
 const draws=[...h.draws].sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue));
 const years=[...new Set(draws.map(d=>d.date.slice(0,4)))];
 const fifth=d=>d.issue>='26/047'&&d.issue<='26/999';
 const href=d=>fifth(d)?`draw/${d.issue.replace('/','-')}/`:`archive/${d.date.slice(0,4)}/#draw-${d.issue.replace('/','-')}`;
 const record=d=>`<article class="archive-row" id="draw-${d.issue.replace('/','-')}"><b>${fifth(d)?`<a href="${base}${href(d)}">${d.issue} 期</a>`:`${d.issue} 期`}</b><time datetime="${d.date}">${d.date}</time><p>正选：${d.main.map(n=>String(n).padStart(2,'0')).join(' · ')}<br>特别号：<b>${String(d.special).padStart(2,'0')}</b></p></article>`;
 await put('draw/index.html',shell('开奖记录导航｜六合彩数据中心','香港六合彩各期開獎結果與歷年紀錄索引，提供按年份、期號及日期查詢的正選與特別號資料，連結至獨立的歷史資料頁面，並列出最新20期號碼與各年度完整紀錄，便於按需核對。',hero('开奖记录','按期号查看最新记录，按年份浏览完整历史资料。')+`<p class="portal-note">数据来源：香港赛马会。共 ${draws.length.toLocaleString('zh-CN')} 期；最新 ${draws[0].issue}（${draws[0].date}）。</p><h2>历年开奖记录</h2><div class="catalog-grid">${years.map(y=>item(`archive/${y}/`,`${y} 年`,`${draws.filter(d=>d.date.startsWith(y)).length} 期记录`)).join('')}</div><h2>最近 20 期</h2><div class="card">${draws.slice(0,20).map(record).join('')}</div>`));
 for(const y of years){const rows=draws.filter(d=>d.date.startsWith(y));await put(`archive/${y}/index.html`,shell(`${y} 年开奖记录｜六合彩数据中心`,`${y}年香港六合彩完整歷史開獎紀錄，共${rows.length}期，按日期及期號查詢每期6個正選號碼、1個特別號與原始數據。支援切換其他年份，方便核對不同時期的真實開獎結果。`,hero(`${y} 年开奖记录`,`${rows.length} 期 · 由新到旧`)+`<p><a href="${base}draw/">查看其他年份</a></p><div class="card">${rows.map(record).join('')}</div>`))}
 const numberItems=Array.from({length:49},(_,i)=>{const n=String(i+1).padStart(2,'0');return item(`number/${n}/`,`${n} 号`,'正选与特别号历史次数')}).join('');
 await put('number/index.html',shell('49 号码资料导航｜六合彩数据中心','香港六合彩01–49號碼歷史資料總覽，分開查看第五代攪珠機時期正選及特別號出現次數、近10／20／50期統計與各號碼所屬生肖，並可核對最近出現的開獎日期和相關期號。',hero('号码资料','选择 01–49 号码，查看其历史记录。')+`<div class="catalog-grid">${numberItems}</div>`));
 const zodiacItems=Object.entries(names).map(([slug,name])=>item(`zodiac/${slug}/`,`${name} 生肖`,'号码对照与历史命中统计')).join('');
 await put('zodiac/index.html',shell('12 生肖资料导航｜六合彩数据中心','2026年香港六合彩12生肖號碼對照與歷史統計目錄，查看馬、蛇、龍、兔、虎、牛、鼠、豬、狗、雞、猴、羊各生肖近期命中期數及計算方法，並了解跨年度生肖映射的限制。',hero('生肖资料','选择生肖，查看号码对照及历史统计。')+`<p class="portal-note">号码对照采用本站 2026 年映射；统计页使用第五代样本，不将该映射套用到全部历史年份。</p><div class="catalog-grid">${zodiacItems}</div>`));
 await put('search/index.html',shell('搜索资料｜六合彩数据中心','搜尋香港六合彩歷史開獎紀錄、01–49號碼、生肖、特別號及日期資料，支援期號和年份查詢，也可直接進入熱門統計與歷年資料頁面，提供常見查詢示例及使用說明，方便快速找到原始紀錄。',hero('搜索资料','号码、生肖、期号、日期、年份都能查。')+`<form class="portal-search card" action="" method="get" role="search"><label for="searchQuery">输入要找的资料</label><div><input id="searchQuery" name="q" type="search" maxlength="40" placeholder="例如 07、鼠、26/108、2026-10-10" required><button class="primary">查找</button></div></form><p id="searchStatus" role="status">输入关键词开始查找。</p><ul id="searchResults" class="search-results"></ul><noscript><p>搜索需要启用 JavaScript；也可直接浏览下面的分类。</p></noscript><div class="card explanation"><h2>如何查找開獎資料？</h2><p>輸入完整期號（例如26/129）、日期（例如2026-12-08）、01–49中的號碼或生肖名稱，按「查找」即可搜尋網站已收錄的歷史記錄。</p><p>如需查核近期開獎與歷年資料，建議先從開獎紀錄索引選擇年份。歷史頻率僅作資料研究，不能保證未來中獎結果。</p><h3>按期號搜尋</h3><p>如果已知道開獎期號，例如26/129，可直接輸入期號查找。每期獨立頁面顯示正選號碼、特別號、日期及與前一期的簡單對照，並提供官方來源連結，方便比對。</p><h3>按號碼或生肖搜尋</h3><p>輸入07或任何01至49的兩位號碼，可找到對應號碼的歷史統計；也可輸入馬、龍、猴等生肖，查看2026年對應號碼及近期10、20、50期的統計。不同農曆年份的生肖對照可能不同，請確認資料的時間範圍。</p><h3>按年份瀏覽</h3><p>若要尋找較早的開獎資料，建議先到歷年紀錄目錄選擇年份，再依日期核對期號。請注意歷史出現次數只是已發生結果的描述，並不保證下一期出現機率。任何資料差異請以香港賽馬會正式公告為準。</p><p><a href="/marksix-analyzer/methodology/">統計方法與資料來源</a></p></div><div class="catalog-grid">${item('draw/','开奖记录')}${item('number/','号码资料')}${item('zodiac/','生肖资料')}${item('special/','特别号统计')}</div><script src="${base}search.js?v=3.1.0" defer></script>`));
 // Keep the homepage catalog useful before JavaScript or remote data is available.
 const homeUrl=new URL('../index.html',import.meta.url);let home=await readFile(homeUrl,'utf8');
 home=home.replace(/(<div id="numberHub"[^>]*>)[\s\S]*?(<\/div>)/,'$1'+Array.from({length:49},(_,i)=>{const n=String(i+1).padStart(2,'0');return `<a class="hub-num" href="./number/${n}/">${n}</a>`}).join('')+'$2');
 home=home.replace(/(<div id="zodiacHub"[^>]*>)[\s\S]*?(<\/div>)/,'$1'+Object.entries(names).map(([slug,name])=>`<a class="hub-zodiac" href="./zodiac/${slug}/">${name}</a>`).join('')+'$2');
 const latest20=draws.filter(fifth).slice(0,20);
 const zodiacs=['马','蛇','龙','兔','虎','牛','鼠','猪','狗','鸡','猴','羊'];
 const drawCell=(n,special=false)=>'<span class="recent-draw-cell'+(special?' is-special':'')+'"><span class="recent-draw-ball"'+(special?' title="特别号"':'')+'>'+String(n).padStart(2,'0')+'</span><small class="recent-draw-zodiac">'+zodiacs[(n-1)%12]+'</small></span>';
 const latestHtml='<details class="recent-draws-panel"><summary>最近20期开奖记录 <small>当前 '+latest20.length+' 期 · 点击查看号码</small></summary><div class="recent-draw-list">'+latest20.map(d=>'<a class="recent-draw-item" href="./draw/'+d.issue.replace('/','-')+'/"><span class="recent-draw-meta"><b>第'+d.issue+'期</b><time>'+d.date+'</time></span><span class="recent-draw-balls">'+d.main.map(n=>drawCell(n)).join('')+drawCell(d.special,true)+'</span></a>').join('')+'</div></details>';
 home=home.replace(/<div id="trafficHub"[^>]*>[\s\S]*?(?=\n        <div class="section-head"><h2>49号码数据库)/,'<div id="trafficHub" class="recent-draws-host">'+latestHtml+'</div>');
 // Replace the entire traffic section, including any stale closing tags, before the number directory.
 await writeFile(homeUrl,home);
 return ['/draw/','/number/','/zodiac/','/search/',...years.map(y=>`/archive/${y}/`)];
}
