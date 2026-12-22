'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p));
test('December 22 collector edition retains certified catalog entries and exact receipt',()=>{
 const idx=D.validateIndex(read('data/daily/index.json')),r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='atlas-daily-20261222-143920z-source-review-a');
 const old=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-22-v3.json'),cur=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-22-v4.json');
 assert.equal(old.sha256,'2b4d9e3b785258256801500c752cd974f91a06799fd36211b8d433c2f623a2b9');
 const raw=fs.readFileSync(cur.path);assert.equal(raw.length,cur.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),cur.sha256);
 const e=D.validateEdition(JSON.parse(raw),cur),prev=read(old.path);for(const k of ['terms','technologies','corrections','site_changes'])assert.deepEqual(e[k],prev[k]);
 assert.equal(e.news.length,12);assert.equal(e.news.filter(x=>x.publication_date===e.edition_date).length,6);assert.deepEqual(e.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(e.news.map(x=>x.source_record_id),r.source_news_ids);
 assert.equal(r.source_batch_sha256,'be32ce71f7a5cc174b1e2d4ae033c851fb9141108f56b97df6b43eae804c8301');assert.equal(r.source_batch_bytes,41923);assert.equal(r.deferred_catalog_proposal_ids.length,4);assert.equal(e.coverage.status,'partial');assert.ok(e.news.every(x=>x.review_status==='publisher_reviewed_primary_source'&&x.caveat));
 const prior=idx.editions.filter(x=>x.path!==cur.path&&Date.parse(x.published_at)<Date.parse(cur.published_at)).flatMap(x=>read(x.path).news);for(const x of e.news)assert.ok(!prior.some(p=>p.id===x.id||p.source_url===x.source_url||p.source_record_id===x.source_record_id));
});
