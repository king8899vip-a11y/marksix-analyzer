// Explicit, auditable correction of a pre-draw issue label at year rollover.
// The immutable source archive was committed on 2026-12-27 in
// 17538a7732c03911f222cc8d020e94a91a55f321; never rewrite it or relabel other issues.
import {readFile,readdir} from 'node:fs/promises';
const ROLLOVER={original:'26/138',actual:'27/001',source:'26/137'};

export function normalizeArchive(item,draws,availableIssues){
  if(!item||!/^\d{2}\/\d{3}$/.test(item.targetIssue||'')||
    !/^\d{2}\/\d{3}$/.test(item.sourceThroughIssue||'')||
    !Array.isArray(item.top10)||item.top10.length!==10||
    new Set(item.top10.map(x=>x.number)).size!==10||
    item.top10.some(x=>!Number.isInteger(x.number)||x.number<1||x.number>49))return null;
  const sorted=[...draws].sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue));
  const byIssue=new Map(sorted.map(d=>[d.issue,d]));
  const {original,actual,source}=ROLLOVER;
  const index=sorted.findIndex(d=>d.issue===actual);
  let archive=item;
  if(item.targetIssue===original&&item.sourceThroughIssue===source&&index>=0&&
      sorted[index+1]?.issue===source&&!byIssue.has(original)&&!availableIssues.has(actual)){
    archive={...item,targetIssue:actual,originalTargetIssue:original,archiveCorrection:'calendar-year-rollover'};
  }
  const result=byIssue.get(archive.targetIssue);
  if(result&&(!Number.isFinite(Date.parse(archive.generatedAt))||
    Date.parse(archive.generatedAt)>=Date.parse(result.date+'T13:30:00Z')||
    archive.sourceThroughIssue>=archive.targetIssue))return null;
  return archive;
}
export async function readPredictionArchives(history,dir){
  const names=(await readdir(dir)).filter(n=>/^special-\d{2}-\d{3}\.json$/.test(n));
  const entries=await Promise.all(names.map(async name=>({
    name,item:JSON.parse(await readFile(new URL(name,dir),'utf8'))
  })));
  const availableIssues=new Set(entries.filter(({name,item})=>name==='special-'+item.targetIssue?.replace('/','-')+'.json').map(({item})=>item.targetIssue));
  return entries.filter(({name,item})=>name==='special-'+item.targetIssue?.replace('/','-')+'.json')
    .map(({item})=>normalizeArchive(item,history.draws,availableIssues)).filter(Boolean);
}
