'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),daily=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('deferred MS-SWIFT report preserves prior edition and resolves one original proposal',()=>{
 const idx=read('data/daily/index.json'),ledger=read('data/daily/published-batches.json').receipts;
 const before=idx.editions.find(x=>x.date==='2026-12-21'&&x.revision===10),after=idx.editions.find(x=>x.date==='2026-12-21'&&x.revision===11);
 assert.equal(before.sha256,'fb4978979717311c28be81356651c50407c9f1ec8005bf89571f417e1a23bd1e');
 for(const ref of [before,after]){const b=fs.readFileSync(ref.path);assert.equal(b.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),ref.sha256);daily.validateEdition(JSON.parse(b),ref);}
 const old=read(before.path),next=read(after.path),row=next.news.at(-1),r=ledger.find(x=>x.batch_id==='deferred-news-publication-20261221-ms-swift'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(next.news.length,13);assert.deepEqual(next.news.slice(0,-1),old.news);
 for(const key of ['terms','technologies','site_changes','corrections'])assert.deepEqual(next[key],old[key]);
 for(const key of ['start','end','status'])assert.equal(next.coverage[key],old.coverage[key]);
 assert.equal(row.publication_date,'2026-12-21');assert.match(row.caveat,/December 9/);assert.match(row.caveat,/not independently replicated/);
 assert.deepEqual(r.resolved_deferred_news_ids,[row.source_record_id]);assert.ok(src.deferred_news_ids.includes(row.source_record_id));assert.deepEqual(r.accepted_news_ids,[row.id]);assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(ledger.filter(x=>x.resolved_deferred_news_ids?.includes(row.source_record_id)).length,1);
 if(!r.production_verified_at)assert.equal(idx.last_successful_publish_at,'2026-12-22T03:28:38Z');
});
