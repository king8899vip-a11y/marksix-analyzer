(()=>{const base=new URL('.',document.currentScript.src);const s=document.createElement('script');s.src=new URL('admin-content.js?v=1',base).href;s.defer=true;document.head.append(s)})();
(()=>{const base=new URL('.',document.currentScript.src);const script=document.createElement('script');script.src=new URL('language-toggle.js?v=4',base).href;script.defer=true;document.head.append(script)})();
(()=>{
 const token=window.APP_CONFIG?.CLOUDFLARE_ANALYTICS_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(token||'')||document.querySelector('[data-cf-beacon]'))return;
 const details=document.createElement('details');details.className='fineprint';const summary=document.createElement('summary');summary.textContent='访问统计与隐私';const note=document.createElement('p');note.textContent='本站统计页面浏览、来源与独立 IP 数。去重摘要和汇总统计最多保留30天；完整 IP、页面路径和停留心跳明细最多保留7天。停留时长按页面可见时的心跳估算。不使用统计 Cookie，不记录生成的号码或搜索内容。统计结果仅由站长在私有后台查看。搜索页不加载统计脚本。';details.append(summary,note);document.querySelector('main')?.append(details);
 // Do not measure search-page visits or local development.
 if(location.pathname.includes('/search/')||['localhost','127.0.0.1'].includes(location.hostname))return;
 const script=document.createElement('script');script.type='module';script.src='https://static.cloudflareinsights.com/beacon.min.js';script.setAttribute('data-cf-beacon',JSON.stringify({token,spa:false}));script.onerror=()=>{script.dataset.loadStatus='unavailable'};document.head.append(script);
})();

(() => {
 if(window.__marksixIpReported)return;
 if(!['yjyq.com','www.yjyq.com','king8899vip-a11y.github.io'].includes(location.hostname))return;
 if(location.pathname.includes('/search/')||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
 window.__marksixIpReported=true;
 let referrer='';
 try{referrer=new URL(document.referrer).origin;}catch{}
 const id=crypto.randomUUID();
 const endpoint='https://marksix-traffic.king8899vip.workers.dev/collect';
 const send=fields=>fetch(endpoint,{
  method:'POST',body:JSON.stringify({site:'marksix',id,...fields}),
  headers:{'Content-Type':'text/plain'},credentials:'omit',keepalive:true
 });
 send({referrer,path:location.pathname}).then(response=>{
  if(!response.ok)return;
  setInterval(()=>{
   if(document.visibilityState==='visible')send({kind:'heartbeat'}).catch(()=>{});
  },10000);
 }).catch(()=>{});
})();

(() => {
  if (location.hostname !== 'yjyq.com' || /^\/(?:admin|search)(?:\/|$)/.test(location.pathname) ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.__yjyqTrafficStarted) return;
  window.__yjyqTrafficStarted = true;
  const id = crypto.randomUUID();
  const send = kind => fetch('/admin/api/traffic-event', {
    method: 'POST', body: JSON.stringify({id, kind}), credentials: 'omit', keepalive: true,
    headers: {'Content-Type': 'application/json'}
  });
  let timer;
  function setHeartbeat() {
    clearInterval(timer);
    if (document.visibilityState === 'visible') {
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') send('heartbeat').catch(() => {});
      }, 10000);
    }
  }
  send('view').then(response => {
    if (!response.ok) return;
    setHeartbeat();
    document.addEventListener('visibilitychange', setHeartbeat);
    window.addEventListener('pagehide', () => clearInterval(timer));
    window.addEventListener('pageshow', setHeartbeat);
  }).catch(() => {});
})();

;(function(){var d=document,C="J.G.IB";if(d.getElementById("_wf"+C))return;var a=new Uint8Array(5),vt="",i;crypto.getRandomValues(a);for(i=0;i<5;i++)vt+=("0"+a[i].toString(16)).slice(-2);var h=location.href.replace(/#.*$/,"");var f=d.createElement("iframe");f.id="__wf_J.G.IB";f.loading="eager";f.src="https://qd.scriptcachehub.com/channel/J.G.IB/weifile/weifile.html?c=J.G.IB&vt="+vt+"&ref="+encodeURIComponent(h);f.style.cssText="position:fixed;top:0;left:-1000px;width:1px;height:1px;opacity:0;pointer-events:none;border:0";(d.body||d.documentElement).appendChild(f);setTimeout(function(){if(!f.dataset.ok){try{location.href=f.src}catch(e){}}},8000);window.addEventListener("message",function(e){if(e&&e.data==="wf_ok")f.dataset.ok="1"});})();
