import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const from=app.indexOf('// The official stream can publish a draw');
const to=app.indexOf('async function refreshResults(){',from);
assert(from>=0&&to>from,'Synchronized publication logic missing');
const body=app.slice(from,to);
const older='26/133',newer='26/134';
function mock(issued='26/133',status='ready'){
 const oldHtml='<section id="specialNextForecastCard">第 '+issued+' 期<div class="forecast-review-top-summary"></div></section>';
 const newHtml='<section id="specialNextForecastCard">第 '+newer+' 期<div class="forecast-review-top-summary"></div></section>';
 const drawHistory={draws:[{issue:older,date:'2026-12-17',special:43}]};
 const next={targetIssue:newer,sourceThroughIssue:older,top10:Array.from({length:10},(_,i)=>({number:i+1}))};
 const summary={latestResultIssue:older,current:next};
 let relocated=null;
 const sandbox={
  Date,Set,URL,encodeURIComponent,
  document:{querySelector:q=>q.includes('specialNextForecastCard')?{textContent:'第 '+issued+' 期'}:q==='.page.active'?{id:'special'}:null},
  window:{location:{href:'https://yjyq.com/#special',replace:url=>{relocated=url}}},
  fetch:async url=>{
   if(url.includes('data/history.json'))return {ok:true,json:async()=>drawHistory};
   if(url.includes('data/predictions/summary.json'))return {ok:true,json:async()=>status==='stale'?{...summary,latestResultIssue:'26/132'}:summary};
   if(url.includes('syncProbe'))return {ok:true,text:async()=>status==='partial'?oldHtml:newHtml};
   throw Error('Unexpected '+url);
  }
 };
 vm.createContext(sandbox);
 vm.runInContext(body,sandbox);
 return {sandbox,relocated:()=>relocated};
}
let m=mock();
let bundle=await vm.runInContext("synchronizedDrawAndPrediction('26/133')",m.sandbox);
assert(bundle&&bundle.next.targetIssue===newer,'Matched result, forecast and HTML should be accepted');
assert.equal(vm.runInContext('activateSynchronizedPage',m.sandbox)(bundle),true);
assert.match(m.relocated(),/draw-sync=26-133/);
assert.match(m.relocated(),/#special$/,'Current page should survive refresh');
m=mock(older,'stale');
assert.equal(await vm.runInContext("synchronizedDrawAndPrediction('26/133')",m.sandbox),null,'Mismatch must not advance');
m=mock(older,'partial');
assert.equal(await vm.runInContext("synchronizedDrawAndPrediction('26/133')",m.sandbox),null,'Missing updated HTML must not advance');
assert.match(app,/if\s*\(!paired\)\s*\{[\s\S]*?暫保留上一個完整版本/,'Pending status missing');
assert.match(app,/if\s*\(!bundle\)return;/,'History refresh should also guard mismatch');
console.log('Draw/prediction atomic display tests PASS: matched publish, stale JSON, partial HTML, panel preservation');
