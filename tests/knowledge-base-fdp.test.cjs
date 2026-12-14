'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const core=require('../core.js');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const json=p=>JSON.parse(read(p));
test('the reviewed f-DP record has searchable aliases, source references and bidirectional concept routes',()=>{
  const pub=json('publication.json');
  const rows=pub.extensions.terms.flatMap(f=>json(f.path));
  const item=rows.find(r=>r.id==='MLD-1346');
  assert.equal(item.term,'f-differential privacy');
  for(const alias of ['f-DP','fDP']){
    assert.ok(core.matches(item,alias));
    assert.equal(core.relevance(item,alias),9000);
    assert.equal(rows.filter(r=>r.aliases.some(a=>core.normalize(a)===core.normalize(alias))).length,1);
  }
  const refs=json('data/dictionary-sources.json');
  for(const id of item.source_ids) assert.ok(refs.some(r=>r.id===id&&r.url.startsWith('https://')));
  const manifest=json('terms/manifest.json');
  const direct=core.termPath(item);
  assert.equal(manifest[item.id].path,direct);
  assert.equal(manifest[item.id].expanded,true);
  assert.match(read(direct),/Auditing is not a proof/);
  for(const id of item.related_ids){
    assert.ok(read(direct).includes(path.basename(manifest[id].path)));
    assert.ok(read(manifest[id].path).includes(path.basename(direct)));
  }
  const additions=pub.catalog_additions.terms;
  assert.ok(additions.some(x=>x.id===item.id&&x.source_proposal_id==='term-proposal:f-differential-privacy:2026-12-11'));
});

test('catalog-only publication resolves a deferred source proposal without re-consuming its batch',()=>{
 const index=json('data/daily/index.json'), ledger=json('data/daily/published-batches.json');
 const r=ledger.receipts.find(x=>x.batch_id==='catalog-publication-20261214-f-differential-privacy');
 assert.equal(r.receipt_type,'catalog_publication');
 const source=ledger.receipts.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);
 assert.ok(source.deferred_catalog_proposal_ids.includes(r.resolved_catalog_proposal_ids[0]));
 assert.equal(ledger.receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes(r.resolved_catalog_proposal_ids[0])).length,1);
 const ref=index.editions.find(x=>x.date==='2026-12-14'&&x.revision===1);
 const raw=fs.readFileSync(path.join(root,ref.path));
 assert.equal(raw.length,ref.bytes);
 assert.equal(require('node:crypto').createHash('sha256').update(raw).digest('hex'),ref.sha256);
 const e=require('../daily-core.js').validateEdition(JSON.parse(raw),ref);
 assert.equal(e.news.length,0);assert.equal(e.coverage.status,'partial');
 assert.match(e.coverage.note,/No December 14 news collection was performed/);
 assert.equal(e.terms[0].id,'MLD-1346');assert.equal(e.terms[0].catalog_path,json('terms/manifest.json')['MLD-1346'].path);
});
