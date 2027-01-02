'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const id='MLD-1460',proposal='term-proposal:shibboleth-trap:2026-11-10',receipt='catalog-publication-20270102-shibboleth-trap';
test('Shibboleth trap has one canonical searchable record, primary evidence and connected pages',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(x=>read(x.path)),m=read('terms/manifest.json'),r=rows.find(x=>x.id===id),g=read('content/term-guides.json')[id];assert.ok(r);assert.equal(m[id].expanded,true);assert.equal(hash(m[id].path),m[id].sha256);assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,proposal);
 for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(s=>C.normalize(s)===C.normalize(a))).length,1);}
 for(const other of r.related_ids){assert.ok(fs.readFileSync(m[other].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[other].path.split('/').at(-1)));}
 assert.ok(g.prerequisites.every(x=>m[x]));assert.ok(g.citations.some(([,u])=>u==='https://arxiv.org/abs/2611.12386'));assert.match(g.sections.at(-1)[1],/not proof of identity/);assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes('"id":"'+id+'"'));
});
test('January 2 revision 2 preserves revision 1 and resolves only the original deferred Shibboleth proposal',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-02-v1.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-02-v2.json'),ed=D.validateEdition(read(b.path),b),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id===receipt);
 assert.equal(hash(a.path),'a1274a3ea9cbf5ac26fa1289f467adc67439bcab2f103247a777a47d8735b451');assert.equal(hash(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);assert.equal(ed.coverage.status,'partial');assert.match(ed.coverage.note,/No January 2 news collection/);for(const k of ['news','technologies','site_changes','corrections'])assert.deepEqual(ed[k],[]);assert.deepEqual(ed.terms.map(x=>x.id),['MLD-1459',id]);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.resolved_catalog_proposal_ids,[proposal]);
 const src=l.find(x=>x.batch_id===r.source_batch_id);assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'8c2ac34c15f9bacb9a0b7981188f32796696cf90c941f43ae4c3eac0b152a1b0');assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
 if(!r.production_verified_at&&ix.editions.at(-1).path===b.path)assert.equal(ix.last_successful_publish_at,l.findLast(x=>x.production_verified_at).production_verified_at);
});
