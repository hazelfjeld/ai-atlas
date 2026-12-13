'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const D=require('../daily-core.js');
const source=fs.readFileSync('whats-new.js','utf8');
function harness(fetch){
 const nodes=new Map(), classes=new Set();let reloads=0;
 function element(tag){return {tag,children:[],attributes:{},textContent:'',className:'',disabled:true,
  append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},
  setAttribute(k,v){this.attributes[k]=v;},addEventListener(){}};}
 function get(id){if(!nodes.has(id))nodes.set(id,element(id));return nodes.get(id);}
 const ctx={window:{AtlasDailyCore:D,location:{search:'?date=2026-12-13&revision=1',reload(){reloads++;}}},
  document:{getElementById:get,createElement:element,documentElement:{classList:{add:k=>classes.add(k)}}},
  fetch,AbortController,setTimeout,clearTimeout,TextDecoder,Uint8Array,crypto:webcrypto};
 assert.ok(source.includes('void start();'));
 vm.runInNewContext(source.replace('void start();','globalThis.started=start();globalThis.readVerifiedEdition=readEdition;'),ctx);
 return {ctx,get,classes,reloads:()=>reloads};
}
for(const [label,fetch] of [['HTTP failure',async()=>({ok:false,status:503})],['invalid index',async()=>({ok:true,arrayBuffer:async()=>new TextEncoder().encode('{}').buffer})]]){
 test('daily archive '+label+' offers retry without exposing unverified records',async()=>{
  const h=harness(fetch);await h.ctx.started;
  const content=h.get('edition-content'),panel=content.children[0];
  assert.equal(content.attributes['aria-busy'],'false');
  assert.equal(panel.className,'empty collection-empty');
  assert.equal(panel.children[0].textContent,'Daily archive unavailable');
  const retry=panel.children[2];assert.equal(retry.tag,'button');assert.equal(retry.type,'button');assert.equal(retry.className,'btn');assert.equal(retry.textContent,'Retry loading');
  assert.ok(!h.classes.has('atlas-daily-ready'));assert.equal(h.get('export-verified').disabled,true);assert.equal(h.get('edition-search').disabled,true);
  retry.onclick();assert.equal(h.reloads(),1);assert.equal(h.ctx.window.location.search,'?date=2026-12-13&revision=1');
 });
}
test('retry uses the unchanged byte, checksum and schema verification path',async()=>{
 const index=JSON.parse(fs.readFileSync('data/daily/index.json','utf8'));
 const entry=index.editions.at(-1),raw=fs.readFileSync(entry.path);let bytes=raw;
 const h=harness(async path=>path==='data/daily/index.json'?{ok:false,status:503}:{ok:true,arrayBuffer:async()=>Uint8Array.from(bytes).buffer});await h.ctx.started;
 const verified=await h.ctx.readVerifiedEdition(entry,true);assert.equal(verified.edition_date,entry.date);
 bytes=raw.subarray(1);await assert.rejects(h.ctx.readVerifiedEdition(entry,true),/size mismatch/);
 bytes=Buffer.from(raw);bytes[0]^=1;await assert.rejects(h.ctx.readVerifiedEdition(entry,true),/checksum mismatch/);
});
