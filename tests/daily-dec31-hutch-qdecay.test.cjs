'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('December 31 catalog integration is cumulative, immutable and idempotent',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),old=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-31-v3.json'),next=ix.editions.find(x=>x.path==='data/daily/editions/2026-12-31-v4.json');
 assert.equal(hash(old.path),'14517fd578df5865c287850a03042a9351fd3b2bebec1e3b5eb6c742e4d03fce');assert.equal(hash(next.path),next.sha256);assert.equal(fs.statSync(next.path).size,next.bytes);
 const a=read(old.path),b=D.validateEdition(read(next.path),next);for(const k of ['news','technologies','site_changes','corrections','coverage'])assert.deepEqual(b[k],a[k]);assert.deepEqual(b.terms.slice(0,a.terms.length),a.terms);
 const l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261231-hutch-qdecay'),s=l.find(x=>x.batch_id===r.source_batch_id),m=read('terms/manifest.json');assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.equal(r.source_batch_bytes,38662);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1452','MLD-1453']);assert.equal(r.counts.term_added,2);
 for(const id of r.resolved_catalog_proposal_ids){assert.ok(s.deferred_catalog_proposal_ids.includes(id));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);const item=b.terms.find(x=>x.source_record_id===id);assert.ok(item);assert.equal(item.catalog_path,m[item.id].path);assert.equal(hash(item.catalog_path),m[item.id].sha256);}
});
