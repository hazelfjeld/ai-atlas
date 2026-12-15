'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1356',proposal='term-proposal:severity-aware-factuality-evaluation:2026-12-08';
test('severity-aware factuality is a distinct searchable evaluation method with reciprocal reference links',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),manifest=json('terms/manifest.json'),guides=json('content/term-guides.json'),r=rows.find(x=>x.id===id);
 assert.equal(r.term,'Severity-aware factuality evaluation');
 for(const label of [r.term,...r.aliases]){assert.ok(core.matches(r,label));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(label))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(manifest[id].path,core.termPath(r));assert.equal(manifest[id].expanded,true);assert.equal(guides[id].citations.length,2);assert.match(JSON.stringify(guides[id]),/not the authors’ scoring formula/);
 for(const link of r.related_ids){assert.ok(read(manifest[id].path).includes(path.basename(manifest[link].path)));assert.ok(read(manifest[link].path).includes(path.basename(manifest[id].path)));}
});
test('December 15 revision 2 preserves revision 1 and resolves the source proposal exactly once',()=>{
 const ledger=json('data/daily/published-batches.json').receipts,idx=json('data/daily/index.json');const receipt=ledger.find(x=>x.batch_id==='catalog-publication-20261215-severity-aware-factuality'),source=ledger.find(x=>x.batch_id===receipt.source_batch_id);
 assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);assert.equal(source.source_batch_sha256,'4a2737c75a7b6bf8266503cc551270867f8d9aff819ec1e0b2436a60c4766eeb');
 assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(receipt.accepted_term_ids,[id]);
 const get=rev=>{const e=idx.editions.find(x=>x.date==='2026-12-15'&&x.revision===rev),b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);return daily.validateEdition(JSON.parse(b),e);};
 assert.equal(idx.editions.find(x=>x.date==='2026-12-15'&&x.revision===1).sha256,'6c638a6cad22e5558c762628cec312ae8e6afdaed6a252ecd05e7ee6ab5bf1c0');const prev=get(1),next=get(2);assert.deepEqual(next.news,prev.news);assert.deepEqual(next.terms.slice(0,prev.terms.length),prev.terms);assert.deepEqual(next.terms.slice(-1).map(x=>x.id),[id]);assert.equal(next.coverage.status,'partial');
});
