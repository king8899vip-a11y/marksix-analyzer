import schedule from '../schedule.js';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const homepage=await read('index.html');
const sitemap=await read('sitemap.xml');
const history=JSON.parse(await read('data/history.json'));
const latest=history.draws.filter(d=>d.date>='2026-05-05').sort((a,b)=>b.issue.localeCompare(a.issue))[0];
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
const forecastScript=await read('special-prediction.js');
assert(forecastScript.includes('review-ten'),'Collapsible last-ten forecast history missing');
assert(forecastScript.includes('sourceThroughIssue<x.targetIssue'),'Pre-draw verification criterion missing');
assert(forecastScript.includes('原始預測檔案'),'Forecast archive verification links missing');
assert(forecastScript.includes('forecast-review-standalone'),'Ten-draw review must be a standalone visible entry');
assert(forecastScript.includes('reviewWasOpen'),'Ten-draw review should remain expanded during data refresh');
assert(forecastScript.includes('fold-special-history'),'Twenty-draw metrics need their own in-place disclosure');
const specialPage=await read('special/index.html');

const expectedNextIssue=schedule.forecastTarget(history,latest);
const summary=JSON.parse(await read('data/predictions/summary.json'));
assert.equal(summary.latestResultIssue,latest.issue);
assert.equal(summary.nextTargetIssue,expectedNextIssue);
if(summary.current){
const nextArchive=JSON.parse(await read('data/predictions/special-'+expectedNextIssue.replace('/','-')+'.json'));
assert.equal(nextArchive.targetIssue,expectedNextIssue,'Forecast target must match next issue');
assert.equal(nextArchive.sourceThroughIssue,latest.issue,'Forecast must be based on latest confirmed issue');
assert.equal(nextArchive.top10.length,10,'Forecast should contain exactly 10 candidates');
for(const [html,name] of [[homepage,'homepage'],[specialPage,'standalone special']]){
 assert(html.includes('special-next-forecast'),name+' missing visible next-draw forecast');
 assert(html.includes('第 '+expectedNextIssue+' 期'),name+' missing expected next issue');
 assert.equal((html.match(/class="special-next-ball"/g)||[]).length,10,name+' must have exactly 10 forecast number cards');
 assert(html.indexOf('special-next-forecast')<html.indexOf('forecast-review-top-summary'),name+' forecast must be before historical results');
 assert(html.includes('special-'+expectedNextIssue.replace('/','-')+'.json'),name+' missing locked prediction archive');
 assert(html.includes('styles.css?v=3.3.1'),name+' should load updated forecast stylesheet');
}

}else{
 for(const html of [homepage,specialPage])assert(html.includes('下一期開獎前預測檔案尚未完成鎖定'),'Missing pending forecast status');
}
assert(homepage.includes('id="specialPredictionRecent10Fallback"'),'Static ten-period review fallback missing from homepage');
assert(homepage.includes('最近10期預測回顧'),'Approved ten-period card heading missing from homepage');
assert(homepage.indexOf('最近10期預測回顧')<homepage.indexOf('特別號觀察池（舊版統計'),'Approved review must precede legacy ranking');
assert(specialPage.includes('最近10期預測回顧'),'Approved review missing from standalone special page');
assert(specialPage.includes('forecast-review-balls'),'Standalone special page missing expandable 5-column ranked number grids');
assert(specialPage.indexOf('最近10期預測回顧')<specialPage.indexOf('01–49特別號累計次數'),'Review should appear above number table');
assert(forecastScript.includes('staticFallback.hidden=false'),'Static review must remain visible regardless of JSON state');
assert(forecastScript.includes('alreadyShowingNext'),'Client must not duplicate locked next-issue forecast');
for(const [html,name] of [[homepage,'homepage'],[specialPage,'standalone special']]){
 assert(html.includes('forecast-review-top-summary'),name+' 20-period stats panel missing');
 assert(html.includes('forecast-review-top-grid'),name+' 4-column stats grid missing');
 assert(html.includes('forecast-review-accordion'),name+' 10-period expanded disclosure missing');
 assert(html.includes('forecast-review-metrics'),name+' 3-value metrics card missing');
 assert.equal((html.match(/class="forecast-review-item(?: forecast-review-missing)?"/g)||[]).length,10,name+' must have exactly 10 individual tappable forecasts');
 assert(html.includes('forecast-review-result hit'),name+' should highlight hit ranks in red');
}
const approvedStyles=await read('styles.css');
assert(approvedStyles.includes('.forecast-review-top-grid'),'Approved scorecard styling missing');
assert(approvedStyles.includes('.forecast-review-item'),'Approved period card styling missing');
assert(homepage.includes('styles.css?v=3.3.1'),'Stylesheet cache version stale');
assert(specialPage.includes('styles.css?v=3.3.1'),'Standalone stylesheet cache version stale');
const compactScript=await read('compact-ui.js');
assert(!compactScript.includes('fold(stat,'),'Compact script must never move live special stats outside their dynamic root');
assert(homepage.includes('special-prediction.js?v=1.1.2'),'Last-ten script cache-bust missing');
assert(homepage.includes('compact-ui.js?v=1.0.8'),'Compact layout script cache-bust missing');
assert(homepage.includes('香港六合彩最新開獎結果'),'Homepage latest-draw H1 missing');
assert(homepage.includes('lang="zh-Hant"'),'Homepage Traditional Chinese locale missing');
assert(homepage.includes('font-accessibility.css?v=1.0.4'),'Homepage responsive typography missing');
assert(!homepage.includes('font-controls.js'),'Removed extra A button is still referenced');
for(const html of [draw,number,zodiac,method]){
 assert(html.includes('lang="zh-Hant"'),'Traditional Chinese page language missing');
 assert(html.includes('locale-zh-hant.js'),'Runtime locale localization missing');
}
console.log('SEO publishing checks PASS, entries='+urls.length+', latest='+latest.issue);

// The original 26/138 archive was created for the next completed draw, 27/001.
// Preserve the evidence and verify it once under the official result issue.
const {normalizeArchive}=await import('./prediction-archives.mjs');
const originalRollover=JSON.parse(await read('data/predictions/special-26-138.json'));
const mapped=normalizeArchive(originalRollover,history.draws,new Set(['26/138']));
assert.equal(originalRollover.targetIssue,'26/138');
assert.equal(mapped.targetIssue,'27/001');
assert.equal(mapped.originalTargetIssue,'26/138');
assert.deepEqual(mapped.top10,originalRollover.top10);
assert.equal(mapped.generatedAt,originalRollover.generatedAt);
assert.equal(normalizeArchive({...originalRollover,generatedAt:'2027-01-02T13:31:00Z'},history.draws,new Set(['26/138'])),null);
assert.equal(normalizeArchive(originalRollover,history.draws,new Set(['26/138','27/001'])).targetIssue,'26/138');
const rolloverRecord=summary.verifiedHistory.find(r=>r.targetIssue==='27/001');
if(history.draws.slice(0,20).some(r=>r.issue==='27/001')){
 assert(rolloverRecord,'Rollover must count in verified results');
 assert.equal(rolloverRecord.originalTargetIssue,'26/138');
 assert.equal(rolloverRecord.actualSpecial,history.draws.find(r=>r.issue==='27/001').special);
 assert.deepEqual(rolloverRecord.top10,originalRollover.top10);
 assert.equal(summary.verifiedHistory.filter(r=>r.targetIssue==='27/001').length,1);
 assert(!summary.verifiedHistory.some(r=>r.targetIssue==='26/138'));
}
if(history.draws.slice(0,10).some(r=>r.issue==='27/001')){
 for(const html of [homepage,specialPage]){
  assert(html.includes('原標 26/138'),'Original issue label missing');
  assert(html.includes('special-26-138.json'),'Original archive link missing');
 }
}
console.log('Rollover archive provenance, no backfill, and no double-count PASS');
