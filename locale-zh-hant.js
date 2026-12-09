/* YJYQ Traditional-first, user-selectable bilingual interface.
 * Only translates human-visible labels. Lottery data and element IDs remain untouched. */
import {toTraditional,toSimplified} from './scripts/traditionalize.mjs';
const storageKey='yjyq-language';
let language='zh-Hant';
try{if(localStorage.getItem(storageKey)==='zh-Hans')language='zh-Hans';}catch{}
const textCache=new WeakMap(),attrCache=new WeakMap();
const attrs=['placeholder','title','aria-label','alt'];
const skip='script,style,code,pre,textarea,[translate="no"],[data-language-toggle]';
const translate=s=>language==='zh-Hans'?toSimplified(s):toTraditional(s);
let pending=false;
function updateText(node){
 const parent=node.parentElement;
 if(!parent||parent.closest(skip))return;
 const value=node.nodeValue;
 const prior=textCache.get(node);
 const original=prior&&value===prior.rendered?prior.original:value;
 const rendered=translate(original);
 textCache.set(node,{original,rendered});
 if(value!==rendered)node.nodeValue=rendered;
}
function updateAttributes(el){
 if(!el||el.nodeType!==1||el.closest(skip))return;
 let cache=attrCache.get(el);
 if(!cache){cache=new Map();attrCache.set(el,cache)}
 for(const name of attrs){
  if(!el.hasAttribute(name))continue;
  const current=el.getAttribute(name);
  const prior=cache.get(name);
  const original=prior&&current===prior.rendered?prior.original:current;
  const rendered=translate(original);
  cache.set(name,{original,rendered});
  if(current!==rendered)el.setAttribute(name,rendered);
 }
}
function visit(root){
 if(!root)return;
 if(root.nodeType===3){updateText(root);return}
 if(root.nodeType!==1&&root.nodeType!==9)return;
 if(root.nodeType===1){if(root.matches(skip))return;updateAttributes(root)}
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
  acceptNode(node){
   if(node.nodeType===1&&node.matches(skip))return NodeFilter.FILTER_REJECT;
   return NodeFilter.FILTER_ACCEPT;
  }
 });
 let node;
 while((node=walker.nextNode())){
  if(node.nodeType===3)updateText(node);
  else updateAttributes(node);
 }
}
function updateButtons(){
 // Remove old, separately-labelled Simplified/Traditional buttons if left by legacy UI.
 document.querySelectorAll('.topbar button').forEach(button=>{
  if(button.hasAttribute('data-language-toggle')||button.id==='themeBtn')return;
  if(/^(简体|簡體|繁体|繁體)$/.test((button.textContent||'').trim()))button.remove();
 });
 // A single stable toggle label, never one button per language.
 const buttons=[...document.querySelectorAll('.topbar [data-language-toggle]')];
 for(const extra of buttons.slice(1))extra.remove();
 const btn=buttons[0];
 if(!btn)return;
 if(btn.textContent!=='繁/简')btn.textContent='繁/简';
 btn.setAttribute('aria-label',language==='zh-Hant'?'当前繁体中文，点击切换为简体中文':'当前简体中文，点击切换为繁体中文');
 btn.setAttribute('title',language==='zh-Hant'?'切换到简体中文':'切換到繁體中文');
 btn.setAttribute('aria-pressed',String(language==='zh-Hans'));
}
function setLanguage(next){
 if(next!==language){
  language=next;
  try{localStorage.setItem(storageKey,language)}catch{}
 }
 document.documentElement.lang=language;
 visit(document.body);
 updateButtons();
}
function installButton(){
 const header=document.querySelector('.topbar');
 if(!header)return;
 if(header.querySelector('[data-language-toggle]')){updateButtons();return;}
 const button=document.createElement('button');
 button.type='button';
 button.className='icon-btn language-toggle';
 button.setAttribute('data-language-toggle','');
 button.addEventListener('click',()=>setLanguage(language==='zh-Hant'?'zh-Hans':'zh-Hant'));
 const theme=header.querySelector('#themeBtn');
 if(theme)theme.parentNode.insertBefore(button,theme);
 else header.appendChild(button);
 updateButtons();
}
installButton();
setLanguage(language);
const observer=new MutationObserver(records=>{
 if(pending)return;
 pending=true;
 queueMicrotask(()=>{
  pending=false;
  for(const record of records){
   if(record.type==='characterData')visit(record.target);
   else if(record.type==='childList')for(const node of record.addedNodes)visit(node);
  }
  updateButtons();
 });
});
observer.observe(document.body,{childList:true,characterData:true,subtree:true});
