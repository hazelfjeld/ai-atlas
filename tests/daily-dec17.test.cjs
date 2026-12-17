'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('December 17 collector edition preserves certified concepts and defers unsupported claims',()=>{
 const idx=D.validateIndex(read('data/daily/index.json')),ledger=read('data/daily/published-batches.json').receipts;
 const matches=ledger.filter(r=>r.batch_id==='atlas-daily-20261217-140613z-source-review-a');assert.equal(matches.length,1);const r=matches[0];
 assert.equal(r.source_batch_sha256,'2c8ac18586d20a5e224cd0ca100d5bdf0e8a4eb65598a476add8bf87374d40e0');assert.equal(r.source_batch_bytes,36420);
 const ref=idx.editions.find(e=>e.path==='data/daily/editions/2026-12-17-v3.json'),bytes=fs.readFileSync(ref.path);
 assert.equal(bytes.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),ref.sha256);
 const e=D.validateEdition(JSON.parse(bytes),ref),prior=read('data/daily/editions/2026-12-17-v2.json');
 assert.deepEqual(e.news.map(n=>n.id),r.accepted_news_ids);assert.deepEqual(e.news.map(n=>n.source_record_id),r.source_news_ids);
 assert.equal(e.news.length,8);assert.equal(new Set(e.news.map(n=>n.source_url)).size,8);assert.equal(e.news.filter(n=>n.publication_date==='2026-12-17').length,4);
 assert.ok(e.news.every(n=>n.review_status==='publisher_reviewed_primary_source'&&n.caveat));assert.equal(e.coverage.status,'partial');
 assert.deepEqual(e.terms,prior.terms);assert.deepEqual(e.technologies,prior.technologies);assert.deepEqual(e.corrections,prior.corrections);
 assert.equal(r.deferred_catalog_proposal_ids.length,5);assert.deepEqual(r.deferred_news_ids,['ai-news:unitree:unifolm-wbt-dataset-v3:2026-12-17']);
 assert.ok(!e.news.some(n=>r.deferred_news_ids.includes(n.source_record_id)));assert.equal(idx.last_successful_publish_at,[...ledger].reverse().find(x=>x.production_verified_at).production_verified_at);
 const previous=ledger.find(x=>x.batch_id==='catalog-publication-20261217-expert-coactivation');assert.equal(previous.production_workflow_run_id,50053078629);assert.ok(previous.production_verified_at);
});
