'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('December 27 encyclopedia additions preserve news and resolve only the accepted proposals',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-27-v2.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-27-v3.json');
 const raw=fs.readFileSync(b.path);assert.equal(raw.length,b.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),b.sha256);
 const p=read(a.path),e=D.validateEdition(JSON.parse(raw),b);for(const k of ['news','site_changes','technologies','corrections','coverage'])assert.deepEqual(e[k],p[k]);
 const ids=['MLD-1428','MLD-1429'],terms=read('data/terms-98.json'),pub=read('publication.json'),guide=read('content/term-guides.json'),manifest=read('terms/manifest.json');assert.deepEqual(terms.map(x=>x.id),ids);assert.deepEqual(e.terms.slice(-2).map(x=>x.id),ids);
 const l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261227-svgd-cdlm-solver'),s=l.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.equal(r.source_batch_bytes,s.source_batch_bytes);assert.deepEqual(r.accepted_term_ids,ids);assert.deepEqual(r.accepted_news_ids,[]);assert.ok(r.resolved_catalog_proposal_ids.every(x=>s.deferred_catalog_proposal_ids.includes(x)));assert.equal(l.filter(x=>x.batch_id===r.batch_id).length,1);
 for(const term of terms){const item=e.terms.find(x=>x.id===term.id),entry=manifest[term.id];assert.equal(entry.path,item.catalog_path);assert.ok(entry.expanded);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(entry.path)).digest('hex'),entry.sha256);assert.ok(guide[term.id].sections.length>=4);assert.ok(pub.catalog_additions.terms.some(x=>x.id===term.id&&x.source_proposal_id===item.source_record_id));assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(term.id));}
 if(!r.production_verified_at&&ix.editions.at(-1)===b)assert.equal(ix.last_successful_publish_at,s.production_verified_at);
});
