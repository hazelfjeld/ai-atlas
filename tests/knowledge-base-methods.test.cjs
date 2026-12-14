'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const core=require('../core.js');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
const expected=[['MLD-1347','Cotangent caching','term-proposal:cotangent-caching:2026-12-10'],['MLD-1348','Contrastive distillation','term-proposal:contrastive-distillation:2026-12-10']];
test('new methods remain searchable, sourced and connected to the existing encyclopedia',()=>{
 const pub=json('publication.json'), rows=pub.extensions.terms.flatMap(f=>json(f.path)), manifest=json('terms/manifest.json'), guides=json('content/term-guides.json'), refs=json('data/dictionary-sources.json');
 for(const [id,name,proposal] of expected){
  const r=rows.find(x=>x.id===id);
  assert.equal(r.term,name);
  assert.equal(rows.filter(x=>core.normalize(x.term)===core.normalize(name)).length,1);
  for(const label of [name,...r.aliases])assert.ok(core.matches(r,label));
  assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));
  assert.equal(manifest[id].path,core.termPath(r));
  assert.equal(manifest[id].expanded,true);
  assert.ok(guides[id].sections.length>=5);
  for(const ref of r.source_ids)assert.ok(refs.some(x=>x.id===ref&&x.url===r.reference_url));
  for(const link of r.related_ids){assert.ok(read(manifest[id].path).includes(path.basename(manifest[link].path)));assert.ok(read(manifest[link].path).includes(path.basename(manifest[id].path)));}
 }
 assert.ok(core.matches(rows.find(x=>x.id==='MLD-1347'),'CotCache'));
});
test('catalog expansion revision resolves each proposal once and leaves earlier evidence immutable',()=>{
 const ledger=json('data/daily/published-batches.json').receipts,idx=json('data/daily/index.json');
 const receipt=ledger.find(x=>x.batch_id==='catalog-publication-20261214-cotangent-contrastive');
 const source=ledger.find(x=>x.batch_id===receipt.source_batch_id);
 assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);
 for(const [id,,proposal] of expected){assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.ok(receipt.accepted_term_ids.includes(id));}
 const v1=idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===1);
 assert.equal(v1.sha256,'3feb35dc38822e9916273f601c7ecc85cf9f4cc8b92e6ca054ef5ac6d2c667be');
 const v2=idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===2), raw=fs.readFileSync(path.join(root,v2.path));
 assert.equal(raw.length,v2.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),v2.sha256);
 assert.equal(v2.sha256,'2a0c6ffaaac022b968c3809c331d742f1de9e7114c78709f4905e193eeed9910');
 const v3=idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===3), next=fs.readFileSync(path.join(root,v3.path));
 assert.equal(next.length,v3.bytes);assert.equal(crypto.createHash('sha256').update(next).digest('hex'),v3.sha256);
 const edition=require('../daily-core.js').validateEdition(JSON.parse(next),v3);
 assert.deepEqual(edition.news,require('../daily-core.js').validateEdition(JSON.parse(raw),v2).news);
 assert.ok(ledger.find(x=>x.batch_id==='atlas-daily-20261214-140931z-source-review-a').deferred_catalog_proposal_ids.includes(expected[0][2]));
 assert.deepEqual(edition.terms.map(x=>x.id),['MLD-1346',...expected.map(x=>x[0])]);assert.equal(edition.news.length,11);assert.equal(edition.coverage.status,'partial');
});
