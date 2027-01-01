'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), crypto=require('node:crypto'), D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('January 1 source-reviewed edition preserves certified catalog additions and reconciles its queue once',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')), l=read('data/daily/published-batches.json').receipts, e=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v3.json'), p=read('data/daily/editions/2027-01-01-v2.json'), v=D.validateEdition(read(e.path),e), r=l.find(x=>x.batch_id==='atlas-daily-20270101-142332z-source-review-a');
 assert.equal(fs.statSync(e.path).size,e.bytes);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(e.path)).digest('hex'),e.sha256);
 assert.equal(r.source_batch_sha256,'a30d88e31e407ed73f11e12d5a8ed5c6d90184eeeb930c2b09ffbb4fd641e62a');assert.equal(r.source_batch_bytes,34744);assert.equal(l.filter(x=>x.batch_id===r.batch_id).length,1);
 for(const k of ['terms','technologies','site_changes','corrections'])assert.deepEqual(v[k],p[k]);
 assert.deepEqual(v.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(v.news.map(x=>x.source_record_id),r.source_news_ids);assert.equal(v.news.length,8);assert.equal(v.coverage.status,'partial');assert.equal(r.deferred_catalog_proposal_ids.length,4);assert.equal(r.deferred_news_ids.length,1);assert.ok(!v.news.some(x=>r.deferred_news_ids.includes(x.source_record_id)));
 const prior=l.slice(0,l.indexOf(r));for(const k of ['accepted_news_ids','source_news_ids'])for(const id of r[k])assert.ok(!prior.some(x=>x[k]?.includes(id)));
 for(const q of ix.editions.slice(0,ix.editions.indexOf(e))){const earlier=read(q.path);for(const n of v.news)assert.ok(!earlier.news.some(x=>x.source_record_id===n.source_record_id||x.canonical_url===n.canonical_url||x.source_url===n.source_url),'Duplicate prior archive story: '+n.id);}
 if(!r.production_verified_at&&ix.editions.at(-1).path===e.path)assert.equal(ix.last_successful_publish_at,prior.findLast(x=>x.production_verified_at).production_verified_at);
});
