import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import worker, {aggregateAnalytics} from './worker.mjs';
class D1 {
 constructor(){this.db=new DatabaseSync(':memory:')}
 prepare(sql){const d=this.db;const stmt=d.prepare(sql);function wrap(args){return {bind(...a){return wrap(a)},async run(){let r=stmt.run(...args);return {meta:{changes:r.changes}}},async all(){return {results:stmt.all(...args)}},async first(){return stmt.get(...args)||null}}}return wrap([])}
 async batch(items){return Promise.all(items.map(async s=>{try{return await s.all()}catch(e){return await s.run()}}))}
}
const env={ADMIN_PASSWORD:'test-only-strong-passphrase-29',ADMIN_DB:new D1()};
const req=(path,body,cookie,origin='https://yjyq.com')=>worker.fetch(new Request('https://yjyq.com/admin'+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
test('unauthenticated private endpoints and spoofed ChatGPT identity are denied',async()=>{for(const path of ['/api/traffic','/api/aggregate','/api/content','/api/audit','/api/overview'])assert.equal((await req(path)).status,401);assert.equal((await worker.fetch(new Request('https://yjyq.com/admin/api/traffic',{headers:{'oai-authenticated-user-id':'forged','oai-authenticated-user-email':'example@example.com'}}),env)).status,401)});
test('login, no visitor-level API, drafts and publish isolation, conflict and logout',async()=>{const l=await req('/api/login',{username:'admin',password:env.ADMIN_PASSWORD});assert.equal(l.status,200);const cookie=l.headers.get('set-cookie').split(';')[0];assert.match(l.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);
assert.equal((await req('/api/traffic?period=day',undefined,cookie)).status,404);
assert.equal((await (await req('/api/aggregate?period=day',undefined,cookie)).json()).status,'not_configured');
let p=await req('/api/content',{kind:'notice',title:'Test content',body:'Test only'},cookie);assert.equal(p.status,200);const {id}=await p.json();assert.deepEqual((await (await req('/public/content.json')).json()).items,[]);
assert.equal((await req('/api/publish',{action:'publish',id,revision:1},cookie,'https://evil.example')).status,403);
assert.equal((await req('/api/publish',{action:'publish',id,revision:1},cookie)).status,200);
const feed=await (await req('/public/content.json')).json();assert.equal(feed.items[0].title,'Test content');assert.equal(feed.items[0].client_ip,undefined);
assert.equal((await req('/api/content',{id,revision:1,kind:'notice',title:'stale',body:''},cookie)).status,409);
assert.equal((await req('/api/content',{id,revision:2,kind:'notice',title:'not published',body:'draft'},cookie)).status,200);
assert.equal((await (await req('/public/content.json')).json()).items[0].title,'Test content');
assert.equal((await req('/api/publish',{action:'unpublish',id,revision:3},cookie)).status,200);
assert.equal((await (await req('/public/content.json')).json()).items.length,0);
assert.equal((await req('/api/audit',undefined,cookie)).status,200);
const p1=await (await req('/',undefined,cookie)).text(),p2=await (await req('/')).text();for(const html of [p1,p2]){const code=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];new vm.Script(code)};assert.match(p1,/内容管理/);assert.doesNotMatch(p1,/client_ip|event_id|visit_details|导出 CSV/);assert.match(p2,/管理员密码/);assert.doesNotMatch(p2,/访客明细/);assert.equal((await req('/api/logout',{},cookie)).status,200);assert.equal((await req('/api/traffic',undefined,cookie)).status,401);
});
test('password not configured: fail closed; alternate host denied',async()=>{assert.equal((await worker.fetch(new Request('https://example.com/admin/'),env)).status,404);const denied=await worker.fetch(new Request('https://yjyq.com/admin/api/login',{method:'POST',headers:{Origin:'https://yjyq.com'},body:'{}'}),{});assert.equal(denied.status,503)});
test('aggregate query is fixed, sends no visitor-level fields, suppresses small time buckets and ignores unexpected upstream fields',async()=>{
 const config={CF_ANALYTICS_READ_TOKEN:'test-only-token',CF_ANALYTICS_ZONE_ID:'a'.repeat(32)};
 const now=Date.parse('2026-12-08T18:00:00Z');
 const fake=async(url,opts)=>{
  assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');assert.equal(opts.redirect,'manual');
  const body=JSON.parse(opts.body);assert.equal(body.variables.zone,config.CF_ANALYTICS_ZONE_ID);assert.equal(body.variables.start,'2026-12-07T18:00:00.000Z');
  assert.match(body.query,/httpRequestsAdaptiveGroups/);assert.match(body.query,/clientRequestHTTPHost: "yjyq.com"/);
  assert.doesNotMatch(body.query,/clientIP|clientRequestPath|event_id|userAgent|\/report/);
  return Response.json({data:{viewer:{zones:[{totals:[{count:130,sum:{visits:28},client_ip:'test-only'}],trend:[{count:3,sum:{visits:1},dimensions:{datetimeHour:'2026-12-08T15:00:00Z'}},{count:127,sum:{visits:27},dimensions:{datetimeHour:'2026-12-08T16:00:00Z'},event_id:'test-only'}]}]}}});
 };
 const r=await aggregateAnalytics(config,'day',fake,now);assert.equal(r.status,200);const data=await r.json();assert.deepEqual(data.totals,{requests:130,visits:28});assert.deepEqual(data.trend,[{label:'2026-12-08 23',requests:null,visits:null},{label:'2026-12-09 00',requests:127,visits:27}]);assert.equal(data.averageDwellMs,null);assert.doesNotMatch(JSON.stringify(data),/client_ip|event_id|test-only/);
});
test('aggregate errors are safe and missing credentials do not trigger a request',async()=>{
 const noCall=()=>{throw Error('unexpected fetch')};assert.equal((await (await aggregateAnalytics({},'week',noCall)).json()).status,'not_configured');
 assert.equal((await aggregateAnalytics({},'invalid',noCall)).status,400);
 const config={CF_ANALYTICS_READ_TOKEN:'test-only-token',CF_ANALYTICS_ZONE_ID:'a'.repeat(32)};
 const r=await aggregateAnalytics(config,'day',async()=>Response.json({errors:[{message:'test-only-sensitive-error'}]}));assert.equal(r.status,502);assert.doesNotMatch(await r.text(),/test-only/);
});

test('legacy totals require login and exclude extra upstream fields', async () => {
 const isolated = {
  ADMIN_PASSWORD: env.ADMIN_PASSWORD, ADMIN_DB: new D1(),
  LEGACY_TRAFFIC_SUMMARY: {
   async getSummary(period) {
    assert.equal(period, 'week');
    return {period, pageviews:45, uniqueIps:6, averageActiveMs:96000, durationSamples:45, end:1796788453000, client_ip:'test-only'};
   }
  }
 };
 const aggregate = cookie => worker.fetch(new Request('https://yjyq.com/admin/api/aggregate?period=week',{
  headers: cookie ? {Cookie:cookie} : {}
 }), isolated);
 assert.equal((await aggregate()).status,401);
 const login = await worker.fetch(new Request('https://yjyq.com/admin/api/login',{
  method:'POST', headers:{Origin:'https://yjyq.com','Content-Type':'application/json'},
  body:JSON.stringify({username:'admin',password:isolated.ADMIN_PASSWORD})
 }),isolated);
 assert.equal(login.status,200);
 const result = await aggregate(login.headers.get('set-cookie').split(';')[0]);
 assert.equal(result.status,200);
 assert.deepEqual((await result.json()).legacy,{pageviews:45,uniqueIps:6,averageActiveMs:96000,durationSamples:45,end:1796788453000});
});
