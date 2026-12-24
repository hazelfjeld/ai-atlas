'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('December 24 editorial batch is cumulative, immutable and traceable',()=>{
 const idx=read('data/daily/index.json'),ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='atlas-daily-20261224-145225z-source-review-a'),before=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===2),after=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===3),a=read(after.path),b=read(before.path);
 assert.equal(hash(before.path),'7e28ec140053a242a57482cb9ac9da60dd4b4df24cc1ea61fe7782503456e9a9');assert.equal(hash(after.path),after.sha256);D.validateEdition(a,after);
 assert.equal(r.source_batch_sha256,'f2252f5233a8b6e56eef47f753b9ca0906b3b1b630747a8f56bda76eb63df77b');assert.equal(r.source_batch_bytes,44627);assert.equal(ledger.filter(x=>x.batch_id===r.batch_id).length,1);
 assert.deepEqual(a.terms,b.terms);assert.deepEqual(a.technologies,b.technologies);assert.deepEqual(a.site_changes,b.site_changes);assert.deepEqual(a.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(a.corrections.map(x=>x.id),r.accepted_correction_ids);
 assert.equal(a.news.length,11);assert.equal(a.corrections.length,1);assert.equal(r.deferred_news_ids.length,1);assert.equal(r.deferred_catalog_proposal_ids.length,4);assert.equal(a.coverage.status,'partial');
 const previous=idx.editions.slice(0,idx.editions.indexOf(after)).flatMap(x=>read(x.path).news);
 for(const n of a.news){assert.ok(!previous.some(p=>p.id===n.id||p.source_record_id===n.source_record_id||p.source_url===n.source_url),n.id);assert.ok(n.publication_date<=a.edition_date);}
 assert.ok(previous.some(x=>x.id===a.corrections[0].target_id));assert.equal(a.corrections[0].correction_type,'material_update_not_retraction');
 if(idx.editions.at(-1)===after&&!r.production_verified_at)assert.equal(idx.last_successful_publish_at,'2026-12-24T14:00:54Z');
});

 test('Certified December 24 news refresh has a matching script-free preview and exact deployment receipt',()=>{
 const idx=read('data/daily/index.json'),r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='atlas-daily-20261224-145225z-source-review-a');
 assert.ok(r.production_verified_at);assert.equal(r.production_verified_revision,3);assert.equal(r.production_commit,'27217580b10696898bed1b690b43b00274c18d8e');assert.ok(Date.parse(idx.last_successful_publish_at)>=Date.parse(r.production_verified_at));
 if(idx.editions.at(-1).date==='2026-12-24'&&idx.editions.at(-1).revision===3){const html=fs.readFileSync('whats-new.html','utf8'),fallback=html.slice(html.indexOf('id="scriptfree-daily-archive"'),html.indexOf('</section>',html.indexOf('id="scriptfree-daily-archive"')));assert.ok(fallback.includes('data-edition-date="2026-12-24"'));assert.ok(fallback.includes('href="data/daily/editions/2026-12-24-v3.json"'));assert.ok(fallback.includes('edition (11 reports total).'));assert.equal(idx.last_successful_publish_at,r.production_verified_at);}
 });
