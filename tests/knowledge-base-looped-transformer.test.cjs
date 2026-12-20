const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Looped transformer is unique, linked and archived with reproducible evidence',()=>{
 const p=read('publication.json'), rows=p.extensions.terms.flatMap(f=>read(f.path)), r=rows.find(x=>x.id==='MLD-1378');
 assert.ok(r);
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 assert.ok(read('content/term-guides.json')['MLD-1378'].sections.length>=5);
 assert.match(r.example,/48 total/);
 assert.match(fs.readFileSync('terms/MLD-1378-looped-transformer.html','utf8'),/Looped transformer/);
 assert.match(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8'),/MLD-1378/);
 const idx=read('data/daily/index.json'), e=idx.editions.find(x=>x.date==='2026-12-19'&&x.revision===1);
 assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.equal(read(e.path).news.length,0);assert.ok(read(e.path).terms.some(x=>x.id==='MLD-1378'));
 assert.equal(digest('data/daily/editions/2026-12-18-v1.json'),'964457647beab647a8360890ad789f5a0f30fa58dd177a383c88dc362bf57d4f');
 const receipts=read('data/daily/published-batches.json').receipts;
 const resolved=receipts.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:looped-transformer:2026-11-21'));
 assert.equal(resolved.length,1);assert.equal(resolved[0].source_batch_sha256,'4cfd97f0d01165e5b291ed49b265d20e72fefe4652dee1f4024e6abb2b9cc5f5');
});

test('Looped transformer receipt certifies the exact deployment and preserves script-free news context',()=>{
 const r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261219-looped-transformer');
 assert.equal(r.publication_outcome,'cloudflare_http_browser_and_githack_verified');
 assert.equal(r.production_commit,'5cea03a2e71b689c494c805d1e7cc27346c1d38d');
 assert.equal(r.production_workflow_run_id,50566214928);
 assert.equal(r.githack_workflow_run_id,50566214995);
 assert.equal(r.publication_history.at(-1).status,r.publication_outcome);
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2026-12-19&revision=1');
 assert.equal(digest('data/daily/editions/2026-12-19-v1.json'),'944a69d67159d8523c1f9e2fc776a61b30d51a5011d5e0c0ef5281ee97575888');
 const index=read('data/daily/index.json'),latest=index.editions.at(-1);
 if(latest.date==='2026-12-19'&&latest.revision===1){
  assert.equal(index.last_successful_publish_at,r.production_verified_at);
  const html=fs.readFileSync('whats-new.html','utf8').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];
  assert.match(html,/data-edition-date="2026-12-17"/);
  assert.ok(html.includes('href="data/daily/editions/2026-12-19-v1.json"'));
 }
});
