'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('DA8W4 is a unique searchable new catalog entry with source provenance and bidirectional links',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),id='MLD-1403',r=rows.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.ok(r); assert.equal(rows.filter(x=>[x.term,...x.aliases].some(n=>n.toLowerCase()==='da8w4')).length,1);
 assert.equal(rows.filter(x=>C.matches(x,'DA8W4')).sort((a,b)=>C.relevance(b,'DA8W4')-C.relevance(a,'DA8W4'))[0].id,id);
 assert.ok(g.sections.length>=6); assert.equal(g.citations.length,3); assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));
});
test('December 23 v4 retains immutable news and resolves only the deferred DA8W4 proposal',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===3),b=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===4),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'7e3e2363c06fdf774b8c47d79852971c96198cdba49fe6a586a9947c3d1f74d2');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes'])assert.deepEqual(after[k],before[k]);assert.deepEqual(after.terms.slice(0,-1),before.terms);assert.equal(after.terms.at(-1).id,'MLD-1403');
 for(const k of ['start','end','status','sources_failed'])assert.deepEqual(after.coverage[k],before.coverage[k]);assert.deepEqual(after.coverage.sources_checked.slice(0,-3),before.coverage.sources_checked);
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261223-da8w4'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,'b61c7dd1361f44088923f82ab0585f025a949c34b6d0a79474929edc51d79b71');assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_bytes,47064);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1403']);assert.deepEqual(r.resolved_catalog_proposal_ids,['term-proposal:da8w4:2026-12-06']);assert.ok(src.deferred_catalog_proposal_ids.includes('term-proposal:da8w4:2026-12-06'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:da8w4:2026-12-06')).length,1);
});
