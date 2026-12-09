/* YJYQ responsive text-size control; one accessible control cycles through 3 sizes. */
(()=>{
 const key='yjyq-font-size';
 const sizes=[0,2,4];
 let level=1;
 try{
  const stored=Number(localStorage.getItem(key));
  if(Number.isInteger(stored)&&stored>=0&&stored<sizes.length)level=stored;
 }catch{}
 const label=['A','A+','A++'];
 function apply(){
  document.body.style.setProperty('--font-step',sizes[level]+'px');
  document.documentElement.dataset.fontSize=String(level);
  const button=document.querySelector('[data-font-size-toggle]');
  if(button){
   button.textContent=label[level];
   button.setAttribute('aria-label','調整字體大小，目前第'+(level+1)+'級，共3級，點擊切換');
   button.setAttribute('title','字體大小 '+(level+1)+'/3');
  }
 }
 function install(){
  const header=document.querySelector('.topbar');
  if(!header)return;
  let button=header.querySelector('[data-font-size-toggle]');
  if(!button){
   button=document.createElement('button');
   button.type='button';
   button.className='icon-btn font-size-toggle';
   button.dataset.fontSizeToggle='';
   button.addEventListener('click',()=>{
    level=(level+1)%sizes.length;
    try{localStorage.setItem(key,String(level));}catch{}
    apply();
   });
   const language=header.querySelector('[data-language-toggle]');
   const theme=header.querySelector('#themeBtn');
   header.insertBefore(button,language||theme||null);
  }
  apply();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});
 else install();
})();
