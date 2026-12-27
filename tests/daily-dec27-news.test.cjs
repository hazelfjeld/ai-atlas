'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('December 27 news revision preserves certified guide, source evidence and publication boundary',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-27-v1.json'),b=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-27-v2.json');
 const raw=fs.readFileSync(b.path);assert.equal(raw.length,b.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),b.sha256);
 const p=read(a.path),e=D.validateEdition(JSON.parse(raw),b);assert.equal(e.news.length,10);assert.deepEqual(e.site_changes,p.site_changes);assert.deepEqual(e.terms,p.terms);assert.deepEqual(e.technologies,p.technologies);assert.equal(e.coverage.status,'partial');assert.ok(e.coverage.sources_failed.length);
 const l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='atlas-daily-20261227-141222z-source-review-a');assert.equal(l.filter(x=>x.batch_id===r.batch_id).length,1);assert.equal(r.source_batch_sha256,'abc017413b44daa49fefb9a4ff0bf458c4842467b41b9ad5f7c7a723e86d5bf9');assert.equal(r.source_batch_bytes,38235);assert.deepEqual(r.accepted_news_ids,e.news.map(x=>x.id));assert.deepEqual(r.source_news_ids,e.news.map(x=>x.source_record_id));assert.equal(r.deferred_news_ids.length,1);assert.equal(r.deferred_catalog_proposal_ids.length,4);assert.ok(e.news.every(n=>!r.deferred_news_ids.includes(n.source_record_id)));assert.ok(e.news.some(n=>n.review_status==='publisher_reviewed_institution_report'));
 if(!r.production_verified_at&&ix.editions.at(-1)===b){assert.equal(ix.last_successful_publish_at,'2026-12-27T14:01:47Z');assert.ok(!fs.readFileSync('whats-new.html','utf8').includes('href="data/daily/editions/2026-12-27-v2.json"'));}
});
