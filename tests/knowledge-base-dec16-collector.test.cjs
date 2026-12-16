'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const ids=['MLD-1364','MLD-1365'],proposals=['term-proposal:hutchinson-trace-estimator','term-proposal:weight-space-learning'];
test('December 16 concepts have unique aliases, detailed guides, stable URLs and reciprocal links',()=>{
 const p=json('publication.json'),rows=p.extensions.terms.flatMap(x=>json(x.path)),m=json('terms/manifest.json'),g=json('content/term-guides.json');
 for(const [i,id] of ids.entries()){const r=rows.find(x=>x.id===id);assert.ok(r);for(const label of [r.term,...r.aliases]){assert.ok(core.matches(r,label));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(label))).length,1);}
 assert.ok(p.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposals[i]));assert.equal(m[id].path,core.termPath(r));assert.equal(m[id].expanded,true);assert.ok(g[id].sections.length>=5);assert.ok(g[id].citations.length>=2);
 for(const l of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[l].path)));assert.ok(read(m[l].path).includes(path.basename(m[id].path)));}}
});
test('December 16 fresh edition retains certified additions and consumes its queue batch exactly once',()=>{
 const index=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,receipt=ledger.find(x=>x.batch_id==='atlas-daily-20261216-141919z-source-review-a');assert.ok(receipt);assert.equal(ledger.filter(x=>x.batch_id===receipt.batch_id).length,1);assert.equal(receipt.source_batch_sha256,'0e1b68995b33b7195219b7c5ec761ed87696af56de22ff3d647fbdcfb8112ac0');assert.equal(receipt.source_batch_bytes,37759);assert.deepEqual(receipt.accepted_term_ids,ids);
 const get=rev=>{const e=index.editions.find(x=>x.date==='2026-12-16'&&x.revision===rev),b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);return daily.validateEdition(JSON.parse(b),e);};
 assert.equal(index.editions.find(x=>x.date==='2026-12-16'&&x.revision===2).sha256,'dad96f2c16eebd12192d70a8ba2b727e2f93c58bc63b702afad28010ee937d7c');const before=get(2),after=get(3);assert.deepEqual(after.terms.slice(0,before.terms.length),before.terms);assert.deepEqual(after.terms.slice(-2).map(x=>x.id),ids);assert.equal(after.news.length,8);assert.equal(after.coverage.status,'partial');assert.deepEqual(after.news.map(x=>x.id),receipt.accepted_news_ids);assert.equal(after.corrections.length,0);
});
