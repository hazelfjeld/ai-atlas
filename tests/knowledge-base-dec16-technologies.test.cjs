'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const ids=['TECH-0306','TECH-0307'],proposals=['tech-proposal:nemotron-3.5-decision-8b:2026-12-16','tech-proposal:kumo-labs-tlp:2026-12-16'];
test('December 16 reviewed technologies retain stable IDs, unique searchable aliases and reciprocal links',()=>{
 const p=json('publication.json'),rows=p.extensions.technologies.flatMap(f=>json(f.path)),m=json('terms/manifest.json');
 assert.equal(rows.length,p.published_counts.technologies);assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
 for(const [i,id] of ids.entries()){
  const r=rows.find(x=>x.id===id),route=core.technologyPath(r),page=read(route);
  for(const alias of [r.name,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.name,...(x.aliases||[])].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
  assert.ok(p.catalog_additions.technologies.some(x=>x.id===id&&x.source_proposal_id===proposals[i]));
  for(const term of r.concept_ids){assert.ok(page.includes('../'+m[term].path));assert.ok(read(m[term].path).includes('../'+route));}
  assert.ok(read('technology/index.html').includes(path.basename(route)));assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));
  for(const key of ['runtime','access','watch_out','best_for','test_before_choice'])assert.ok(r[key]);
 }
 const d=rows.find(r=>r.id===ids[0]),k=rows.find(r=>r.id===ids[1]);assert.match(d.runtime,/16\.98 GB/);assert.match(d.watch_out,/not guaranteed calibrated/);assert.match(k.access,/Nemotron Open Model License/);assert.match(k.access,/Apache-2\.0/);assert.match(k.watch_out,/leak/);
});
test('catalog-only candidate preserves certified December 16 news and resolves both original proposal IDs once',()=>{
 const index=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261216-nemotron-kumo'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.receipt_type,'catalog_publication');assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'0e1b68995b33b7195219b7c5ec761ed87696af56de22ff3d647fbdcfb8112ac0');assert.deepEqual(r.accepted_technology_ids,ids);assert.deepEqual(r.resolved_catalog_proposal_ids,proposals);
 for(const p of proposals){assert.ok(source.deferred_catalog_proposal_ids.includes(p));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(p)).length,1);}
 const before=index.editions.find(x=>x.date==='2026-12-16'&&x.revision===3),after=index.editions.find(x=>x.date==='2026-12-16'&&x.revision===4);
 assert.equal(before.sha256,'866b8e6f9f44d6dd210d5ce9e55e6d5cb9df0215158ba496681c004ebf5adea6');
 for(const e of [before,after]){const b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);}
 assert.equal(daily.validateEdition(json(before.path),before).news.length,8);const edition=daily.validateEdition(json(after.path),after);assert.deepEqual(edition.technologies.map(x=>x.id),ids);assert.equal(edition.news.length,0);assert.equal(edition.coverage.status,'partial');for(const row of edition.technologies)assert.ok(fs.existsSync(path.join(root,row.catalog_path)));if(!r.production_verified_at)assert.equal(index.last_successful_publish_at,source.production_verified_at);
});
