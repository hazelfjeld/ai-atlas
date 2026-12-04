const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const D=require('../daily-core.js');
test('December 4 combined edition preserves both batch receipts, source dates and certification clock',()=>{
 const index=D.validateIndex(JSON.parse(fs.readFileSync('data/daily/index.json','utf8')));
 const entry=index.editions.find(e=>e.date==='2026-12-04'&&e.revision===1);
 assert.ok(entry);const raw=fs.readFileSync(entry.path);
 assert.equal(raw.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),entry.sha256);
 const e=D.validateEdition(JSON.parse(raw),entry);
 assert.deepEqual([e.news.length,e.technologies.length,e.terms.length,e.corrections.length],[18,0,0,0]);
 assert.equal(e.coverage.status,'partial');
 const listed=e.news.filter(n=>n.arxiv_id&&n.publication_date==='2026-12-04'&&n.submission_date&&n.publication_date_basis?.startsWith('Public new-listing date'));
 assert.equal(listed.length,6);
 assert.equal(e.news.filter(n=>n.arxiv_id).length,7);
 const flung=e.news.find(n=>n.arxiv_id==='2612.06003');
 assert.equal(flung.submission_date,'2026-12-03');
 assert.match(flung.publication_date_basis,/Model release reported December 4/);
 const receipts=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8')).receipts;
 const pair=receipts.filter(r=>r.batch_id==="atlas-daily-20261204-20261204t140924355z-source-review-a"||r.batch_id==="atlas-daily-20261204-supplement-b");
 assert.equal(pair.length,2);assert.deepEqual(pair.map(r=>r.source_batch_sha256),["015ec5bee0895c10fb833035cf8ebc775be0d2dd2a66ea6e959977e13dbed0a7","81710e5eec758e2c088af93868185d50da22dd9158b1a5a84db56005bdf8efbc"]);
 assert.deepEqual(pair.flatMap(r=>r.accepted_news_ids),e.news.map(n=>n.id));
 assert.equal(pair.reduce((n,r)=>n+r.deferred_catalog_proposal_ids.length,0),8);
 assert.equal(index.last_successful_publish_at,[...receipts].reverse().find(r=>r.production_verified_at).production_verified_at);
 const html=fs.readFileSync('whats-new.html','utf8');
 if(!pair.some(r=>r.production_verified_at))assert.ok(!html.includes('href="'+entry.path+'"'),'Pending edition must not displace certified script-free preview');
 if(pair.some(r=>r.production_verified_at)){
  assert.ok(pair.every(r=>r.production_verified_at===pair[0].production_verified_at&&r.production_verified_revision===entry.revision),'Both receipts certify the same combined edition');
  if(index.editions.at(-1).path===entry.path){
   const block=html.match(/<section class="site-static-fallback" id="scriptfree-daily-archive"[\s\S]*?<\/section>/)?.[0];
   assert.ok(block?.includes('data-edition-date="'+entry.date+'"'));
   assert.ok(block.includes('18 reports total'));
   assert.ok(block.includes('href="'+entry.path+'"'));
  }
 }
});
