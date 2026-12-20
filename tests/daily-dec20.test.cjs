'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('December 20 catch-up edition preserves prior catalog and accurately labels source timing',()=>{
 const idx=D.validateIndex(read('data/daily/index.json')),ledger=read('data/daily/published-batches.json').receipts;
 const matches=ledger.filter(r=>r.batch_id==='atlas-daily-20261220-143641z-catchup-a');assert.equal(matches.length,1);const r=matches[0];
 assert.equal(r.source_batch_sha256,'95e331ee5cb8044ecc0baaf34ff85765559bf9186bb0eba3be52b774f0e1ce2f');assert.equal(r.source_batch_bytes,41402);
 const ref=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-20-v4.json'),raw=fs.readFileSync(ref.path);
 assert.equal(raw.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),ref.sha256);
 const e=D.validateEdition(JSON.parse(raw),ref),prior=read('data/daily/editions/2026-12-20-v3.json');
 assert.deepEqual(e.terms,prior.terms);assert.deepEqual(e.technologies,prior.technologies);assert.deepEqual(e.corrections,prior.corrections);
 assert.deepEqual(e.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(e.news.map(x=>x.source_record_id),r.source_news_ids);
 assert.equal(e.news.length,11);assert.equal(new Set(e.news.map(x=>x.source_url)).size,11);
 assert.ok(e.news.every(x=>x.publication_date<'2026-12-20'&&x.review_status==='publisher_reviewed_primary_source'&&x.caveat));
 assert.equal(D.editionSnapshot(e).earlierReports,11);assert.equal(D.editionSnapshot(e).publishedOnEditionDate,0);
 assert.equal(e.coverage.status,'partial');assert.equal(r.deferred_catalog_proposal_ids.length,5);
 if(r.publication_outcome==='pending_production_verification')assert.equal(idx.last_successful_publish_at,ledger.find(x=>x.batch_id==='catalog-publication-20261220-distributed-kv-cache-tier').production_verified_at);
});
