'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const additions=[['MLD-1351','Full-duplex voice interaction','term-proposal:full-duplex-voice-interaction:2026-12-09'],['MLD-1352','Covisibility (view synthesis)','term-proposal:covisibility:2026-12-09']];
test('deferred voice and vision methods have unique searchable routes, primary sources and reciprocal links',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),manifest=json('terms/manifest.json'),guides=json('content/term-guides.json'),refs=json('data/dictionary-sources.json');
 for(const [id,name,proposal] of additions){
  const r=rows.find(x=>x.id===id);assert.equal(r.term,name);
  for(const label of [name,...r.aliases]){assert.ok(core.matches(r,label));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(label))).length,1);}
  assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(manifest[id].path,core.termPath(r));assert.equal(manifest[id].expanded,true);assert.ok(guides[id].sections.length>=5);
  assert.ok(r.source_ids.every(id=>refs.some(s=>s.id===id&&s.url===r.reference_url)));
  for(const link of r.related_ids){assert.ok(read(manifest[id].path).includes(path.basename(manifest[link].path)));assert.ok(read(manifest[link].path).includes(path.basename(manifest[id].path)));}
 }
});
test('revision five retains original news, all prior terms and exact earlier archive; each proposal resolved once',()=>{
 const ledger=json('data/daily/published-batches.json').receipts,idx=json('data/daily/index.json');const receipt=ledger.find(x=>x.batch_id==='catalog-publication-20261214-duplex-covisibility'),source=ledger.find(x=>x.batch_id===receipt.source_batch_id);
 assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);assert.equal(source.source_batch_sha256,'38fe669cc766f4199a002f616e1cc15dcb1db7c9aed3e2e95fb01fbd2a7f5c09');
 for(const [id,,proposal] of additions){assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.ok(receipt.accepted_term_ids.includes(id));}
 const get=rev=>{const e=idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===rev),b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);return daily.validateEdition(JSON.parse(b),e);};
 assert.equal(idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===4).sha256,'4112f0590a3ca55f3127efeed9b102097fc67c22e38560b9041b5d2223bca68b');
 const prev=get(4),next=get(5);assert.deepEqual(next.news,prev.news);assert.deepEqual(next.terms.slice(0,prev.terms.length),prev.terms);assert.deepEqual(next.terms.slice(-2).map(x=>x.id),additions.map(x=>x[0]));assert.equal(next.coverage.status,'partial');
});
