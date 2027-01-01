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
test('rolling additions use canonical date added, deduplicate, exclude future, invalid and unknown records',()=>{
  const result=monthlyConceptAdditions(terms,publication,new Date('2026-12-21T04:00:00Z'));
  assert.equal(result.start,'2026-11-21');
  assert.equal(result.today,'2026-12-20');
  assert.equal(result.label,'Nov 21, 2026 – Dec 20, 2026');
  assert.deepEqual([...result.dates],[['MLD-0001','2026-12-14'],['MLD-0002','2026-11-30']]);
});
test('30 inclusive days cross the year boundary and roll at Chicago midnight',()=>{
  const before=monthlyConceptAdditions(terms,publication,new Date('2027-01-01T05:59:59Z'));
  assert.equal(before.start,'2026-12-02');
  assert.equal(before.today,'2026-12-31');
  const next=monthlyConceptAdditions(terms,publication,new Date('2027-01-01T06:00:00Z'));
  assert.equal(next.start,'2026-12-03');
  assert.equal(next.today,'2027-01-01');
  assert.deepEqual([...next.dates],[['MLD-0001','2026-12-14'],['MLD-0003','2026-12-21'],['MLD-0005','2027-01-01']]);
  const boundary={catalog_additions:{terms:[{id:'MLD-0001',date_added:'2026-12-02'},{id:'MLD-0002',date_added:'2026-12-03'}]}};
  assert.deepEqual([...monthlyConceptAdditions(terms,boundary,new Date('2027-01-01T18:00:00Z')).dates],[['MLD-0002','2026-12-03']]);
});
test('empty or older catalog has a real empty state',()=>{
  assert.equal(monthlyConceptAdditions(terms,{},new Date('2026-12-20T18:00:00Z')).dates.size,0);
});
test('dictionary filter is shareable, uses canonical records and supports offline parity',()=>{
  for(const file of ['app.js','downloads/Atlas_Demo_Offline.html']) {
    const source=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
    assert.ok(source.includes('New concepts in the last month'));
    assert.ok(source.includes('#/dictionary?added=this-month'));
    assert.ok(source.includes("state.added==='this-month')rows=rows.filter(r=>conceptMonth.dates.has(r.id))"));
    assert.ok(source.includes("conceptMonth.dates.get(b.id).localeCompare(conceptMonth.dates.get(a.id))"));
    assert.ok(source.includes('No concepts added in the last 30 days yet.'));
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
  assert.deepEqual(run('dictionary',{added:'this-month'}),['MLD-0003','MLD-0002','MLD-0001','MLD-0004']);
  assert.deepEqual(run('dictionary',{added:'this-month',q:'Beta'}),['MLD-0002']);
  assert.deepEqual(run('dictionary',{added:'this-month',topic:'Training'}),['MLD-0002','MLD-0001','MLD-0004']);
  assert.equal(run('dictionary',{}).length,4);
  assert.equal(run('technologies',{added:'this-month'}).length,4);
});
test('script-free monthly dictionary route preserves shared navigation and links to dated native list',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const publication=JSON.parse(read('publication.json'));
 const rows=publication.extensions.terms.flatMap(f=>JSON.parse(read(f.path)));
 const latest=publication.catalog_additions.terms.map(x=>x.date_added).sort().at(-1);
 const month=monthlyConceptAdditions(rows,publication,new Date(latest+'T18:00:00Z'));
 const section=read('terms/index.html').split('id="recent-concepts">')[1].split('</section>')[0];
 assert.ok(section.includes(month.start+' – '+month.today));assert.ok(section.includes('30 days ending on the latest cataloged addition in this build'));
 const ids=[...section.matchAll(/href="(MLD-\d{4})-[^"]+\.html"/g)].map(m=>m[1]);
 assert.deepEqual(ids,[...month.dates.keys()].sort((a,b)=>month.dates.get(b).localeCompare(month.dates.get(a))||b.localeCompare(a)));
 const active='html:has(.nojs-primary-routes > .notice[id="/dictionary?added=this-month"]:target)';
 for(const [file,dest] of [['index.html','terms/index.html#recent-concepts'],['downloads/Atlas_Demo_Offline.html','https://aiupdates.app/terms/index.html#recent-concepts']]){
  const html=read(file),fallback=html.split('id="/dictionary?added=this-month">')[1].split('</section>')[0];
  assert.ok(fallback.includes('href="'+dest+'"'));assert.ok(fallback.includes('aria-current="location">Concept dictionary'));
  assert.ok(html.includes(active+' .atlas-hash-context > [data-atlas-hash-context~="dictionary"]{display:inline}'));
 }
 const css=read('site-chrome.css');assert.ok(css.includes(active+' #navigation a.nav-link[data-view="dictionary"]'));assert.ok(css.includes(active+' .discover-mobile-chrome .site-mobile-chrome__menu > a[href="#/dictionary"]'));
});
