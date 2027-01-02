'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const core = require('../core.js');
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
test('cell-state conditioning retains one canonical record, searchable aliases and generated reciprocal links', () => {
  const p=read('publication.json'), m=read('terms/manifest.json'), g=read('content/term-guides.json');
  const records=p.extensions.terms.flatMap(x=>read(x.path));
  const r=records.find(x=>x.id==='MLD-1461');
  assert.equal(records.filter(x=>x.id===r.id).length,1);
  assert.equal(p.catalog_additions.terms.filter(x=>x.source_proposal_id==='term-proposal:cell-state-conditioning-genomics:2026-11-12').length,1);
  for(const name of [r.term,...r.aliases]) {
    assert.ok(core.matches(r,name));
    assert.equal(records.filter(x=>core.relevance(x,name)>=9000).length,1);
  }
  assert.equal(m[r.id].path,core.termPath(r)); assert.equal(m[r.id].expanded,true);
  const page=fs.readFileSync(m[r.id].path,'utf8');
  for(const id of [...r.related_ids,...g[r.id].prerequisites]) assert.ok(page.includes(m[id].path.split('/').at(-1)),id);
  for(const id of r.related_ids) assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[r.id].path.split('/').at(-1)),id);
  assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(r.term));
  assert.ok(fs.readFileSync('terms/index.html','utf8').includes(m[r.id].path.split('/').at(-1)));
});

test('cell-state conditioning receipt resolves one deferred proposal without changing prior news or clock', () => {
  const D=require('../daily-core.js'), crypto=require('node:crypto');
  const ix=D.validateIndex(read('data/daily/index.json')), ledger=read('data/daily/published-batches.json').receipts;
  const previous=read('data/daily/editions/2027-01-02-v3.json');
  const e=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-02-v4.json'), raw=fs.readFileSync(e.path);
  const v=D.validateEdition(JSON.parse(raw),e), r=ledger.find(x=>x.batch_id==='catalog-publication-20270102-cell-state-conditioning');
  assert.equal(raw.length,e.bytes); assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);
  for(const key of ['news','technologies','site_changes','corrections','coverage']) assert.deepEqual(v[key],previous[key]);
  assert.deepEqual(v.terms.slice(0,-1),previous.terms); assert.equal(v.terms.at(-1).id,'MLD-1461');
  assert.deepEqual(r.accepted_news_ids,[]); assert.deepEqual(r.accepted_term_ids,['MLD-1461']);
  const proposal='term-proposal:cell-state-conditioning-genomics:2026-11-12';
  assert.ok(ledger.find(x=>x.batch_id===r.source_batch_id).deferred_catalog_proposal_ids.includes(proposal));
  assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
  if(!r.production_verified_at&&ix.editions.at(-1).path===e.path) assert.equal(ix.last_successful_publish_at,'2027-01-02T16:29:38Z');
});
