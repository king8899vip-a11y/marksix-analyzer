import schedule from '../schedule.js';
import {updateNextDraw} from './update-next-draw.mjs';
import { pathToFileURL } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const ENDPOINT = 'https://info.cld.hkjc.com/graphql/base/';

function fail(message) { throw new Error(message); }

export function validateDraw(row) {
  if (!row || row.status !== 'Result') return null;
  const main = row.drawResult?.drawnNo;
  const special = row.drawResult?.xDrawnNo;
  if (!Array.isArray(main) || main.length !== 6) fail('HKJC returned invalid main numbers');
  const seven = [...main, special];
  if (!seven.every(n => Number.isInteger(n) && n >= 1 && n <= 49)) fail('HKJC returned number outside 1-49');
  if (new Set(seven).size !== 7) fail('HKJC returned duplicate numbers');
  const year = String(row.year ?? '');
  const no = Number(row.no);
  const date = String(row.drawDate ?? '').slice(0, 10);
  if (!/^\d{4}$/.test(year) || !Number.isInteger(no) || no < 1 || no > 999) fail('HKJC returned invalid issue');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date || date>new Date().toISOString().slice(0,10) || !date.startsWith(year)) fail('HKJC returned invalid date');
  return {
    issue: `${year.slice(-2)}/${String(no).padStart(3,'0')}`,
    date,
    main: [...main].sort((a,b)=>a-b),
    special
  };
}

async function fetchOfficial() {
  const request = JSON.parse(await readFile(new URL('scripts/hkjc-request.json', root), 'utf8'));
  let lastError;
  for (let attempt=1; attempt<=4; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method:'POST',
        headers:{
          'content-type':'application/json',
          'accept':'application/json',
          'origin':'https://bet.hkjc.com',
          'referer':'https://bet.hkjc.com/',
          'user-agent':'Mozilla/5.0'
        },
        body:JSON.stringify(request),
        signal:AbortSignal.timeout(20000)
      });
      if (!res.ok) fail(`HKJC HTTP ${res.status}`);
      const json = await res.json();
      if (json.errors?.length) fail(`HKJC GraphQL: ${JSON.stringify(json.errors)}`);
      const rows = json.data?.lotteryDraws;
      if (!Array.isArray(rows)) fail('HKJC response missing lotteryDraws');
      const draws = rows.map(validateDraw).filter(Boolean);
      if (!draws.length) fail('HKJC returned no completed draws');
      return draws;
    } catch (e) {
      lastError=e;
      console.error(`Attempt ${attempt} failed: ${e.message}`);
      if (attempt<4) await new Promise(r=>setTimeout(r,2000*attempt));
    }
  }
  throw lastError;
}

async function main() {
  const historyUrl = new URL('data/history.json', root);
  const snapshotUrl = new URL('data/snapshot.json', root);
  const oldHistory = JSON.parse(await readFile(historyUrl,'utf8'));
  const snapshot = JSON.parse(await readFile(snapshotUrl,'utf8'));
  // A completed HTTP request with last draw's old data is NOT a successful post-draw refresh.
  // From 21:45 HK time, require the scheduled issue to appear in the official result set.
  // Never fabricate a draw or unlock/recompute a prediction based on unconfirmed results.
  const hkParts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{
    timeZone:'Asia/Hong_Kong',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(new Date()).map(p=>[p.type,p.value]));
  const hkDate=hkParts.year+'-'+hkParts.month+'-'+hkParts.day;
  const hkTime=hkParts.hour+':'+hkParts.minute;
  const pending=oldHistory.nextDraw;
  const due=pending?.issue&&pending?.date
    &&(hkDate>pending.date||(hkDate===pending.date&&hkTime>='21:45'));
  let fetched;
  for(let retry=0;retry<5;retry++){
    fetched=await fetchOfficial();
    const latestOfficial=[...fetched].sort((a,b)=>b.issue.localeCompare(a.issue))[0];
    if(!due||latestOfficial.issue>=pending.issue)break;
    console.warn('OFFICIAL_RESULT_PENDING',JSON.stringify({
      expectedIssue:pending.issue,latestOfficialIssue:latestOfficial.issue,
      retry:retry+1,of:5,hkDate,hkTime
    }));
    if(retry<4)await new Promise(resolve=>setTimeout(resolve,15000));
    else fail('OFFICIAL_RESULT_STALE: official source has not published scheduled '+pending.issue+'; refusing to mark old result as updated');
  }


  fetched.sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue));
  if(new Set(fetched.map(d=>d.issue)).size!==fetched.length) fail('Duplicate official issue');
  if(oldHistory.draws?.[0] && fetched[0].date<oldHistory.draws[0].date) fail('Official source regressed');
  const merged = new Map((oldHistory.draws || []).map(d=>[d.issue,d]));
  for (const d of fetched) merged.set(d.issue,d);
  const draws=[...merged.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.issue.localeCompare(a.issue));

  if (!draws.length) fail('Merged history is empty');
  if (oldHistory.draws?.[0] && draws[0].date < oldHistory.draws[0].date) fail('Official source regressed');

  const checkedAt=new Date().toISOString();
  let nextDraw=await updateNextDraw(draws[0]);
  if(!nextDraw.issue&&schedule.forecastTarget(oldHistory,draws[0]))nextDraw=oldHistory.nextDraw;
  const source='香港赛马会';
  const sourceUrl='https://bet.hkjc.com/ch/marksix/results';

  await writeFile(historyUrl, JSON.stringify({...oldHistory,source,sourceUrl,checkedAt,nextDraw,draws},null,2)+'\n');
  snapshot.latest=draws[0];
  snapshot.nextDraw=nextDraw;
  snapshot.checkedAt=checkedAt;
  snapshot.source=source;
  snapshot.sourceUrl=sourceUrl;
  await writeFile(snapshotUrl,JSON.stringify(snapshot,null,2)+'\n');
  const indexUrl=new URL('index.html',root);
  const html=await readFile(indexUrl,'utf8');
  await writeFile(indexUrl,html.replace(/<p id="nextDrawSchedule"[^>]*>[\s\S]*?<\/p>/,'<p id="nextDrawSchedule" class="next-draw-schedule">'+schedule.text(nextDraw,draws[0])+'</p>'));
  console.log(`SUCCESS latest=${draws[0].issue} date=${draws[0].date} total=${draws.length}`);
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) main().catch(err=>{ console.error('UPDATER_FATAL:', err?.stack || err); process.exit(1); });
