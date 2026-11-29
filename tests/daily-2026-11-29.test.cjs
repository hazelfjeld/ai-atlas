const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const D=require('../daily-core.js');
test('November 29 edition retains reviewed source dates and immutable receipt',()=>{
 const index=D.validateIndex(JSON.parse(fs.readFileSync('data/daily/index.json','utf8')));
 const ledger=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8'));
 const ref=index.editions.find(x=>x.path==='data/daily/editions/2026-11-29-v1.json'); assert.ok(ref);
 const receipts=ledger.receipts.filter(x=>x.batch_id==='atlas-daily-20261129-144751z-source-review-a'); assert.equal(receipts.length,1); const r=receipts[0];
 const buf=fs.readFileSync(ref.path);assert.equal(buf.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(buf).digest('hex'),ref.sha256);assert.equal(ref.sha256,'a89462786989fc24106f2d652c6463a85c41e9ad132ab2babb25c16126f4fa54');
 assert.equal(r.source_batch_sha256,'02a6b1b910c40a785cf103716279450448c8178d3cb2f7f94c8569cb0d3992b9');assert.equal(r.source_batch_bytes,40737);
 const e=D.validateEdition(JSON.parse(buf),ref);assert.equal(e.news.length,8);assert.deepEqual(e.news.map(x=>x.id),r.accepted_news_ids);assert.equal(new Set(e.news.map(x=>x.source_url)).size,8);
 assert.equal(e.news.filter(x=>x.publication_date===e.edition_date).length,2);assert.equal(e.news.filter(x=>x.release_status==='preprint'&&x.submission_date==='2026-11-25'&&x.publication_date==='2026-11-26').length,2);
 assert.equal(e.coverage.status,'partial');assert.deepEqual([e.technologies.length,e.terms.length,e.corrections.length,r.deferred_news_ids.length,r.deferred_catalog_proposal_ids.length],[0,0,0,1,6]);
 assert.equal(index.last_successful_publish_at,[...ledger.receipts].reverse().find(x=>x.production_verified_at).production_verified_at);
 const preview=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];if(!r.production_verified_at)assert.ok(!preview.includes('href="'+ref.path+'"'));
});
