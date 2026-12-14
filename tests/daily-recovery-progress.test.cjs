'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const D=require('../daily-core.js');
const source=fs.readFileSync('whats-new.js','utf8');
const index=JSON.parse(fs.readFileSync('data/daily/index.json','utf8'));
const latest=index.editions.at(-1),prior=index.editions.at(-2);
const data={...index,editions:[prior,latest]};
function harness(){
 const nodes=new Map(),classes=new Set(),pending=[];
 function element(tag){return {tag,children:[],attributes:{},textContent:'',className:'',disabled:true,hidden:true,value:'all',classList:{add(){}},
  get childNodes(){return this.children;},append(...children){this.children.push(...children);},add(...children){this.append(...children);},replaceChildren(...children){this.children=children;},
  setAttribute(k,v){this.attributes[k]=v;},addEventListener(){}};}
 function get(id){if(!nodes.has(id))nodes.set(id,element(id));return nodes.get(id);}
 const loading=element('div');loading.className='empty collection-loading';get('edition-content').append(loading);
 get('edition-content').setAttribute('aria-busy','true');
 const response=bytes=>({ok:true,arrayBuffer:async()=>Uint8Array.from(bytes).buffer});
 const fetch=async path=>path==='data/daily/index.json'?response(Buffer.from(JSON.stringify(data))):new Promise(resolve=>pending.push({path,resolve}));
 const ctx={window:{AtlasDailyCore:{...D,chicagoDate:()=>latest.date},location:{search:'?date='+latest.date+'&revision='+latest.revision}},
  document:{getElementById:get,createElement:element,createTextNode:String,documentElement:{classList:{add:k=>classes.add(k)}}},
  fetch,AbortController,setTimeout,clearTimeout,TextDecoder,Uint8Array,crypto:webcrypto,Option:function(t,v){this.textContent=t;this.value=v;}};
 vm.runInNewContext(source.replace('void start();','globalThis.started=start();'),ctx);
 return {ctx,get,classes,pending,loading,response};
}
async function until(predicate){for(let i=0;i<100;i++){if(predicate())return;await new Promise(r=>setTimeout(r,5));}assert.fail('Timed out waiting for archive request');}
for(const succeeds of [true,false])test('automatic archive recovery retains loading until '+(succeeds?'verified fallback':'last failure'),async()=>{
 const h=harness();await until(()=>h.pending.length===1);assert.equal(h.pending[0].path,latest.path);
 const corrupt=fs.readFileSync(latest.path);corrupt[0]^=1;
 h.pending[0].resolve(h.response(corrupt));await until(()=>h.pending.length===2);
 assert.equal(h.pending[1].path,prior.path);
 assert.equal(h.get('edition-content').attributes['aria-busy'],'true');
 assert.equal(h.get('edition-content').children[0],h.loading);
 assert.equal(h.get('edition-selection-error').hidden,true);
 assert.match(h.get('edition-status').textContent,/Loading .*checking its published SHA-256/);
 assert.equal(h.get('export-verified').disabled,true);assert.equal(h.get('edition-search').disabled,true);assert.equal(h.classes.has('atlas-daily-ready'),false);
 h.pending[1].resolve(succeeds?h.response(fs.readFileSync(prior.path)):{ok:false,status:503});await h.ctx.started;
 assert.equal(h.get('edition-content').attributes['aria-busy'],'false');
 assert.equal(h.get('edition-select').disabled,false);
 if(succeeds){assert.equal(h.classes.has('atlas-daily-ready'),true);assert.equal(h.get('export-verified').disabled,false);assert.equal(h.get('edition-select').value,prior.path);assert.match(h.get('edition-status').textContent,/Skipped 1 archive revision/);}
 else{assert.equal(h.classes.has('atlas-daily-ready'),false);assert.equal(h.get('export-verified').disabled,true);assert.match(h.get('edition-content').children[0].textContent,/Edition verification failed/);assert.match(h.get('edition-status').textContent,/2 recent archive edition/);}
});
