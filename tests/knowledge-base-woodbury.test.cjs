'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const C=require('../core.js'),D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const id='MLD-1440',proposal='term-proposal:woodbury-matrix-identity';
test('Woodbury is a unique searchable concept with reciprocal links and a worked inverse',()=>{
 const p=read('publication.json'),all=p.extensions.terms.flatMap(f=>read(f.path)),r=all.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.equal(all.length,p.published_counts.terms);assert.ok(r);for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(all.filter(x=>[x.term,...x.aliases].some(b=>C.normalize(b)===C.normalize(a))).length,1);}
 assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,proposal);assert.equal(m[id].path,C.termPath(r));assert.ok(m[id].expanded);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const k of r.related_ids){assert.ok(all.some(x=>x.id===k));assert.ok(fs.readFileSync(m[k].path,'utf8').includes(path.basename(m[id].path)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));assert.ok(fs.readFileSync('terms/index.html','utf8').includes(path.basename(m[id].path)));assert.match(g.sections.map(x=>x[1]).join(' '),/11\/6/);
 const a=[[3,1],[1,4]],inv=[[4/11,-1/11],[-1/11,3/11]];for(let i=0;i<2;i++)for(let j=0;j<2;j++)assert.ok(Math.abs(a[i][0]*inv[0][j]+a[i][1]*inv[1][j]-(i===j?1:0))<1e-12);
});
test('Woodbury resolves one deferred proposal without replacing the prior news edition',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261229-woodbury-matrix-identity'),src=ledger.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_news_ids,[]);
 const a=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-29-v3.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-29-v4.json'),raw=fs.readFileSync(b.path);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(a.path)).digest('hex'),'bbc06add69f7c52adbe3a6f63db758610f982425c8032db94ca23ee9a1445ec4');assert.equal(raw.length,b.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),b.sha256);const old=read(a.path),e=D.validateEdition(JSON.parse(raw),b);for(const k of ['news','technologies','corrections','site_changes','coverage'])assert.deepEqual(e[k],old[k]);assert.deepEqual(e.terms.slice(0,-1),old.terms);assert.equal(e.terms.at(-1).id,id);assert.equal(ix.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
