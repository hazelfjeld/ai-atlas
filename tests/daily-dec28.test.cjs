const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js');
test('December 28 collector batch creates a distinct source-reviewed immutable edition and does not promote catalog proposals',()=>{
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),idx=read('data/daily/index.json'),ledger=read('data/daily/published-batches.json').receipts;
 const entry=idx.editions.find(x=>x.date==='2026-12-28'&&x.revision===1);assert.ok(entry);const raw=fs.readFileSync(entry.path);
 assert.equal(raw.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),entry.sha256);assert.equal(entry.sha256,'a49bdb216eba9bee3f9e9c59de76c78e4c4714633021c951498fdc52ebcb7d25');
 const e=D.validateEdition(JSON.parse(raw),entry);assert.equal(e.news.length,7);assert.equal(e.corrections.length,1);assert.equal(e.terms.length,0);assert.equal(e.technologies.length,0);assert.equal(e.coverage.status,'partial');
 const r=ledger.find(x=>x.batch_id==='atlas-daily-20261228-140955z-source-review-a');assert.equal(r.source_batch_sha256,'40f1acf7251710f16d51c24f5475e4defbcb7d0ed034ccef87a3de146d955079');assert.deepEqual(r.accepted_news_ids,e.news.map(x=>x.id));assert.deepEqual(r.accepted_correction_ids,e.corrections.map(x=>x.id));assert.equal(r.deferred_catalog_proposal_ids.length,4);assert.equal(ledger.filter(x=>x.batch_id===r.batch_id).length,1);
 assert.equal(e.corrections[0].target_id,'ai-news-us-senate-export-controls-modernization-2026-12-20');assert.match(e.corrections[0].caveat,/enactment/);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync('data/daily/editions/2026-12-27-v4.json')).digest('hex'),'a34fc45c09ec96f16de8c428aa6a326948606db3c2a71e5586a47b40a75532cb');
 if(!r.production_verified_at&&idx.editions.at(-1).path===entry.path){assert.equal(idx.last_successful_publish_at,'2026-12-28T00:08:45Z');const html=fs.readFileSync('whats-new.html','utf8');assert.ok(!html.includes('href="'+entry.path+'"'),'pending edition must not replace certified script-free shortcut');}
});
