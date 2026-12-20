const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Distributed KV cache tier is a unique sourced concept with reciprocal links, search and offline coverage',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1382');
 assert.ok(r);const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 const manifest=read('terms/manifest.json'),guide=read('content/term-guides.json')[r.id];
 for(const id of r.related_ids)assert.ok(fs.readFileSync(manifest[id].path,'utf8').includes('MLD-1382-distributed-kv-cache-tier.html'));
 assert.ok(guide.sections.length>=5);assert.match(guide.sections[1][1],/512 MiB/);assert.match(guide.sections[4][1],/tenant-isolated/);
 assert.match(fs.readFileSync(manifest[r.id].path,'utf8'),/Distributed KV cache tier/);assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1382/);
 const idx=read('data/daily/index.json'),e=idx.editions.find(x=>x.date==='2026-12-20'&&x.revision===3);assert.ok(e);assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.deepEqual(read(e.path).terms.map(x=>x.id),['MLD-1380','MLD-1381',r.id]);assert.equal(read(e.path).news.length,0);assert.equal(read(e.path).coverage.status,'partial');
 assert.equal(digest('data/daily/editions/2026-12-20-v2.json'),'765c422536b5454ded061ef0a21f4123aa8d5242a097a0e6125fdc77b425839b');
 const receipts=read('data/daily/published-batches.json').receipts,matching=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:distributed-kv-cache-tier:2026-11-19'));assert.equal(matching.length,1);
 assert.equal(matching[0].source_batch_sha256,'b9e61406e081f130f556a17cec2b4668b9dc5afdad3c0ca5fd2e1984ee69086f');
 if(matching[0].publication_outcome==='pending_production_verification')assert.equal(idx.last_successful_publish_at,receipts.find(x=>x.batch_id==='catalog-publication-20261220-deferred-tool-schema-loading').production_verified_at);
});

test('Distributed KV cache tier receipt certifies exact production and the script-free archive shortcut',()=>{
 const r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261220-distributed-kv-cache-tier');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'662aa3c5aaed9f2b921eaccd1ce1d01556674925');
 assert.equal(r.production_workflow_run_id,50632217259);assert.equal(r.githack_workflow_run_id,50632217212);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-20&revision=3');
 assert.equal(digest('data/daily/editions/2026-12-20-v3.json'),'695b8d1e4178c63a2ef79019bd91e94da901fd39e4eaefa296534735d1102548');
 const index=read('data/daily/index.json'),latest=index.editions.at(-1);
 if(latest.date==='2026-12-20'&&latest.revision===3){
  assert.equal(index.last_successful_publish_at,r.production_verified_at);
  const html=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];
  assert.match(html,/data-edition-date="2026-12-17"/);
  assert.ok(html.includes('href="data/daily/editions/2026-12-20-v3.json"'));
  assert.ok(html.includes('href="data/daily/editions/2026-12-19-v2.json"'));
 }
});
