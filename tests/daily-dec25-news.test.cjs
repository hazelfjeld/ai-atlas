'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('December 25 editorial batch is cumulative, source-reviewed and traceable',()=>{
 const ix=read('data/daily/index.json'),a=ix.editions.find(x=>x.date==='2026-12-25'&&x.revision===2),b=ix.editions.find(x=>x.date==='2026-12-25'&&x.revision===3),e=read(b.path),old=read(a.path),ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='atlas-daily-20261225-145541z-source-review-a');
 assert.equal(digest(a.path),'8a3bb02f83b056bd06b4b00e2386979dc53f72c5cd2652d691bb4e0b9a627c7d');assert.equal(digest(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);D.validateEdition(e,b);
 assert.equal(r.source_batch_sha256,'5011e85fd0ce7cf3632b37f2c1bc1e31fa87323f74cff08b655dd639ccc1e968');assert.equal(r.source_batch_bytes,35091);assert.equal(ledger.filter(x=>x.batch_id===r.batch_id).length,1);
 assert.deepEqual(e.terms,old.terms);assert.deepEqual(e.technologies,old.technologies);assert.deepEqual(e.site_changes,old.site_changes);
 assert.equal(e.news.length,10);assert.equal(e.corrections.length,1);assert.equal(e.coverage.status,'partial');assert.deepEqual(e.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(e.corrections.map(x=>x.id),r.accepted_correction_ids);assert.equal(r.deferred_catalog_proposal_ids.length,3);
 const prior=ix.editions.slice(0,ix.editions.indexOf(b)).flatMap(x=>read(x.path).news);
 for(const n of e.news){assert.ok(!prior.some(p=>p.id===n.id||p.source_record_id===n.source_record_id||p.source_url===n.source_url),n.id);assert.ok(n.publication_date<=e.edition_date);}
 assert.ok(prior.some(x=>x.id===e.corrections[0].target_id));assert.equal(e.corrections[0].correction_type,'material_update_not_retraction');
 if(ix.editions.at(-1)===b&&!r.production_verified_at)assert.equal(ix.last_successful_publish_at,'2026-12-25T14:27:04Z');
});
