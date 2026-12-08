(() => {
 const current=document.currentScript;if(!current)return;
 const root=new URL('.',current.src);
 const target=document.querySelector('#home')||document.querySelector('main');
 if(!target)return;
 fetch(new URL('admin/public/content.json',root),{cache:'no-store',credentials:'omit',redirect:'error'})
 .then(r=>{if(!r.ok)throw Error();return r.json()})
 .then(data=>{
  if(data.version!==1||!Array.isArray(data.items))return;
  const items=data.items.filter(x=>x&&['notice','article'].includes(x.kind)&&typeof x.title==='string'&&typeof x.body==='string').slice(0,500);
  if(!items.length||document.getElementById('managed-content'))return;
  items.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const box=document.createElement('section');box.id='managed-content';box.className='card';box.setAttribute('aria-labelledby','managed-content-heading');
  const heading=document.createElement('h2');heading.id='managed-content-heading';heading.textContent='网站公告与文章';box.append(heading);
  for(const item of items){
   const article=document.createElement('details');article.className='managed-content-item';
   const summary=document.createElement('summary');summary.textContent=(item.kind==='notice'?'公告 · ':'文章 · ')+item.title.slice(0,120);
   const text=document.createElement('p');text.textContent=item.body.slice(0,20000);text.style.whiteSpace='pre-wrap';
   article.append(summary,text);
   if(item.kind==='notice')article.open=true;
   box.append(article);
  }
  const style=document.createElement('style');style.textContent='#managed-content{margin:18px 0;padding:20px}#managed-content h2{font-size:18px;margin:0 0 14px}.managed-content-item{border-top:1px solid #8b95a833;padding:14px 0}.managed-content-item summary{font-size:16px;font-weight:600;cursor:pointer;line-height:1.7}.managed-content-item p{font-size:16px;line-height:1.9;overflow-wrap:anywhere;margin:12px 0 0}';
  document.head.append(style);target.prepend(box);
 }).catch(()=>{});
})();
