'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ids=['TECH-0316','TECH-0317'], proposals=['tech-proposal:meta-muse-glimmer-1.5:2026-12-18','tech-proposal:intellect-4:2026-12-18'];
test('new technology profiles retain unique searchable names, primary evidence and reciprocal concept links',()=>{
 const p=read('publication.json'),rows=p.extensions.technologies.flatMap(f=>read(f.path)),manifest=read('terms/manifest.json'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 assert.equal(rows.length,p.published_counts.technologies); assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 for(let i=1;i<=317;i++)assert.ok(rows.some(r=>r.id==='TECH-'+String(i).padStart(4,'0')));
 for(const [i,id] of ids.entries()){
  const r=rows.find(r=>r.id===id),route=C.technologyPath(r); for(const n of [r.name,...r.aliases]){assert.ok(C.matches(r,n));assert.equal(rows.filter(x=>[x.name,...(x.aliases||[])].some(a=>C.normalize(a)===C.normalize(n))).length,1);}
  assert.ok(p.catalog_additions.technologies.some(x=>x.id===id&&x.source_proposal_id===proposals[i])); assert.equal(r.primary_sources.length,2);assert.ok(r.primary_sources.every(s=>s.url.startsWith('https://')));assert.ok(r.test_before_choice);assert.ok(offline.includes('"id":"'+id+'"'));
  for(const t of r.concept_ids){assert.ok(fs.readFileSync(route,'utf8').includes('../'+manifest[t].path));assert.ok(fs.readFileSync(manifest[t].path,'utf8').includes('../'+route));assert.equal(hash(manifest[t].path),manifest[t].sha256);}
 }
 assert.match(rows.find(r=>r.id===ids[1]).runtime,/284 GB before overhead/);
});
test('January 1 catalog-only revision preserves prior archive and resolves deferred proposals once, without claiming fresh news',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),a=ix.editions.find(e=>e.path==='data/daily/editions/2026-12-31-v5.json'),b=ix.editions.find(e=>e.path==='data/daily/editions/2027-01-01-v1.json');assert.equal(hash(a.path),'646500706fff6f9c45b3114477e87a3d117ab7edb6a074c93e062e4611fac412');assert.equal(hash(b.path),b.sha256);assert.equal(fs.statSync(b.path).size,b.bytes);
 const e=D.validateEdition(read(b.path),b);assert.deepEqual(e.technologies.map(x=>x.id),ids);assert.deepEqual(e.news,[]);assert.deepEqual(e.terms,[]);assert.deepEqual(e.corrections,[]);assert.equal(e.coverage.status,'partial');assert.match(e.coverage.note,/No fresh news collection/);assert.ok(e.technologies.every(x=>x.publication_date==='2026-12-18'&&fs.existsSync(x.catalog_path)));
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20270101-muse-intellect'),s=ledger.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.equal(r.source_batch_bytes,41402);assert.deepEqual(r.resolved_catalog_proposal_ids,proposals);assert.deepEqual(r.accepted_news_ids,[]);for(const id of proposals){assert.ok(s.deferred_catalog_proposal_ids.includes(id));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);}if(!r.production_verified_at&&ix.editions.at(-1).path===b.path)assert.equal(ix.last_successful_publish_at,ledger.find(x=>x.batch_id==='catalog-publication-20261231-minicpm-qwen-image').production_verified_at);
});

test('catalog-only certification exposes exact archive without relabeling the previous reviewed news',()=>{
 const ix=read('data/daily/index.json'),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20270101-muse-intellect');
 assert.equal(r.production_commit,'a2a514cfb8b0d29933e9c0c4dcdd82f0773086db');assert.equal(r.production_workflow_run_id,53125743727);assert.equal(r.githack_workflow_run_id,53125743663);assert.equal(r.production_verified_at,'2027-01-01T11:00:34Z');
 assert.equal(r.last_verified_public_url,'https://aiupdates.app/whats-new.html?date=2027-01-01&revision=1');
 if(ix.editions.at(-1).path==='data/daily/editions/2027-01-01-v1.json'){
  assert.equal(ix.last_successful_publish_at,r.production_verified_at);assert.equal(ix.status,'edition_revision_1_production_verified');
  const html=fs.readFileSync('whats-new.html','utf8'),block=html.slice(html.indexOf('id="scriptfree-daily-archive"'),html.indexOf('</section>',html.indexOf('id="scriptfree-daily-archive"')));
  assert.ok(block.includes('data/daily/editions/2027-01-01-v1.json'));assert.ok(block.includes('data-edition-date="2026-12-31"'));assert.ok(block.includes('data/daily/editions/2026-12-31-v5.json'));assert.ok(!block.includes('data-edition-date="2027-01-01"'));
 }
});
