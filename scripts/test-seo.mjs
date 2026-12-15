import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const homepage=await read('index.html');
const sitemap=await read('sitemap.xml');
const history=JSON.parse(await read('data/history.json'));
const latest=history.draws.filter(d=>d.issue>='26/047'&&d.issue<='26/999').sort((a,b)=>b.issue.localeCompare(a.issue))[0];
const latestPath='draw/'+latest.issue.replace('/','-')+'/index.html';
const [draw,number,zodiac,method]=await Promise.all([
  read(latestPath),read('number/07/index.html'),
  read('zodiac/monkey/index.html'),read('methodology/index.html')
]);
assert(homepage.includes('https://yjyq.com/'),'Homepage canonical domain missing');
assert(homepage.includes('href="./methodology/"'),'Homepage methodology link missing');
const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert(urls.length>=70,'Too few sitemap entries');
assert.equal(new Set(urls).size,urls.length,'Duplicate sitemap URLs');
for(const path of ['/','/methodology/','/number/07/','/zodiac/monkey/','/'+latestPath.replace('index.html','')]){
  assert(urls.includes('https://yjyq.com'+path),'Missing sitemap URL '+path);
}
assert.equal((sitemap.match(/<lastmod>/g)||[]).length,urls.length,'Missing sitemap lastmod');
for(const html of [draw,number,zodiac,method]){
  assert(html.includes('application/ld+json'),'Missing structured data');
  assert(html.includes('rel="canonical"'),'Missing canonical');
  assert(html.includes('name="description"'),'Missing SEO description');
}
assert(draw.includes(latest.issue),'Latest draw page not refreshed');
assert(draw.includes('開獎資料說明'),'Latest draw explanations missing');
assert(draw.includes('當期號碼歷史對照'),'Draw history comparison missing');
assert(number.includes('號統計說明'),'Number interpretation missing');
assert(number.includes('近10／20／50期'),'Number windows missing');
assert(zodiac.includes('最近20期命中與計算方法'),'Zodiac explanations missing');
assert(zodiac.includes('近10／20／50期'),'Zodiac windows missing');
assert(method.includes('數據')&&method.includes('來源'),'Methodology page missing content');
const special=await read('special/index.html');
const livePrediction=await read('special-prediction.js');
assert(special.includes('最近20期特別號預測命中明細'),'Special 20-draw verification heading missing');
assert(special.includes('開獎前 Top10'),'Archived forecast snapshot details missing');
assert.equal((special.match(/class="forecast-row"/g)||[]).length,Math.min(20,history.draws.filter(x=>x.issue>='26/047'&&x.issue<='26/999').length),'One verification detail per recent draw expected');
assert(special.includes('無事前存檔')||special.includes('未命中 Top10'),'Missing or losing forecasts must be represented');
assert(special.includes('查看原始存檔'),'Immutable prediction source link missing');
assert(livePrediction.includes('forecast-verify-list'),'Client dashboard detail list missing');
assert(homepage.includes('special-prediction.js?v=1.0.5'),'Stale client prediction script reference');
assert(homepage.includes('香港六合彩最新開獎結果'),'Homepage latest-draw H1 missing');
assert(homepage.includes('lang="zh-Hant"'),'Homepage Traditional Chinese locale missing');
assert(homepage.includes('font-accessibility.css?v=1.0.4'),'Homepage responsive typography missing');
assert(!homepage.includes('font-controls.js'),'Removed extra A button is still referenced');
for(const html of [draw,number,zodiac,method]){
 assert(html.includes('lang="zh-Hant"'),'Traditional Chinese page language missing');
 assert(html.includes('locale-zh-hant.js'),'Runtime locale localization missing');
}
console.log('SEO publishing checks PASS, entries='+urls.length+', latest='+latest.issue);
