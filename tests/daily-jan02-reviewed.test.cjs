'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('January 2 reviewed edition preserves verified catalog entries and reconciles its collector once',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),l=read('data/daily/published-batches.json').receipts,e=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-02-v3.json'),p=read('data/daily/editions/2027-01-02-v2.json'),v=D.validateEdition(read(e.path),e),r=l.find(x=>x.batch_id==='atlas-daily-20270102-141654z-source-review-a');
 assert.equal(fs.statSync(e.path).size,e.bytes);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(e.path)).digest('hex'),e.sha256);
 assert.equal(r.source_batch_sha256,'4b38cb63102cfbe13777fd1eb9779df0ff039804ceb864a665a2a1c9dbc8ddcf');assert.equal(r.source_batch_bytes,33220);assert.equal(l.filter(x=>x.batch_id===r.batch_id).length,1);
 for(const k of ['terms','technologies','site_changes','corrections'])assert.deepEqual(v[k],p[k]);
 assert.deepEqual(v.news.map(x=>x.id),r.accepted_news_ids);assert.deepEqual(v.news.map(x=>x.source_record_id),r.source_news_ids);assert.equal(v.news.length,9);assert.equal(v.coverage.status,'partial');assert.equal(r.deferred_catalog_proposal_ids.length,4);
 assert.equal(v.news.find(x=>x.source_record_id==='ai-news:nvidia:gr00t2-robodojo').publication_date,null);
 assert.equal(v.news.find(x=>x.source_record_id==='ai-news:arxiv:2612.39189').publication_date,'2026-12-23');
 const prior=l.slice(0,l.indexOf(r));for(const k of ['accepted_news_ids','source_news_ids'])for(const id of r[k])assert.ok(!prior.some(x=>x[k]?.includes(id)));
 const norm=s=>String(s||'').toLowerCase().replace(/\/$/,'').replace(/v\d+$/,'').replace(/https?:\/\/(www\.)?/,'');
 const urls=x=>[x.source_url,x.canonical_url,...(x.sources||[]).map(y=>y.url)].filter(Boolean).map(norm);
 for(const q of ix.editions.slice(0,ix.editions.indexOf(e))){const earlier=read(q.path);for(const n of v.news)assert.ok(!earlier.news.some(x=>x.source_record_id===n.source_record_id||x.id===n.id||urls(x).some(u=>urls(n).includes(u))),'Duplicate prior archive story: '+n.id);}
 if(!r.production_verified_at&&ix.editions.at(-1).path===e.path)assert.equal(ix.last_successful_publish_at,'2027-01-02T12:04:20Z');
});
