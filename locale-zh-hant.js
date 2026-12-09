/* YJYQ V2: translate generated client-side labels, not data or app state. */
import {toTraditional} from './scripts/traditionalize.mjs';
const exclusions='script,style,code,pre,textarea,[translate="no"]';
function apply(root){
 if(!root)return;
 const nodes=[];
 if(root.nodeType===3)nodes.push(root);
 else if(root.nodeType===1||root.nodeType===9){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   while(walker.nextNode())nodes.push(walker.currentNode);
 }
 for(const node of nodes){
   if(!node.parentElement||node.parentElement.closest(exclusions))continue;
   const converted=toTraditional(node.nodeValue);
   if(converted!==node.nodeValue)node.nodeValue=converted;
 }
 if(root.nodeType===1&&root.matches?.('input,button,[aria-label],[title]'))translateAttributes(root);
 if(root.querySelectorAll)root.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(translateAttributes);
}
function translateAttributes(element){
 for(const attr of ['placeholder','title','aria-label','alt']){
   if(element.hasAttribute(attr)){
     const v=element.getAttribute(attr),translated=toTraditional(v);
     if(v!==translated)element.setAttribute(attr,translated);
   }
 }
}
apply(document.body);
const observer=new MutationObserver(records=>{
 for(const record of records){
   if(record.type==='characterData')apply(record.target);
   for(const node of record.addedNodes)apply(node);
 }
});
observer.observe(document.body,{subtree:true,childList:true,characterData:true});
