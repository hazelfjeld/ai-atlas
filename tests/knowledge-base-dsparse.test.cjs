'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const C=require('../core.js'),D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const id='MLD-1441',proposal='term-proposal:dsparse:2612.45354';
test('DSparse is a unique searchable technique with reciprocal references and bounded evidence',()=>{
 const p=read('publication.json'),all=p.extensions.terms.flatMap(f=>read(f.path)),r=all.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.equal(all.length,p.published_counts.terms);assert.ok(r);for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(all.filter(x=>[x.term,...x.aliases].some(b=>C.normalize(b)===C.normalize(a))).length,1);}
 assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,proposal);assert.equal(m[id].path,C.termPath(r));assert.ok(m[id].expanded);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const k of r.related_ids){assert.ok(all.some(x=>x.id===k));assert.ok(fs.readFileSync(m[k].path,'utf8').includes(path.basename(m[id].path)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));assert.ok(fs.readFileSync('terms/index.html','utf8').includes(path.basename(m[id].path)));assert.match(g.sections.map(x=>x[1]).join(' '),/single-request/);assert.match(r.caveat,/Batched serving/);
});
test('DSparse resolves one deferred proposal and preserves the prior edition',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261229-dsparse'),src=ledger.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_news_ids,[]);
 const a=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-29-v4.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-29-v5.json'),raw=fs.readFileSync(b.path);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(a.path)).digest('hex'),'0d89312001b1d6ca6e5bdc2ebabb5d81e4b739a78b60557681b4e8bb5f5736a9');assert.equal(raw.length,b.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),b.sha256);const old=read(a.path),e=D.validateEdition(JSON.parse(raw),b);for(const k of ['news','technologies','corrections','site_changes','coverage'])assert.deepEqual(e[k],old[k]);assert.deepEqual(e.terms.slice(0,-1),old.terms);assert.equal(e.terms.at(-1).id,id);assert.equal(ix.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
