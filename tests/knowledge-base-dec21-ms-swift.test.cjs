'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='TECH-0308',proposal='tech-proposal:ms-swift-5.0:2026-12-21';
test('MS-SWIFT is a distinct searchable technology with linked concepts and scoped evidence',()=>{
 const p=json('publication.json'),rows=p.extensions.technologies.flatMap(f=>json(f.path)),m=json('terms/manifest.json');
 const r=rows.find(x=>x.id===id),route=core.technologyPath(r),page=read(route);
 for(const alias of [r.name,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.name,...(x.aliases||[])].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
 assert.equal(rows.find(x=>x.id==='TECH-0255').name,'Swift');assert.ok(p.catalog_additions.technologies.some(x=>x.id===id&&x.source_proposal_id===proposal));
 for(const term of r.concept_ids){assert.ok(page.includes('../'+m[term].path));assert.ok(read(m[term].path).includes('../'+route));}
 assert.ok(read('technology/index.html').includes(path.basename(route)));assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));
 assert.match(r.access,/Apache-2.0/);assert.match(r.watch_out,/off-policy/);assert.match(r.notes,/December 9/);assert.match(r.notes,/v4.6.2/);assert.match(r.notes,/stable v5 package was not independently established/);
 for(const key of ['runtime','access','watch_out','best_for','test_before_choice'])assert.ok(r[key]);
});
test('MS-SWIFT candidate resolves only the catalog proposal and preserves the news-bearing revision',()=>{
 const index=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261221-ms-swift'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'d931a917f5fa834438492f13a89d4c5b069b205333b2e6564f8b8e5e91921caf');assert.deepEqual(r.accepted_technology_ids,[id]);assert.deepEqual(r.resolved_catalog_proposal_ids,[proposal]);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
 assert.ok(source.deferred_news_ids.includes('ai-news:modelscope:ms-swift-5.0:2026-12-21'));assert.deepEqual(r.accepted_news_ids,[]);
 const before=index.editions.find(x=>x.date==='2026-12-21'&&x.revision===9),after=index.editions.find(x=>x.date==='2026-12-21'&&x.revision===10);assert.equal(before.sha256,'831d2a42f37f8a329962fa757529be9aae5ffa845b62f92949fa3632ab34e0f2');
 for(const e of [before,after]){const b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);}
 const old=daily.validateEdition(json(before.path),before),next=daily.validateEdition(json(after.path),after);assert.equal(old.news.length,12);assert.deepEqual(next.news,old.news);assert.deepEqual(next.terms,old.terms);assert.deepEqual(next.technologies.map(x=>x.id),[id]);assert.ok(fs.existsSync(path.join(root,next.technologies[0].catalog_path)));if(!r.production_verified_at)assert.equal(index.last_successful_publish_at,'2026-12-21T23:07:05Z');
});
