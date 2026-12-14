'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),Core=require('../daily-core.js');
test('November 24 source-reviewed queue preserves immutable bytes, source dates, and publication boundaries',()=>{
 const index=Core.validateIndex(JSON.parse(fs.readFileSync('data/daily/index.json','utf8'))),ledger=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8'));
 const matches=ledger.receipts.filter(x=>x.batch_id==="atlas-daily-20261124-20261124t141644729z-source-review-a");assert.equal(matches.length,1);const r=matches[0];
 assert.equal(r.source_batch_sha256,"6d62a0c544907829fbde3919bbee80efc59621026f2c2c9f946736b6463d8903");assert.equal(r.source_batch_bytes,43293);
 const entry=index.editions.find(x=>x.date==='2026-11-24'&&x.revision===1);assert.ok(entry);
 const raw=fs.readFileSync(entry.path);assert.equal(raw.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),entry.sha256);
 const e=Core.validateEdition(JSON.parse(raw),entry);assert.equal(e.news.length,9);assert.deepEqual(e.news.map(n=>n.id),r.accepted_news_ids);
 assert.deepEqual([e.news.filter(n=>n.publication_date===e.edition_date).length,e.technologies.length,e.terms.length,e.corrections.length,r.counts.news_deferred,r.counts.catalog_deferred],[8,0,0,0,2,7]);
 assert.ok(e.news.every(n=>n.review_status.startsWith('publisher_reviewed_')&&n.source_url.startsWith('https://')&&n.caveat));
 assert.ok(e.news.filter(n=>n.arxiv_id).every(n=>n.submission_date==='2026-11-23'&&n.publication_date==='2026-11-24'));
 assert.equal(e.coverage.status,'partial');assert.ok(e.coverage.sources_failed.length>=6);
 assert.ok(r.deferred_news_ids.some(x=>x.includes('ling-32-air'))&&r.deferred_news_ids.some(x=>x.includes('atomic-engine')));
 const html=fs.readFileSync('whats-new.html','utf8'),lastVerified=ledger.receipts.filter(x=>x.production_verified_at).at(-1);
 assert.equal(index.last_successful_publish_at,lastVerified.production_verified_at);
 const verifiedNews=ledger.receipts.filter(x=>x.production_verified_at&&x.publication_outcome?.endsWith('_verified'))
 .map(x=>index.editions.find(e=>e.date+'-v'+e.revision===x.publication_edition))
 .filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date)||b.revision-a.revision)
 .find(e=>{const bytes=fs.readFileSync(e.path);assert.equal(bytes.length,e.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),e.sha256);return Core.validateEdition(JSON.parse(bytes),e).news.length>0;});
 assert.ok(verifiedNews,'A production-certified news-bearing edition must exist');
 const native=html.match(/<section class="site-static-fallback" id="scriptfree-daily-archive"[\s\S]*?<\/section>/)?.[0];
 assert.ok(native,'Native archive must be available');
 assert.ok(native.includes('data-edition-date="'+verifiedNews.date+'"'),'Script-free headlines must use a certified news-bearing edition');
 const latestCertifiedEntry=index.editions.find(e=>e.date+'-v'+e.revision===lastVerified.publication_edition);
 assert.ok(latestCertifiedEntry);
 assert.ok(native.includes('href="'+latestCertifiedEntry.path+'"'),'Newest certified edition remains reachable, including catalog-only editions');
 if(!r.production_verified_at)assert.ok(!html.includes('data-edition-date="2026-11-24"'));
 const latest=index.editions.at(-1),latestReceipt=ledger.receipts.find(x=>x.publication_edition===latest.date+'-v'+latest.revision);assert.ok(latestReceipt);
 assert.equal(index.status,'edition_revision_'+latest.revision+'_'+(latestReceipt.production_verified_at?'production_verified':'pending_production_verification'));
});

 test('certified November 24 receipt preserves its production evidence and script-free source preview',()=>{
 const ledger=JSON.parse(fs.readFileSync('data/daily/published-batches.json','utf8')),r=ledger.receipts.find(x=>x.batch_id==='atlas-daily-20261124-20261124t141644729z-source-review-a');
 assert.equal(r.production_verified_at,'2026-11-24T15:37:47Z');assert.equal(r.production_commit,'98d7a5bfd218d12b1fed007692d54e194f802d9f');assert.equal(r.production_workflow_run_id,45414581877);assert.equal(r.githack_workflow_run_id,45414582114);assert.equal(r.publication_history.at(-1).status,'cloudflare_http_browser_and_githack_verified');
 if(ledger.receipts.filter(x=>x.production_verified_at).at(-1)===r){
 const html=fs.readFileSync('whats-new.html','utf8'),section=html.match(/<section class="site-static-fallback" id="scriptfree-daily-archive"[\s\S]*?<\/section>/)[0];
 const edition=JSON.parse(fs.readFileSync('data/daily/editions/2026-11-24-v1.json','utf8'));
 for(const n of edition.news.slice(0,3)){assert.ok(section.includes('href="'+n.source_url+'"'));assert.ok(section.includes('Source published '+n.publication_date));}
 for(const d of [24,23,22])assert.ok(section.includes('href="data/daily/editions/2026-11-'+d+'-v1.json"'));
 }
 });
