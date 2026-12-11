const BASE='/admin';
const HOST='yjyq.com';
const enc=new TextEncoder();
const cookieName='__Secure-yjyq_admin';
const duration=8*3600;
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow',...headers}});
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0};
async function hmac(secret,value){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,enc.encode(value)))}
async function session(env,request){if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<16||env.ADMIN_PASSWORD.length>512)return false;const value=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);if(!value)return false;const [expires,nonce,sig]=value.split('.');if(!/^\d{10}$/.test(expires||'')||!/^[-\da-f]{36}$/.test(nonce||'')||!sig||+expires<=Math.floor(Date.now()/1000))return false;if(!eq(sig,await hmac(env.ADMIN_PASSWORD,'session:'+expires+'.'+nonce))||!env.ADMIN_DB)return false;return !!await env.ADMIN_DB.prepare('SELECT nonce FROM admin_sessions WHERE nonce=? AND expires>?').bind(nonce,Math.floor(Date.now()/1000)).first()}
const schema=[`CREATE TABLE IF NOT EXISTS admin_content (id TEXT PRIMARY KEY,kind TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,pinned INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'draft',revision INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL,published_json TEXT)`,`CREATE TABLE IF NOT EXISTS admin_audit (id TEXT PRIMARY KEY,action TEXT NOT NULL,detail TEXT NOT NULL,at TEXT NOT NULL)`,`CREATE TABLE IF NOT EXISTS admin_attempts (bucket TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL)`,`CREATE TABLE IF NOT EXISTS admin_sessions (nonce TEXT PRIMARY KEY,expires INTEGER NOT NULL)`];
async function init(db){if(!db)throw Error('管理数据库未绑定');await db.batch(schema.map(sql=>db.prepare(sql)))}
async function audit(db,action,detail){await db.prepare('INSERT INTO admin_audit VALUES(?,?,?,?)').bind(crypto.randomUUID(),action,detail,new Date().toISOString()).run()}
async function readBody(r){const raw=await r.text();if(raw.length>100000)throw Error('请求内容过长');return JSON.parse(raw)}
async function login(r,e){if(!e.ADMIN_PASSWORD||e.ADMIN_PASSWORD.length<16||e.ADMIN_PASSWORD.length>512)return json({error:'管理员尚未完成安全密码设置'},503);if(!e.ADMIN_DB)return json({error:'管理数据库未就绪'},503);await init(e.ADMIN_DB);const now=Date.now(),window=Math.floor(now/900000),ip=r.headers.get('CF-Connecting-IP')||'unknown',bucket=await hmac(e.ADMIN_PASSWORD,'attempt:'+window+':'+ip);await e.ADMIN_DB.prepare('DELETE FROM admin_attempts WHERE expires<?').bind(now).run();const limit=await e.ADMIN_DB.prepare('INSERT INTO admin_attempts VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,(window+1)*900000).first();if(limit.count>8)return json({error:'尝试次数过多，请15分钟后再试'},429);const v=await readBody(r);const entered=typeof v.password==='string'&&v.password.length<=512?v.password:'';const a=await hmac(e.ADMIN_PASSWORD,'login:'+entered),b=await hmac(e.ADMIN_PASSWORD,'login:'+e.ADMIN_PASSWORD);if(v.username!=='admin'||!eq(a,b))return json({error:'账号或密码错误'},401);await e.ADMIN_DB.prepare('DELETE FROM admin_attempts WHERE bucket=?').bind(bucket).run();const exp=Math.floor(now/1000)+duration,nonce=crypto.randomUUID(),data=String(exp)+'.'+nonce;await e.ADMIN_DB.batch([e.ADMIN_DB.prepare('DELETE FROM admin_sessions WHERE expires<?').bind(Math.floor(now/1000)),e.ADMIN_DB.prepare('INSERT INTO admin_sessions VALUES(?,?)').bind(nonce,exp)]);return json({ok:true},200,{'Set-Cookie':cookieName+'='+data+'.'+await hmac(e.ADMIN_PASSWORD,'session:'+data)+'; Path=/admin; Max-Age='+duration+'; HttpOnly; Secure; SameSite=Strict'})}
async function publicContent(e){if(!e.ADMIN_DB)return json({error:'内容服务尚未就绪'},503);await init(e.ADMIN_DB);const {results}=await e.ADMIN_DB.prepare("SELECT published_json FROM admin_content WHERE status='published' AND published_json IS NOT NULL ORDER BY updated_at DESC LIMIT 500").all();return json({version:1,items:results.map(x=>JSON.parse(x.published_json)).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt.localeCompare(a.updatedAt))},200)}
async function content(r,e,route){const db=e.ADMIN_DB;await init(db);if(r.method==='GET'&&route==='content')return json((await db.prepare('SELECT * FROM admin_content ORDER BY updated_at DESC LIMIT 500').all()).results);if(r.method==='GET'&&route==='audit')return json((await db.prepare('SELECT action,detail,at FROM admin_audit ORDER BY at DESC LIMIT 100').all()).results);if(r.method!=='POST')return json({error:'Method not allowed'},405);const v=await readBody(r);const now=new Date().toISOString();if(route==='content'){if(!['notice','article'].includes(v.kind)||typeof v.title!=='string'||!v.title.trim()||v.title.length>120||typeof v.body!=='string'||v.body.length>20000)return json({error:'请填写有效的标题与正文'},400);const id=v.id||crypto.randomUUID();if(v.id){if(!Number.isInteger(v.revision))return json({error:'无效版本'},400);const result=await db.prepare('UPDATE admin_content SET kind=?,title=?,body=?,pinned=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(v.kind,v.title.trim(),v.body,v.pinned?1:0,now,id,v.revision).run();if(!result.meta.changes)return json({error:'内容版本已变更，请刷新'},409)}else await db.prepare('INSERT INTO admin_content(id,kind,title,body,pinned,updated_at) VALUES(?,?,?,?,?,?)').bind(id,v.kind,v.title.trim(),v.body,v.pinned?1:0,now).run();await audit(db,v.id?'编辑内容':'创建草稿',v.title.trim());return json({ok:true,id})}
if(route==='publish'){if(!['publish','unpublish'].includes(v.action)||typeof v.id!=='string'||!Number.isInteger(v.revision))return json({error:'无效发布请求'},400);const row=await db.prepare('SELECT * FROM admin_content WHERE id=? AND revision=?').bind(v.id,v.revision).first();if(!row)return json({error:'内容已变更，请刷新'},409);const payload={id:row.id,kind:row.kind,title:row.title,body:row.body,pinned:!!row.pinned,updatedAt:row.updated_at};const result=await db.prepare('UPDATE admin_content SET status=?,published_json=?,revision=revision+1 WHERE id=? AND revision=?').bind(v.action==='publish'?'published':'draft',v.action==='publish'?JSON.stringify(payload):null,row.id,row.revision).run();if(!result.meta.changes)return json({error:'内容已变更，请刷新'},409);await audit(db,v.action==='publish'?'发布内容':'撤下内容',row.title);return json({ok:true,message:v.action==='publish'?'内容已发布到网站':'内容已撤下'})}return json({error:'Not found'},404)}
// Only query Cloudflare's HTTP aggregate dataset. Never call the legacy visitor report.
const AGGREGATE_QUERY = `query YjyqWebsiteTotals($zone: string, $start: Time, $end: Time) {
  viewer { zones(filter: {zoneTag: $zone}) {
    totals: httpRequestsAdaptiveGroups(limit: 1, filter: {
      datetime_geq: $start, datetime_lt: $end, requestSource: "eyeball",
      clientRequestHTTPHost: "yjyq.com"
    }) { count sum { visits } }
    trend: httpRequestsAdaptiveGroups(limit: 200, orderBy: [datetimeHour_ASC], filter: {
      datetime_geq: $start, datetime_lt: $end, requestSource: "eyeball",
      clientRequestHTTPHost: "yjyq.com"
    }) { count sum { visits } dimensions { datetimeHour } }
  } }
}`;
function analyticsErrorCategory(errors) {
  const messages = errors.map(error => typeof error?.message === 'string' ? error.message : '');
  if (messages.some(message => /forbidden|unauthori[sz]ed|permission|does not have access|not authorized|authentication/i.test(message))) return 'access';
  if (messages.some(message => /cannot query field|unknown (argument|field|type)|not defined|expected type|syntax error/i.test(message))) return 'query';
  if (messages.some(message => /limit|max(?:imum)? duration|too many|time range/i.test(message))) return 'limit';
  return 'other';
}
export async function aggregateAnalytics(env,period='today',fetchImpl=(input, init)=>fetch(input, init),now=Date.now()) {
  if (!['today','day','week'].includes(period)) return json({error:'统计区间无效'},400);
  if (!env.CF_ANALYTICS_READ_TOKEN || !/^[a-f0-9]{32}$/i.test(env.CF_ANALYTICS_ZONE_ID||'')) {
    return json({status:'not_configured',period,source:'Cloudflare HTTP Analytics',message:'汇总统计尚未配置独立只读连接',averageDwellMs:null});
  }
  const d=86400000,offset=8*3600000;
  const start=period==='today'?Math.floor((now+offset)/d)*d-offset:now-(period==='week'?7:1)*d;
  let failure = 'transport';
  let upstreamStatus;
  try {
    const token = env.CF_ANALYTICS_READ_TOKEN.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(token)) {
      failure = 'credential_format';
      throw Error('invalid credential format');
    }
    const upstream=await fetchImpl('https://api.cloudflare.com/client/v4/graphql',{
      method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({query:AGGREGATE_QUERY,variables:{zone:env.CF_ANALYTICS_ZONE_ID,start:new Date(start).toISOString(),end:new Date(now).toISOString()}}),
      signal:AbortSignal.timeout(10000)
    });
    upstreamStatus = upstream.status;
    failure = 'http';
    if(!upstream.ok)throw Error('upstream');
    failure = 'invalid_json';
    const payload=await upstream.json(), zones=payload?.data?.viewer?.zones;
    if (Array.isArray(payload?.errors) && payload.errors.length) {
      failure = 'graphql_' + analyticsErrorCategory(payload.errors);
      throw Error('provider');
    }
    failure = 'zone';
    if(!Array.isArray(zones) || zones.length!==1)throw Error('provider');
    failure = 'response_shape';
    const z=zones[0];if(!Array.isArray(z.totals)||z.totals.length>1||!Array.isArray(z.trend)||z.trend.length>200)throw Error('shape');
    const count=x=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0||x>Number.MAX_SAFE_INTEGER)throw Error('metric');return Math.round(x)};
    const stats=x=>({requests:count(x.count),visits:count(x.sum?.visits)});
    const totals=z.totals.length?stats(z.totals[0]):{requests:0,visits:0};
    const bins=new Map();
    for(const x of z.trend){
      const ts=Date.parse(x.dimensions?.datetimeHour);if(!Number.isFinite(ts)||ts%3600000!==0||ts<Math.floor(start/3600000)*3600000||ts>now)throw Error('time');
      const label=new Date(ts+offset).toISOString().slice(0,period==='week'?10:13).replace('T',' ');
      const v=stats(x), prev=bins.get(label)||{requests:0,visits:0};
      bins.set(label,{requests:count(prev.requests+v.requests),visits:count(prev.visits+v.visits)});
    }
    const trend=[...bins].sort(([a],[b])=>a.localeCompare(b)).map(([label,v])=>v.requests<10||v.visits<10?{label,requests:null,visits:null}:{label,...v});
    return json({status:'ok',period,source:'Cloudflare HTTP Analytics',updatedAt:new Date(now).toISOString(),sampled:true,totals,trend,averageDwellMs:null});
  }catch(error){
    if (failure === 'transport') {
      const message = String(error?.message || '');
      if (/illegal invocation|incorrect this/i.test(message)) failure = 'fetch_invocation';
      else if (error?.name === 'AbortError' || error?.name === 'TimeoutError') failure = 'fetch_timeout';
      else if (/redirect/i.test(message)) failure = 'fetch_redirect';
      else if (/AbortSignal|not a function/i.test(message)) failure = 'fetch_runtime';
      else if (/header|ByteString/i.test(message)) failure = 'fetch_header';
    }
    console.warn('Cloudflare Analytics query failed', {period, failure, upstreamStatus});
    return json({status:'unavailable',period,source:'Cloudflare HTTP Analytics',message:'汇总统计连接失败，请检查只读授权与数据集配置',averageDwellMs:null},502);}
}

const trafficDay = 86400000;
const heartbeatMs = 10000;
const trafficPeriods = new Set(['today', 'day', 'week']);

async function initTraffic(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_traffic_views (id TEXT PRIMARY KEY, ip_hash TEXT NOT NULL, started INTEGER NOT NULL, last_seen INTEGER NOT NULL, active_ms INTEGER NOT NULL DEFAULT 0)').run();
  await db.prepare('CREATE INDEX IF NOT EXISTS admin_traffic_started ON admin_traffic_views(started)').run();
}

async function recordTraffic(request, env) {
  if (!env.ADMIN_DB || !env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16) return json({error:'Unavailable'},503);
  if (request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') return new Response(null,{status:204});
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || request.headers.has('CF-Worker')) return json({error:'Invalid request'},400);
  const reader = request.body?.getReader();
  if (!reader) return json({error:'Invalid body'},400);
  const bytes = new Uint8Array(256);
  let size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (size + value.length > bytes.length) {
      await reader.cancel();
      return json({error:'Invalid body'},413);
    }
    bytes.set(value, size);
    size += value.length;
  }
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(bytes.subarray(0,size))); }
  catch { return json({error:'Invalid body'},400); }
  const {id, kind} = payload || {};
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
      !['view','heartbeat'].includes(kind)) return json({error:'Invalid event'},400);
  const db = env.ADMIN_DB;
  const now = Date.now();
  const ipHash = await hmac(env.TRAFFIC_IP_KEY || env.ADMIN_PASSWORD, 'traffic-ip:' + ip);
  await initTraffic(db);
  if (kind === 'view') {
    await db.batch([
      db.prepare('DELETE FROM admin_traffic_views WHERE id IN (SELECT id FROM admin_traffic_views WHERE started < ? LIMIT 100)').bind(now - 7 * trafficDay),
      db.prepare('INSERT OR IGNORE INTO admin_traffic_views (id,ip_hash,started,last_seen) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM admin_traffic_views WHERE started >= ? AND ip_hash = ?) < 120').bind(id,ipHash,now,now,now-60000,ipHash)
    ]);
  } else {
    await db.prepare('UPDATE admin_traffic_views SET active_ms = active_ms + MIN(? - last_seen, ?), last_seen = ? WHERE id = ? AND ip_hash = ? AND last_seen <= ?').bind(now,heartbeatMs,now,id,ipHash,now-heartbeatMs).run();
  }
  return new Response(null,{status:204});
}

async function firstPartyTraffic(env, period) {
  if (!trafficPeriods.has(period)) return json({error:'统计区间无效'},400);
  const db = env.ADMIN_DB;
  const now = Date.now(), offset = 8 * 3600000;
  const start = period === 'today' ? Math.floor((now + offset)/trafficDay)*trafficDay-offset : now-(period === 'week' ? 7 : 1)*trafficDay;
  const bucket = period === 'week' ? trafficDay : 3600000;
  await initTraffic(db);
  const [summary, trend] = await db.batch([
    db.prepare('SELECT COUNT(*) AS requests, COUNT(DISTINCT ip_hash) AS visits, AVG(active_ms) AS dwell FROM admin_traffic_views WHERE started >= ? AND started <= ?').bind(start,now),
    db.prepare('SELECT CAST((started + ?) / ? AS INTEGER) * ? AS bucket, COUNT(*) AS requests, COUNT(DISTINCT ip_hash) AS visits FROM admin_traffic_views WHERE started >= ? AND started <= ? GROUP BY bucket ORDER BY bucket').bind(offset,bucket,bucket,start,now)
  ]);
  const {requests,visits,dwell} = summary.results[0];
  return json({status:'ok',period,updatedAt:new Date(now).toISOString(),totals:{requests,visits},averageDwellMs:dwell,trend:trend.results.map(row=>({
    label:new Date(row.bucket).toISOString().slice(0,period === 'week' ? 10 : 13).replace('T',' '),
    requests:row.requests,visits:row.visits
  }))});
}

const css=`:root{color-scheme:light;--ink:#24354c;--muted:#718098;--blue:#315ee7;--line:#e2e8f1;--bg:#f4f6fa}*{box-sizing:border-box}body{margin:0;background:var(--bg);font:15px system-ui,sans-serif;color:var(--ink)}button,input,textarea,select{font:inherit}button{cursor:pointer;border:1px solid var(--line);border-radius:8px;background:white;color:var(--ink);padding:9px 13px;font-weight:600}button:hover{border-color:var(--blue)}button:disabled{opacity:.5;cursor:not-allowed}.primary{background:var(--blue);color:white;border-color:var(--blue)}a{color:var(--blue)}.login{max-width:420px;margin:12vh auto;padding:32px}.panel,.metric,.login{background:white;border:1px solid var(--line);border-radius:13px;padding:20px}.login h1{margin:4px 0 7px;font-size:26px}.muted,small{color:var(--muted)}label{display:block;margin-top:16px;font-weight:600}input,textarea,select{width:100%;padding:10px;border:1px solid #cfdae8;border-radius:8px;margin-top:6px;background:white;color:var(--ink)}label input[type=checkbox]{width:auto}.login button{width:100%;margin-top:20px}#error{color:#b42318;min-height:22px}.shell{display:flex;min-height:100vh}aside{width:220px;background:#14243b;color:white;flex:none;padding:20px;position:sticky;top:0;height:100vh}aside h2{margin:0 0 25px;font-size:22px}aside h2 small{display:block;font-size:13px;color:#bdc9dc}aside nav{display:grid;gap:7px}aside button{background:transparent;border:0;color:#c7d3e6;text-align:left;padding:12px;font-size:15px}aside button.active{background:#315ee7;color:white}aside a{display:block;margin-top:28px;color:#c7d3e6}main{flex:1;min-width:0;padding:28px;max-width:1450px}header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:22px}h1{margin:0;font-size:26px}h2{font-size:18px;margin:0 0 15px}.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:16px}.toolbar button.active{background:#315ee7;color:white}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}.metric strong{font-size:28px;display:block;margin:7px 0;font-variant-numeric:tabular-nums}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.panel{margin-bottom:14px;min-width:0}.bar{margin:10px 0}.track{height:7px;background:#e9eef7;border-radius:10px;margin-top:6px}.track i{display:block;height:7px;background:#5279ec;border-radius:10px}.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:14px}th,td{padding:11px 10px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--muted);background:#f8fafd}td.wrap{white-space:normal;min-width:120px}.badge{border-radius:20px;background:#e7f0fe;padding:4px 8px;color:#315ee7}.row-actions{display:flex;gap:6px}.row-actions button{padding:7px}.note{background:#edf4ff;padding:12px;border-radius:8px;line-height:1.6}.notice{color:#b42318}.search{width:260px;margin:0}.bars{max-height:390px;overflow:auto}.chart{display:flex;align-items:end;gap:3px;height:145px;padding:8px 0;border-bottom:1px solid var(--line)}.chart div{flex:1;min-width:2px;background:#5279ec;border-radius:3px 3px 0 0}.sub{display:flex;justify-content:space-between;margin-top:8px;color:var(--muted);font-size:12px}dialog{border:1px solid var(--line);border-radius:14px;width:min(640px,94vw);max-height:90vh;overflow:auto;padding:24px;color:var(--ink)}dialog::backdrop{background:#14243b80}textarea{resize:vertical}footer{font-size:12px;color:var(--muted);padding-top:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}.content-text{white-space:pre-wrap;overflow-wrap:anywhere}@media(max-width:900px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.grid{grid-template-columns:1fr}aside{width:190px;padding:15px}main{padding:18px}}@media(max-width:600px){.shell{display:block}aside{width:auto;height:auto;position:static;padding:14px}aside h2{margin:0 0 10px}aside h2 small{display:inline;margin-left:8px}aside nav{display:flex;gap:4px;overflow:auto}aside button{white-space:nowrap;padding:9px 12px}aside a{display:none}main{padding:14px}.metric{padding:12px}.metric strong{font-size:23px}.login{margin:10vh 14px}.search{max-width:100%}}`;
const script=`const $=s=>document.querySelector(s),h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),date=x=>x?new Date(x).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'—',n=x=>x==null?'—':Number(x).toLocaleString('zh-CN'),secs=x=>x==null?'—':(x/1000).toFixed(1)+' 秒';async function api(p,data){const r=await fetch('/admin/api/'+p,{cache:'no-store',credentials:'same-origin',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});let j=await r.json();if(r.status===401&&p!=='login'){location.reload();throw Error('请重新登录')}if(!r.ok)throw Error(j.error||'请求失败');return j}const err=e=>{$('#error').textContent=e.message||String(e)};if($('#login')){$('#login').addEventListener('submit',async e=>{e.preventDefault();$('#error').textContent='';const b=$('#signin');b.disabled=true;try{await api('login',{username:$('#username').value,password:$('#password').value});location.reload()}catch(e){err(e)}finally{b.disabled=false;$('#password').value=''}})}else{const tabs={overview:'运营概览',traffic:'访问统计',content:'内容管理',data:'开奖数据',history:'操作记录'},state={tab:'overview',period:'today',contents:[],filter:'all',search:'',busy:false};let seq=0;const empty=t=>'<p class="muted">'+h(t||'暂无记录')+'</p>';const panel=(title,body)=>'<section class="panel"><h2>'+h(title)+'</h2>'+body+'</section>';const table=(heads,rows)=>rows.length?'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+h(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':empty();const td=x=>'<td>'+h(x)+'</td>';const bar=(rows,total)=>rows?.length?'<div class="bars">'+rows.map(r=>'<div class="bar">'+h(r.label)+' <b>'+n(r.count)+'</b><div class="track"><i style="width:'+Math.min(100,total?100*r.count/total:0)+'%"></i></div></div>').join('')+'</div>':empty();function renderTraffic(data){const intro=state.tab==='overview'?panel('内容工作台','<p>在内容管理中创建公告或文章，保存草稿后发布到首页。</p><p>开奖数据栏目用于查看最新数据快照。</p>'):'';const details='<p class="note">只统计新版上线后收到的页面浏览事件。独立 IP 按统计区间去重，平均活跃停留时长按页面可见时的心跳估算。</p>';const link='<p><a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">打开 Cloudflare 流量统计</a></p>';if(data.status!=='ok'){$('#body').innerHTML=intro+panel('流量统计','<div class="note">'+h(data.message||'汇总统计暂不可用')+'</div>'+details+link);return}const peak=Math.max(1,...data.trend.map(x=>x.requests||0));$('#body').innerHTML=intro+'<div class="metrics"><div class="metric"><small>页面浏览量</small><strong>'+n(data.totals.requests)+'</strong></div><div class="metric"><small>独立 IP 数</small><strong>'+n(data.totals.visits)+'</strong></div><div class="metric"><small>平均活跃停留时长</small><strong>'+secs(data.averageDwellMs)+'</strong></div><div class="metric"><small>更新时间</small><p>'+h(date(data.updatedAt))+'</p></div></div>'+panel('流量趋势（北京时间）',data.trend.length?data.trend.map(x=>'<div class="bar">'+h(x.label)+'　'+(x.requests===null?'低样本已隐藏':n(x.requests)+' 次浏览 / '+n(x.visits)+' 个独立 IP')+'<div class="track"><i style="width:'+Math.round(100*(x.requests||0)/peak)+'%"></i></div></div>').join(''):empty('该区间暂无数据'))+panel('统计说明',details+link)}function renderContent(){const rows=state.contents.filter(c=>(state.filter==='all'||c.status===state.filter)&&(c.title+' '+c.body).includes(state.search));$('#body').innerHTML=panel('公告与文章','<div class="toolbar"><button class="primary" id="new">新建内容</button><select id="filter" style="width:auto;margin:0"><option value="all">全部</option><option value="draft">草稿</option><option value="published">已发布</option></select><input class="search" id="search" placeholder="搜索标题" value="'+h(state.search)+'"></div>'+table(['标题','类型','状态','最后编辑','操作'],rows.map(c=>'<tr><td class="wrap">'+h(c.title)+(c.pinned?' <small>置顶</small>':'')+'</td>'+td(c.kind==='notice'?'公告':'文章')+td(c.status==='published'?'已发布':'草稿')+td(date(c.updated_at))+'<td><div class="row-actions"><button data-action="edit" data-id="'+h(c.id)+'">编辑</button><button data-action="publish" data-id="'+h(c.id)+'">发布</button>'+(c.status==='published'?'<button data-action="unpublish" data-id="'+h(c.id)+'">撤下</button>':'')+'</div></td></tr>'))+'<p class="note">保存草稿不会修改公开网站；点击发布后内容将出现在首页。不会覆盖官方开奖记录。</p>');$('#filter').value=state.filter;$('#filter').onchange=e=>{state.filter=e.target.value;renderContent()};$('#search').onchange=e=>{state.search=e.target.value;renderContent()};$('#new').onclick=()=>edit();$('#body').querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{const c=state.contents.find(x=>x.id===b.dataset.id);if(b.dataset.action==='edit')return edit(c);if(!confirm((b.dataset.action==='publish'?'发布':'撤下')+'「'+c.title+'」？'))return;b.disabled=true;try{await api('publish',{id:c.id,revision:c.revision,action:b.dataset.action});await load()}catch(e){err(e)}finally{b.disabled=false}})}let current=null;function edit(c){current=c||null;$('#kind').value=c?.kind||'notice';$('#title').value=c?.title||'';$('#text').value=c?.body||'';$('#pinned').checked=!!c?.pinned;$('#editor').showModal()}$('#cancel').onclick=()=>$('#editor').close();$('#draft').onsubmit=async e=>{e.preventDefault();$('#save').disabled=true;try{await api('content',{...(current?{id:current.id,revision:current.revision}:{}),kind:$('#kind').value,title:$('#title').value,body:$('#text').value,pinned:$('#pinned').checked});$('#editor').close();await load()}catch(e){err(e)}finally{$('#save').disabled=false}};async function load(){const token=++seq;$('#error').textContent='';$('#body').innerHTML='<p class="muted">正在读取真实数据…</p>';$('#periods').hidden=true;try{if(['overview','traffic'].includes(state.tab)){$('#periods').hidden=false;const data=await api('aggregate?period='+state.period);if(token!==seq)return;renderTraffic(data)}else if(state.tab==='content'){const c=await api('content');if(token!==seq)return;state.contents=c;renderContent()}else if(state.tab==='data'){const d=await api('overview');if(token!==seq)return;const s=d.data,l=s.latestDraw||s.latestResult||s.latest||{};$('#body').innerHTML=panel('开奖数据状态','<p>最新期数：'+h(l.issue||l.period||s.latestIssue||'见快照')+'</p><p>统计截止：'+h(s.statisticsAsOf||'未提供')+'</p><p>样本期数：'+h(s.sampleCount??'未提供')+'</p><p>读取时间：'+h(date(d.checkedAt))+'</p>'+(s.statisticsAsOf&&l.date&&String(s.statisticsAsOf).slice(0,10)!==l.date?'<p class="notice">统计截止日期与最新开奖日期不一致</p>':'')+'<details><summary>查看数据快照</summary><pre>'+h(JSON.stringify(s,null,2))+'</pre></details>')}else{const a=await api('audit');if(token!==seq)return;$('#body').innerHTML=panel('最近100条操作记录',table(['时间','操作','内容'],a.map(x=>'<tr>'+td(date(x.at))+td(x.action)+td(x.detail)+'</tr>')))}}catch(e){if(token===seq){err(e);$('#body').innerHTML=empty('无法加载，请刷新重试')}}}$('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;state.search='';$('#nav').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));$('#heading').textContent=tabs[state.tab];load()});$('#periods').querySelectorAll('button').forEach(b=>b.onclick=()=>{state.period=b.dataset.period;$('#periods').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));load()});$('#refresh').onclick=load;$('#logout').onclick=async()=>{await api('logout',{});location.reload()};load();}`;
function page(auth){const nonce=crypto.randomUUID();const head='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>YJYQ · 网站管理中心</title><style nonce="'+nonce+'">'+css+'</style><body>';const login='<section class="login"><small>YJYQ · ADMIN CONSOLE</small><h1>网站管理中心</h1><p class="muted">管理员独立登录 · 安全私有后台</p><form id="login"><label>管理员账号<input id="username" value="admin" autocomplete="username" required></label><label>管理员密码<input id="password" type="password" autocomplete="current-password" required></label><p id="error" role="alert"></p><button id="signin" class="primary">登录后台</button></form></section>';const dashboard='<div class="shell"><aside><h2>YJYQ <small>网站管理中心</small></h2><nav id="nav">'+[['overview','运营概览'],['traffic','访问统计'],['content','内容管理'],['data','开奖数据'],['history','操作记录']].map((x,i)=>'<button data-tab="'+x[0]+'"'+(!i?' class="active"':'')+'>'+x[1]+'</button>').join('')+'</nav><a href="/" target="_blank" rel="noopener">查看正式网站</a></aside><main><header><div><small>YJYQ · ADMIN CONSOLE</small><h1 id="heading">运营概览</h1><small id="updated">真实数据 · 北京时间</small></div><div><button id="refresh">刷新数据</button> <button id="logout">退出</button></div></header><div id="periods" class="toolbar"><button data-period="today" class="active">今天</button><button data-period="day">近24小时</button><button data-period="week">近7天</button></div><p id="error" role="alert"></p><div id="body"></div><footer>管理员专用 · 实时内容管理 · 统计由 Cloudflare 原有服务维护</footer></main></div><dialog id="editor"><h2>编辑公告或文章</h2><form id="draft"><label>类型<select id="kind"><option value="notice">公告</option><option value="article">文章</option></select></label><label>标题<input id="title" maxlength="120" required></label><label>正文<textarea id="text" maxlength="20000" rows="10"></textarea></label><label><input type="checkbox" id="pinned"> 置顶</label><div class="actions"><button type="button" id="cancel">取消</button><button id="save" class="primary">保存草稿</button></div></form></dialog>';return new Response(head+(auth?dashboard:login)+'<script nonce="'+nonce+'">'+(auth?script:script.split('}else{const tabs=')[0]+'}')+'</script></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex,nofollow','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}})}
export default {async fetch(r,e){const u=new URL(r.url);if(u.hostname!==HOST||u.protocol!=='https:')return json({error:'Not found'},404);if(u.pathname===BASE&&r.method==='GET')return Response.redirect('https://'+HOST+BASE+'/',302);try{if(r.method==='GET'&&u.pathname===BASE+'/public/content.json')return await publicContent(e);if(r.method==='GET'&&u.pathname===BASE+'/')return page(await session(e,r));if(!u.pathname.startsWith(BASE+'/api/'))return json({error:'Not found'},404);const route=u.pathname.slice((BASE+'/api/').length);if(r.method==='POST'&&r.headers.get('Origin')!==u.origin)return json({error:'请求来源不合法'},403);if(route==='traffic-event'&&r.method==='POST')return await recordTraffic(r,e);if(route==='login'&&r.method==='POST')return await login(r,e);if(!await session(e,r))return json({error:'请先登录后台'},401);if(route==='logout'&&r.method==='POST'){const nonce=(r.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.split('.')[1];await e.ADMIN_DB.prepare('DELETE FROM admin_sessions WHERE nonce=?').bind(nonce).run();return json({ok:true},200,{'Set-Cookie':cookieName+'=; Path=/admin; Max-Age=0; Secure; HttpOnly; SameSite=Strict'})}if(route==='aggregate'&&r.method==='GET')return await firstPartyTraffic(e,u.searchParams.get('period')||'today');if(route==='overview'&&r.method==='GET'){const x=await fetch('https://yjyq.com/data/snapshot.json',{signal:AbortSignal.timeout(12000)});if(!x.ok)return json({error:'开奖数据连接异常'},502);return json({data:await x.json(),checkedAt:new Date().toISOString()})}if(['content','publish','audit'].includes(route))return await content(r,e,route);return json({error:'Not found'},404)}catch(err){console.error('admin request failed',u.pathname,err?.name||'Error');return json({error:'服务暂时不可用，请刷新后重试'},503)}}};
