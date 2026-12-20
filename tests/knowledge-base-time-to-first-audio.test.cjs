const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Time to first audio is a unique source-reviewed metric with stable links and a separate catalog-only edition',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1380');
 assert.ok(r);const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 const guide=read('content/term-guides.json')[r.id];assert.ok(guide.sections.length>=5);assert.match(guide.sections[1][1],/170 ms/);
 assert.match(fs.readFileSync('terms/MLD-1380-time-to-first-audio.html','utf8'),/Time to first audio/);
 assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1380/);
 const idx=read('data/daily/index.json'),e=idx.editions.find(x=>x.date==='2026-12-20'&&x.revision===1);assert.ok(e);
 assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.deepEqual(read(e.path).terms.map(x=>x.id),[r.id]);assert.equal(read(e.path).news.length,0);assert.equal(read(e.path).coverage.status,'partial');
 assert.equal(digest('data/daily/editions/2026-12-19-v2.json'),'f39fe30ab9206ff87d0732f4e8a85234a91a9f71325f2778603871b0013c3f5f');
 const receipts=read('data/daily/published-batches.json').receipts,matching=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:time-to-first-audio:2026-11-13'));assert.equal(matching.length,1);
 assert.equal(matching[0].source_batch_sha256,'a421a4ebf1f8b8aa8417d0c31ccb8399e6a6d3628256515cd42a5bb03e7d5a27');
 if(matching[0].publication_outcome==='pending_production_verification')assert.equal(idx.last_successful_publish_at,receipts.find(x=>x.batch_id==='catalog-publication-20261219-agent-harness').production_verified_at);
});

test('TTFA receipt certifies exact deployment and keeps the latest script-free edition discoverable',()=>{
 const r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261220-time-to-first-audio');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'2c2c888625453439d6ae6a27713a54fd7aa0f1f3');
 assert.equal(r.production_workflow_run_id,50596824214);assert.equal(r.githack_workflow_run_id,50596824250);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-20&revision=1');
 assert.equal(digest('data/daily/editions/2026-12-20-v1.json'),'caa8caac928da35f94cbc06a7981c3f278d971ccf8af8e8762086abaa4cf289b');
 const index=read('data/daily/index.json'),latest=index.editions.at(-1);
 if(latest.date==='2026-12-20'&&latest.revision===1){
  assert.equal(index.last_successful_publish_at,r.production_verified_at);
  const html=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];
  assert.match(html,/data-edition-date="2026-12-17"/);
  assert.ok(html.includes('href="data/daily/editions/2026-12-20-v1.json"'));
  assert.ok(html.includes('href="data/daily/editions/2026-12-19-v2.json"'));
 }
});
