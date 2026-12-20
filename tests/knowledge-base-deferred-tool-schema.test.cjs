const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Deferred tool-schema loading is a unique source-reviewed concept with a stable page, offline record and immutable revision',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1381');
 assert.ok(r);const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 const guide=read('content/term-guides.json')[r.id];assert.ok(guide.sections.length>=5);assert.match(guide.sections[1][1],/3,120 tokens/);assert.match(guide.sections[4][1],/authorization/);
 assert.match(fs.readFileSync('terms/MLD-1381-deferred-tool-schema-loading.html','utf8'),/Deferred tool-schema loading/);assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1381/);
 const idx=read('data/daily/index.json'),e=idx.editions.find(x=>x.date==='2026-12-20'&&x.revision===2);assert.ok(e);assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.deepEqual(read(e.path).terms.map(x=>x.id),['MLD-1380',r.id]);assert.equal(read(e.path).news.length,0);assert.equal(read(e.path).coverage.status,'partial');
 assert.equal(digest('data/daily/editions/2026-12-20-v1.json'),'caa8caac928da35f94cbc06a7981c3f278d971ccf8af8e8762086abaa4cf289b');
 const receipts=read('data/daily/published-batches.json').receipts,matching=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:deferred-tool-schema-loading:2026-11-20'));assert.equal(matching.length,1);
 assert.equal(matching[0].source_batch_sha256,'e8f6ae539c87d7b7a02f2b4ecc2cac6ef5657f524c999c3a2ac6154705896e63');
 if(matching[0].publication_outcome==='pending_production_verification')assert.equal(idx.last_successful_publish_at,receipts.find(x=>x.batch_id==='catalog-publication-20261220-time-to-first-audio').production_verified_at);
});


test('Deferred tool-schema loading receipt certifies the exact release and script-free archive shortcut',()=>{
 const r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261220-deferred-tool-schema-loading');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'d2bc751c42689bfe69ca39b8a6accfad67f6b445');
 assert.equal(r.production_workflow_run_id,50619711313);assert.equal(r.githack_workflow_run_id,50619711323);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-20&revision=2');
 assert.equal(digest('data/daily/editions/2026-12-20-v2.json'),'765c422536b5454ded061ef0a21f4123aa8d5242a097a0e6125fdc77b425839b');
 const index=read('data/daily/index.json'),latest=index.editions.at(-1);
 if(latest.date==='2026-12-20'&&latest.revision===2){
  assert.equal(index.last_successful_publish_at,r.production_verified_at);
  const html=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];
  assert.match(html,/data-edition-date="2026-12-17"/);
  assert.ok(html.includes('href="data/daily/editions/2026-12-20-v2.json"'));
  assert.ok(html.includes('href="data/daily/editions/2026-12-19-v2.json"'));
 }
});
