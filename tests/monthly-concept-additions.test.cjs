const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {monthlyConceptAdditions} = require('../core.js');
const terms = ['MLD-0001','MLD-0002','MLD-0003','MLD-0004','MLD-0005','MLD-0006'].map(id => ({id}));
const publication = {catalog_additions:{terms:[
  {id:'MLD-0001',date_added:'2026-12-14'},
  {id:'MLD-0001',date_added:'2026-12-20'},
  {id:'MLD-0002',date_added:'2026-11-30'},
  {id:'MLD-0002',date_added:'2026-12-19'},
  {id:'MLD-0003',date_added:'2026-12-21'},
  {id:'MLD-0004',date_added:'2026-12-32'},
  {id:'MLD-0005',date_added:'2027-01-01'},
  {id:'MLD-9999',date_added:'2026-12-20'}
],technologies:[{id:'MLD-0006',date_added:'2026-12-20'}]}};
test('monthly additions use canonical date added, deduplicate, exclude future, invalid and unknown records',()=>{
  const result=monthlyConceptAdditions(terms,publication,new Date('2026-12-21T04:00:00Z'));
  assert.equal(result.label,'December 2026');
  assert.equal(result.month,'2026-12');
  assert.deepEqual([...result.dates],[['MLD-0001','2026-12-14']]);
});
test('calendar month rolls over at Chicago midnight, not UTC midnight',()=>{
  assert.equal(monthlyConceptAdditions(terms,publication,new Date('2027-01-01T05:59:59Z')).month,'2026-12');
  const next=monthlyConceptAdditions(terms,publication,new Date('2027-01-01T06:00:00Z'));
  assert.equal(next.month,'2027-01');
  assert.deepEqual([...next.dates],[['MLD-0005','2027-01-01']]);
});
test('empty or older catalog has a real empty state',()=>{
  assert.equal(monthlyConceptAdditions(terms,{},new Date('2026-12-20T18:00:00Z')).dates.size,0);
});
test('dictionary filter is shareable, uses canonical records and supports offline parity',()=>{
  for(const file of ['app.js','downloads/Atlas_Demo_Offline.html']) {
    const source=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
    assert.ok(source.includes('New concepts this month'));
    assert.ok(source.includes('#/dictionary?added=this-month'));
    assert.ok(source.includes("state.added==='this-month')rows=rows.filter(r=>conceptMonth.dates.has(r.id))"));
    assert.ok(source.includes("conceptMonth.dates.get(b.id).localeCompare(conceptMonth.dates.get(a.id))"));
    assert.ok(source.includes('No concepts added this month yet.'));
  }
});
test('actual dictionary collection filtering is newest-first, searchable, and does not change other views',()=>{
  const vm=require('node:vm');
  const C=require('../core.js');
  const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
  const start=app.indexOf('function filterRows(){');
  const end=app.indexOf('function renderCollection(){',start);
  assert.ok(start>=0&&end>start);
  const rows=[{id:'MLD-0001',_title:'Alpha',topic:'Training'},{id:'MLD-0002',_title:'Beta',topic:'Training'},{id:'MLD-0003',_title:'Gamma',topic:'Inference'},{id:'MLD-0004',_title:'Delta',topic:'Training'}];
  const additions={catalog_additions:{terms:[{id:'MLD-0001',date_added:'2026-12-14'},{id:'MLD-0002',date_added:'2026-12-20'},{id:'MLD-0003',date_added:'2026-12-20'},{id:'MLD-0004',date_added:'2026-11-30'}]}};
  const month=C.monthlyConceptAdditions(rows,additions,new Date('2026-12-20T18:00:00Z'));
  const run=(view,state)=>Array.from(vm.runInNewContext(app.slice(start,end)+'\nfilterRows().map(r=>r.id)',{view,state,sets:{dictionary:rows,technologies:rows},conceptMonth:month,C,matches:C.matches,TECHNIQUE_IDS:new Set()}));
  assert.deepEqual(run('dictionary',{added:'this-month'}),['MLD-0003','MLD-0002','MLD-0001']);
  assert.deepEqual(run('dictionary',{added:'this-month',q:'Beta'}),['MLD-0002']);
  assert.deepEqual(run('dictionary',{added:'this-month',topic:'Training'}),['MLD-0002','MLD-0001']);
  assert.equal(run('dictionary',{}).length,4);
  assert.equal(run('technologies',{added:'this-month'}).length,4);
});
