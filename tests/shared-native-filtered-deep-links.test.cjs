'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

for (const [file, anchor, collection, keys, id, other] of [
 ['technologies.js','anchor','matches',['tech-search','tech-section','tech-tag','tech-stage'],'TECH-0001','TECH-0002'],
 ['playbooks.js','restoreAnchor','matching',['search','tag'],'PB-01','PB-02'],
]) {
 const source = fs.readFileSync(path.join(__dirname,'..',file),'utf8');
 const start = source.indexOf('function navigateRecordHash()');
 const end = source.indexOf("window.addEventListener('hashchange',navigateRecordHash);",start);
 assert.ok(start >= 0 && end > start);
 function fixture(hash, visible=false, ready=true) {
  const controls = Object.fromEntries(keys.map(k=>[k,{value:'active filter'}]));
  const location = {hash};
  const records = [{id},{id:other}];
  const matching = visible ? [records[0]] : [records[1]];
  const counts = {render:0,open:0};
  const open = ()=>{if(matching.some(r=>r.id===id)) counts.open++;};
  const render = ()=>{counts.render++; matching.splice(0,matching.length,...records); if(file==='playbooks.js')open();};
  const navigate = Function('location','catalogReady','records',collection,'$','render',anchor,
    source.slice(start,end)+'\nreturn navigateRecordHash;')(location,ready,records,matching,k=>controls[k],render,open);
  return {navigate,location,counts,values:()=>keys.map(k=>controls[k].value)};
 }
 test(file+' opens a known deep link hidden by active filters',()=>{
  for(const hash of ['#'+id,'#%'+id.charCodeAt(0).toString(16)+id.slice(1)]) {
   const x=fixture(hash);x.navigate();
   assert.deepEqual(x.counts,{render:1,open:1});
   assert.deepEqual(x.values(),keys.map(()=> ''));
  }
 });
 test(file+' preserves filters when the requested record is visible',()=>{
  const x=fixture('#'+id,true);x.navigate();
  assert.deepEqual(x.counts,{render:0,open:1});
  assert.deepEqual(x.values(),keys.map(()=> 'active filter'));
 });
 test(file+' ignores unknown or malformed fragments without clearing filters',()=>{
  for(const hash of ['#%GG','#',file==='technologies.js'?'#TECH-9999':'#PB-99','#not-a-record']){
   const x=fixture(hash);x.navigate();
   assert.deepEqual(x.counts,{render:0,open:0});
   assert.deepEqual(x.values(),keys.map(()=> 'active filter'));
  }
 });
 test(file+' does not navigate before catalog verification',()=>{
  const x=fixture('#'+id,false,false);x.navigate();
  assert.deepEqual(x.counts,{render:0,open:0});
  assert.deepEqual(x.values(),keys.map(()=> 'active filter'));
 });
}
