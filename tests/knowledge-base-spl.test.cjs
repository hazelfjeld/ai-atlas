'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1361',proposal='term-proposal:success-weighted-path-length:2026-11-29';
test('SPL is an established, distinct, searchable evaluation metric with reciprocal references',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),m=json('terms/manifest.json'),r=rows.find(x=>x.id===id),guides=json('content/term-guides.json');
 assert.equal(r.term,'Success weighted by Path Length');assert.equal(r.reference_url,'https://arxiv.org/abs/1807.06757');
 for(const alias of [r.term,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(m[id].path,core.termPath(r));assert.equal(m[id].expanded,true);assert.equal(guides[id].sections.length,5);
 for(const link of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[link].path)));assert.ok(read(m[link].path).includes(path.basename(m[id].path)));}
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));assert.ok(read('terms/index.html').includes(path.basename(m[id].path)));
 assert.ok(json('data/dictionary-sources.json').some(x=>r.source_ids.includes(x.id)&&x.url===r.reference_url));
});
test('SPL publication resolves only its reviewed proposal, with immutable editions and no false fresh news',()=>{
 const idx=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261215-spl'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'02a6b1b910c40a785cf103716279450448c8178d3cb2f7f94c8569cb0d3992b9');assert.equal(r.source_batch_bytes,40737);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_term_ids,[id]);
 const before=idx.editions.find(x=>x.date==='2026-12-15'&&x.revision===5);assert.equal(before.sha256,'56d742c6c5180df6f4322f1e9ec39e91dd523d595b545d89dc44c8c5b3e8eb3d');assert.equal(crypto.createHash('sha256').update(read(before.path)).digest('hex'),before.sha256);
 const e=idx.editions.find(x=>x.date==='2026-12-15'&&x.revision===6),raw=fs.readFileSync(path.join(root,e.path));assert.equal(raw.length,e.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);const validated=daily.validateEdition(JSON.parse(raw),e);assert.equal(validated.news.length,0);assert.deepEqual(validated.terms.map(x=>x.id),[id]);assert.equal(validated.terms[0].publication_date,'2018-07-18');assert.equal(validated.coverage.status,'partial');assert.ok(fs.existsSync(path.join(root,validated.terms[0].catalog_path)));if(!r.production_verified_at)assert.equal(idx.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
