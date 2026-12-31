'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('compression debt is a distinct source-reviewed formal-proof metric with immutable cumulative publication',()=>{
 const id='MLD-1447',proposal='term-proposal:compression-debt-formal-proofs:2026-12-04',path='data/daily/editions/2026-12-30-v5.json';
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path));
 const r=rows.find(x=>x.id===id);assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>a.toLowerCase()==='compression debt')).length,1);assert.ok(r.related_ids.every(i=>rows.some(x=>x.id===i)));
 const g=read('content/term-guides.json')[id];assert.match(g.sections[0][1],/D - T/);assert.match(g.sections[3][1],/not a causal effect/);assert.equal(read('terms/manifest.json')[id].expanded,true);
 const old=read('data/daily/editions/2026-12-30-v4.json'),cur=read(path),index=read('data/daily/index.json'),ref=index.editions.find(e=>e.path===path);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex'),ref.sha256);assert.equal(fs.statSync(path).size,ref.bytes);for(const k of ['news','technologies','site_changes','corrections'])assert.deepEqual(cur[k],old[k]);assert.deepEqual(cur.terms.slice(0,-1),old.terms);assert.equal(cur.terms.at(-1).id,id);
 const ledger=read('data/daily/published-batches.json').receipts,receipt=ledger.find(x=>x.batch_id==='catalog-publication-20261230-compression-debt'),source=ledger.find(x=>x.batch_id===receipt.source_batch_id);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);assert.deepEqual(receipt.accepted_news_ids,[]);assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
});
