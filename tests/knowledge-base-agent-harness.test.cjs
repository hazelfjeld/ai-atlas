const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Agent harness resolves both source proposals into one stable, linked catalog record and immutable edition',()=>{
 const p=read('publication.json'), rows=p.extensions.terms.flatMap(f=>read(f.path)), r=rows.find(x=>x.id==='MLD-1379');
 assert.ok(r);const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 assert.ok(read('content/term-guides.json')['MLD-1379'].sections.length>=5);
 assert.match(fs.readFileSync('terms/MLD-1379-agent-harness.html','utf8'),/Agent harness/);
 assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1379/);
 const idx=read('data/daily/index.json'),e=idx.editions.find(x=>x.date==='2026-12-19'&&x.revision===2);
 assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.equal(read(e.path).news.length,0);assert.deepEqual(read(e.path).terms.map(x=>x.id),['MLD-1378','MLD-1379']);
 assert.equal(digest('data/daily/editions/2026-12-19-v1.json'),'944a69d67159d8523c1f9e2fc776a61b30d51a5011d5e0c0ef5281ee97575888');
 const receipts=read('data/daily/published-batches.json').receipts;
 for(const id of ['term-proposal:agent-harness','term-proposal:agent-harness:2026-11-18'])assert.equal(receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);
 const receipt=receipts.find(x=>x.batch_id==='catalog-publication-20261219-agent-harness');
 assert.equal(receipt.source_batch_sha256,'2dcb25af14b960f9989527170fd88daf8ba2fb5f42dcff3b72f512b08ddb57d7');
 assert.equal(receipt.additional_source_batches[0].source_batch_sha256,'6be4bbe7533ff8c00d7212a82b054bd9494868d162cad3fcee74dc926a313161');
 if(receipt.publication_outcome==='pending_production_verification')assert.equal(idx.last_successful_publish_at,receipts.find(x=>x.batch_id==='catalog-publication-20261219-looped-transformer').production_verified_at);
});

test('Agent harness receipt certifies exact deployment and script-free archive keeps current revision',()=>{
 const r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261219-agent-harness');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'b09c2b04092b3d9af1ac8420983dbf8d40de011f');
 assert.equal(r.production_workflow_run_id,50581768770);assert.equal(r.githack_workflow_run_id,50581768734);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-19&revision=2');
 assert.equal(digest('data/daily/editions/2026-12-19-v2.json'),'f39fe30ab9206ff87d0732f4e8a85234a91a9f71325f2778603871b0013c3f5f');
 const index=read('data/daily/index.json'),latest=index.editions.at(-1);
 if(latest.date==='2026-12-19'&&latest.revision===2){
  assert.equal(index.last_successful_publish_at,r.production_verified_at);
  const html=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];
  assert.match(html,/data-edition-date="2026-12-17"/);
  assert.ok(html.includes('href="data/daily/editions/2026-12-19-v2.json"'));
 }
});
