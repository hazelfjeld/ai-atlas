'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const id='MLD-1459',proposal='term-proposal:procedural-3d-representation:2026-11-09';
test('procedural 3D has one canonical searchable record, primary sources, reciprocal pages and offline parity',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(x=>read(x.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id],r=rows.find(x=>x.id===id);assert.ok(r);assert.equal(m[id].expanded,true);assert.equal(hash(m[id].path),m[id].sha256);assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,proposal);
 for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(s=>C.normalize(s)===C.normalize(a))).length,1);}
 for(const other of r.related_ids){assert.ok(fs.readFileSync(m[other].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[other].path.split('/').at(-1)));}
 assert.ok(g.prerequisites.every(x=>m[x]));assert.equal(g.citations.length,4);assert.match(g.sections.at(-1)[1],/Syntax validity does not establish/);assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes('"id":"'+id+'"'));
});
test('January 2 catalog-only edition preserves January 1 and consumes only its deferred proposal',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v6.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-02-v1.json'),ed=D.validateEdition(read(b.path),b),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20270102-procedural-3d');
 assert.equal(hash(a.path),'822fd19f3ffe38af728fed275ea0dbddf38f7ba9cbd574197f790dd81f31fcf0');assert.equal(hash(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);assert.equal(ed.coverage.status,'partial');assert.match(ed.coverage.note,/No January 2 news collection/);for(const k of ['news','technologies','site_changes','corrections'])assert.deepEqual(ed[k],[]);assert.deepEqual(ed.terms.map(x=>x.id),[id]);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.resolved_catalog_proposal_ids,[proposal]);
 const src=l.find(x=>x.batch_id===r.source_batch_id);assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'0bd4d50eb8a3d9aafbedaaf81227ef87594f96651cafcc4470818f5b8b273f29');assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
 if(!r.production_verified_at&&ix.editions.at(-1).path===b.path)assert.equal(ix.last_successful_publish_at,l.findLast(x=>x.production_verified_at).production_verified_at);
});
