'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../core.js');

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
  const location = new URL('https://aiupdates.app/' + file.replace('.js','.html') + '?q=active+filter&keep=yes' + hash);
  const state = {existing:true};
  const history = {state,replaceState(next,title,url){assert.equal(next,state); location.href=url;}};
  const records = [{id},{id:other}];
  const matching = visible ? [records[0]] : [records[1]];
  const counts = {render:0,open:0};
  const open = ()=>{if(matching.some(r=>r.id===id)) counts.open++;};
  const render = ()=>{counts.render++; matching.splice(0,matching.length,...records);};
  const helpers = source.slice(source.indexOf('function collectionFields()'),source.indexOf('async function '+(file==='technologies.js'?'start':'load')+'()'));
  const navigate = Function('location','catalogReady','records',collection,'$','render',anchor,'window','history',
    helpers+'\n'+source.slice(start,end)+'\nreturn navigateRecordHash;')(location,ready,records,matching,k=>controls[k],render,open,{AtlasCore:core},history);
  return {navigate,location,counts,values:()=>keys.map(k=>controls[k].value)};
 }
 test(file+' opens a known deep link hidden by active filters',()=>{
  for(const hash of ['#'+id,'#%'+id.charCodeAt(0).toString(16)+id.slice(1)]) {
   const x=fixture(hash);x.navigate();
   assert.deepEqual(x.counts,{render:1,open:1});
   assert.deepEqual(x.values(),keys.map(()=> ''));
   assert.equal(x.location.searchParams.has('q'),false);
   assert.equal(x.location.searchParams.get('keep'),'yes');
   assert.equal(decodeURIComponent(x.location.hash.slice(1)),id);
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

test('ordinary Playbooks filtering never reopens or scrolls to an older record fragment',()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','playbooks.js'),'utf8');
 const code=source.slice(source.indexOf('function render()'),source.indexOf('async function load()'));
 const records=[{id:'PB-01',tags:['one']},{id:'PB-02',tags:['two']}];
 const controls={search:{value:''},tag:{value:''},status:{},
   'playbook-results':{replaceChildren(...rows){this.rows=rows;},append(row){this.rows.push(row);}}};
 let anchors=0;
 const render=Function('catalogReady','records','matching','$','playbookMatches','drawRecord','el','restoreAnchor',
   code+'\nreturn render;')(true,records,[],k=>controls[k],(r,q)=>r.id.includes(q),r=>r,()=>({empty:true}),()=>{anchors++;});
 for(const [query,tag,expected] of [['PB-01','',['PB-01']],['','one',['PB-01']],['PB-02','',['PB-02']],['','',['PB-01','PB-02']]]){
   controls.search.value=query;controls.tag.value=tag;render();
   assert.deepEqual(controls['playbook-results'].rows.map(r=>r.id),expected);
   assert.equal(anchors,0,'filtering must not trigger fragment navigation');
 }
 assert.match(source,/catalogReady = true;[\s\S]*?else \{ restoreCollectionFilters\(\); render\(\); \}\s*navigateRecordHash\(\);/,
   'initial page load still honors direct record links');
});
