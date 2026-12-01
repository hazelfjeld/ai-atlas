const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const D=require('../daily-core.js');
test('December 1 source-reviewed edition preserves immutable history and certification boundary',()=>{
 const index=D.validateIndex(JSON.parse(fs.readFileSync('data/daily/index.json','utf8')));
 const ledger=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8'));
 const ref=index.editions.find(x=>x.path==='data/daily/editions/2026-12-01-v1.json');assert.ok(ref);
 const rs=ledger.receipts.filter(x=>x.batch_id==='atlas-daily-20261201-144309z-source-review-a');assert.equal(rs.length,1);const r=rs[0];
 const buf=fs.readFileSync(ref.path);assert.equal(buf.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(buf).digest('hex'),ref.sha256);assert.equal(ref.sha256,'f0b622cf4791c21e6b4b1c20b52348f6fafde89e00382d8d486527360ae87532');
 assert.equal(r.source_batch_sha256,'bc6ae80dc4b3ae313afaa59af27ae0a1f2d11484c200a21e0a1211697a062a17');assert.equal(r.source_batch_bytes,41159);
 const e=D.validateEdition(JSON.parse(buf),ref);assert.equal(e.news.length,12);assert.deepEqual(e.news.map(x=>x.id),r.accepted_news_ids);assert.equal(new Set(e.news.map(x=>x.source_url)).size,12);
 assert.equal(e.news.filter(x=>x.publication_date===e.edition_date).length,8);
 assert.equal(e.news.filter(x=>x.release_status==='preprint'&&x.submission_date==='2026-11-30'&&x.publication_date==='2026-12-01').length,6);
 assert.ok(e.news.every(x=>x.caveat&&x.review_status.startsWith('publisher_reviewed_')));
 assert.equal(e.coverage.status,'partial');assert.deepEqual([e.technologies.length,e.terms.length,e.corrections.length,r.deferred_news_ids.length,r.deferred_catalog_proposal_ids.length],[0,0,0,0,6]);
 const norm=s=>{let u=(s||'').toLowerCase();if(u.endsWith('/'))u=u.slice(0,-1);return u.replace(/v[0-9]+$/,'');};
 for(const prior of index.editions.filter(x=>x.date<ref.date)){
  const blob=fs.readFileSync(prior.path);assert.equal(blob.length,prior.bytes);assert.equal(crypto.createHash('sha256').update(blob).digest('hex'),prior.sha256);
  for(const old of D.validateEdition(JSON.parse(blob),prior).news)for(const item of e.news){
   assert.notEqual(old.id,item.id);if(old.source_record_id)assert.notEqual(old.source_record_id,item.source_record_id);assert.notEqual(norm(old.source_url),norm(item.source_url));
  }
 }
 assert.equal(index.last_successful_publish_at,[...ledger.receipts].reverse().find(x=>x.production_verified_at).production_verified_at);
 const preview=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];if(!r.production_verified_at)assert.ok(!preview.includes('href="'+ref.path+'"'));
});
