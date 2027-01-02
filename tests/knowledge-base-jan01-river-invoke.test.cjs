'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ids=['TECH-0318','TECH-0319'],props=['tech-proposal:river-ai:river-1-base','tech-proposal:invokeai:2026-11-02'];
test('River and Invoke profiles are searchable, source-qualified, and connected in both directions',()=>{
 const p=read('publication.json'),rows=p.extensions.technologies.flatMap(f=>read(f.path)),m=read('terms/manifest.json'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 for(const [i,id] of ids.entries()){
  const r=rows.find(x=>x.id===id),route=C.technologyPath(r);assert.ok(r);assert.equal(p.catalog_additions.technologies.find(x=>x.id===id).source_proposal_id,props[i]);
  for(const n of [r.name,...r.aliases]){assert.ok(C.matches(r,n));assert.equal(rows.filter(x=>[x.name,...(x.aliases||[])].some(a=>C.normalize(a)===C.normalize(n))).length,1);}
  for(const t of r.concept_ids){assert.ok(fs.readFileSync(route,'utf8').includes('../'+m[t].path));assert.ok(fs.readFileSync(m[t].path,'utf8').includes('../'+route));assert.equal(hash(m[t].path),m[t].sha256);}
  assert.ok(offline.includes('"id":"'+id+'"'));assert.ok(r.primary_sources.length>=2);assert.ok(r.test_before_choice);
 }
 const river=rows.find(x=>x.id===ids[0]),invoke=rows.find(x=>x.id===ids[1]);assert.match(river.runtime,/5.32 TB/);assert.match(river.watch_out,/not an instruction-tuned/);assert.match(invoke.notes,/stable 7.0.2/);assert.equal(invoke.initial_release_date,null);
});
test('revision 5 retains v4 and consumes only two deferred proposals',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v4.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v5.json');assert.equal(hash(a.path),'525f44b96622a8afdeaeb4b82050e57b2fc8fe3e9204ac5aca3a88195e7ad6eb');assert.equal(hash(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);
 const old=read(a.path),e=D.validateEdition(read(b.path),b);for(const k of ['news','terms','site_changes','corrections','coverage'])assert.deepEqual(e[k],old[k]);assert.deepEqual(e.technologies.slice(0,old.technologies.length),old.technologies);assert.deepEqual(e.technologies.slice(old.technologies.length).map(x=>x.id),ids);
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20270101-river-invoke'),s=ledger.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.deepEqual(r.resolved_catalog_proposal_ids,props);assert.deepEqual(r.accepted_news_ids,[]);for(const id of props){assert.ok(s.deferred_catalog_proposal_ids.includes(id));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);}if(!r.production_verified_at&&ix.editions.at(-1).path===b.path)assert.equal(ix.last_successful_publish_at,'2027-01-01T21:30:01Z');
});
