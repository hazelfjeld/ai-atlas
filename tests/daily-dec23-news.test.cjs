const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('December 23 revision 3 preserves catalog additions and publishes independently reviewed news without promoting queued proposals',()=>{
 const index=read('data/daily/index.json'),before=index.editions.find(e=>e.date==='2026-12-23'&&e.revision===2),after=index.editions.find(e=>e.date==='2026-12-23'&&e.revision===3);
 assert.equal(digest(before.path),'9494223c7e4534a3fbf2cf01f61403efda102f1d121d4d26bf60edd23e78b27a');
 assert.equal(digest(after.path),after.sha256);assert.equal(fs.statSync(after.path).size,after.bytes);
 const a=D.validateEdition(read(before.path),before),b=D.validateEdition(read(after.path),after);
 for(const key of ['technologies','terms','site_changes','corrections'])assert.deepEqual(b[key],a[key]);
 assert.equal(b.news.length,11);assert.equal(b.coverage.status,'partial');
 assert.equal(b.news.filter(n=>n.publication_date==='2026-12-23').length,4);
 assert.equal(b.news.filter(n=>n.arxiv_id&&n.submission_time_utc).length,4);
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='atlas-daily-20261223-144431z-source-review-a');
 assert.equal(r.source_batch_sha256,'81772c43bcef839eb11905dec4f21e5c9370a685297ac8006e7e29db211b77f3');assert.equal(r.source_batch_bytes,37758);
 assert.deepEqual(r.accepted_news_ids,b.news.map(n=>n.id));assert.equal(r.deferred_catalog_proposal_ids.length,4);
 assert.deepEqual(r.accepted_term_ids,[]);assert.deepEqual(r.accepted_technology_ids,[]);
 assert.equal(ledger.filter(x=>x.batch_id===r.batch_id).length,1);
 if(!r.production_verified_at)assert.equal(index.last_successful_publish_at,'2026-12-23T13:03:01Z');
});
