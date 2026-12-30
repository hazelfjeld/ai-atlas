'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('December 30 batch preserves catalog-only revisions and adds reviewed reports and linked concepts',()=>{
 const current=read('data/daily/editions/2026-12-30-v3.json'),prior=read('data/daily/editions/2026-12-30-v2.json'),manifest=read('terms/manifest.json'),ledger=read('data/daily/published-batches.json');
 assert.equal(current.news.length,10);assert.deepEqual(current.terms.slice(0,2),prior.terms);assert.equal(current.terms.length,4);
 for(const row of current.terms.slice(2)){assert.equal(manifest[row.id].path,row.catalog_path);assert.equal(manifest[row.id].expanded,true);assert.ok(fs.existsSync(row.catalog_path));}
 const receipt=ledger.receipts.find(r=>r.batch_id==='atlas-daily-20261230-144648z-source-review-a');assert.deepEqual(receipt.accepted_term_ids,['MLD-1445','MLD-1446']);assert.equal(receipt.source_batch_sha256,'0edaed8a53db4cbde2173170fd9c31ae7afeea2c4caf3fdf5ab78c574f407fcc');
 assert.equal(receipt.deferred_catalog_proposal_ids.length,1);assert.equal(new Set(current.news.map(r=>r.id)).size,10);
});
