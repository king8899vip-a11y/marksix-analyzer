import schedule from '../schedule.js';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const history=JSON.parse(await readFile('data/history.json','utf8'));
const draws=history.draws.filter(x=>x.date>='2026-05-05').sort((a,b)=>a.issue.localeCompare(b.issue));
if(draws.length<20)throw Error('Insufficient history');
const latest=draws.at(-1);
const next=schedule.forecastTarget(history,latest);
const file=next?'data/predictions/special-'+next.replace('/','-')+'.json':null;
const Z={马:[1,13,25,37,49],蛇:[2,14,26,38],龙:[3,15,27,39],兔:[4,16,28,40],虎:[5,17,29,41],牛:[6,18,30,42],鼠:[7,19,31,43],猪:[8,20,32,44],狗:[9,21,33,45],鸡:[10,22,34,46],猴:[11,23,35,47],羊:[12,24,36,48]};
const z=Object.entries(Z).map(([name,nums])=>{const sample=draws.slice(-20),n=sample.length,hits=sample.filter(d=>nums.some(x=>[...d.main,d.special].includes(x))).length,recent=sample.slice(-10).filter(d=>nums.some(x=>[...d.main,d.special].includes(x))).length,rate=hits/n*100,roi=((hits*(name==='马'?.8:1.08)-(n-hits))/n)*100;return{name,score:rate*.4+Math.max(0,Math.min(100,50+roi*2))*.25+recent*10*.1+Math.max(0,100-Math.abs(recent*10-rate)*2)*.05}}).sort((a,b)=>b.score-a.score);
const scores=Array.from({length:49},(_,i)=>{const n=i+1,idx=[];draws.forEach((d,j)=>{if(d.special===n)idx.push(j)});const count=idx.length,gap=count?draws.length-1-idx.at(-1):null,recent5=draws.slice(-5).filter(d=>d.special===n).length,recent10=draws.slice(-10).filter(d=>d.special===n).length,recent20=draws.slice(-20).filter(d=>d.special===n).length,intervals=idx.slice(1).map((v,k)=>v-idx[k]),avgGap=intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:49,cycleFit=Math.max(0,1-Math.abs(gap-avgGap)/Math.max(avgGap,1)),main20=draws.slice(-20).filter(d=>d.main.includes(n)).length,zodiac=Object.keys(Z).find(k=>Z[k].includes(n)),zRank=z.findIndex(x=>x.name===zodiac);const score=Math.min(15,recent5*4+recent10*3+recent20)+ (count?Math.min(10,(gap||0)*.3):0)+cycleFit*12+Math.min(12,count*3)+Math.min(10,main20*1.5)+Math.max(0,7-zRank*.55);return{number:n,score:Number(score.toFixed(3)),gap}}).sort((a,b)=>b.score-a.score||((b.gap||0)-(a.gap||0))||a.number-b.number);
await mkdir('data/predictions',{recursive:true});
if(file&&Date.now()<Date.parse(history.nextDraw.date+'T13:30:00Z'))try{await readFile(file,'utf8');console.log('PREDICTION_ALREADY_LOCKED',file)}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(file,JSON.stringify({model:'special-v2',targetIssue:next,sourceThroughIssue:latest.issue,generatedAt:new Date().toISOString(),top10:scores.slice(0,10).map((x,i)=>({rank:i+1,number:x.number,score:x.score})),status:'locked-before-result'},null,2)+'\n');console.log('PREDICTION_LOCKED',file)}

// Publish a read-only dashboard view from immutable per-issue prediction files.
// Past predictions are never regenerated and missing archives are never backfilled.
const {readdir}=await import('node:fs/promises');
const entries=(await readdir('data/predictions')).filter(n=>/^special-\d{2}-\d{3}\.json$/.test(n));
const byIssue=new Map(history.draws.map(d=>[d.issue,d]));
const records=[];
for(const name of entries){
  const item=JSON.parse(await readFile('data/predictions/'+name,'utf8'));
  if(!/^\d{2}\/\d{3}$/.test(item.targetIssue)||!Array.isArray(item.top10)||item.top10.length!==10)continue;
  if(new Set(item.top10.map(x=>x.number)).size!==10||item.top10.some(x=>!Number.isInteger(x.number)||x.number<1||x.number>49))continue;
  const actual=byIssue.get(item.targetIssue);
  if(actual&&(!Number.isFinite(Date.parse(item.generatedAt))||Date.parse(item.generatedAt)>=Date.parse(actual.date+'T13:30:00Z')||item.sourceThroughIssue>=item.targetIssue))continue;
  records.push({
    targetIssue:item.targetIssue,sourceThroughIssue:item.sourceThroughIssue,
    generatedAt:item.generatedAt,model:item.model,
    top10:item.top10,actualSpecial:actual?.special??null,
    hitRank:actual?item.top10.findIndex(x=>x.number===actual.special)+1||null:null
  });
}
records.sort((a,b)=>b.targetIssue.localeCompare(a.targetIssue));
const valid=records.filter(x=>x.actualSpecial!==null);
const recent=valid.slice(0,20);
const coverage={};
for(const k of [1,3,6,10]){
 const hits=recent.filter(x=>x.hitRank!==null&&x.hitRank<=k).length;
 coverage[k]={hits,total:recent.length,rate:recent.length?Math.round(hits/recent.length*10000)/100:null};
}
const current=records.find(x=>x.targetIssue===next&&x.sourceThroughIssue===latest.issue&&x.actualSpecial===null&&Date.parse(x.generatedAt)<Date.parse(history.nextDraw.date+'T13:30:00Z'))||null;
await writeFile('data/predictions/summary.json',JSON.stringify({
 generatedAt:new Date().toISOString(),latestResultIssue:latest.issue,nextTargetIssue:next,
 current,previous:valid.find(x=>x.targetIssue===latest.issue)||null,recent20:coverage,
 verifiedHistory:valid.slice(0,20),archivedCount:records.length,
 note:'仅纳入已留档的逐期预测；无预测档案的历史期数不补造记录。'
},null,2)+'\n');
console.log('PREDICTION_SUMMARY',current?.targetIssue||'missing',valid.length);
