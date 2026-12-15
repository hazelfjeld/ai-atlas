'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const ids=['MLD-1358','MLD-1359','MLD-1360'],proposals=['term-proposal:control-variate','term-proposal:programmatic-inference','term-proposal:shared-drift-peft'];
test('December 15 collector techniques are distinct, searchable and source-linked with reciprocal references',()=>{
 const p=json('publication.json'),rows=p.extensions.terms.flatMap(x=>json(x.path)),m=json('terms/manifest.json'),g=json('content/term-guides.json');
 for (const [i,id] of ids.entries()) {const r=rows.find(x=>x.id===id);assert.ok(r);for(const label of [r.term,...r.aliases]) {assert.ok(core.matches(r,label));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(label))).length,1);}
 assert.ok(p.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposals[i]));assert.equal(m[id].path,core.termPath(r));assert.equal(m[id].expanded,true);assert.ok(g[id].sections.length>=4);assert.ok(g[id].citations.length>=1);
 for(const l of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[l].path)));assert.ok(read(m[l].path).includes(path.basename(m[id].path)));}}
 assert.match(JSON.stringify(g[ids[0]]),/56\.25% reduction/);
});
test('December 15 revision 4 retains verified catalog-only revision 3 and consumes the exact fresh source batch once',()=>{
 const index=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,receipt=ledger.find(x=>x.batch_id==='atlas-daily-20261215-142200z-source-review-a');assert.ok(receipt);assert.equal(ledger.filter(x=>x.batch_id===receipt.batch_id).length,1);assert.equal(receipt.source_batch_sha256,'209e044b6819c8d5f6be588649872057c767aa6d9e704aec54655436666a066b');assert.equal(receipt.source_batch_bytes,35890);assert.deepEqual(receipt.accepted_term_ids,ids);assert.deepEqual(receipt.deferred_catalog_proposal_ids,['tech-proposal:fishaudio-realtime1-mini:2026-12-15','tech-proposal:slm4all-v1:2026-12-15']);
 const get=rev=>{const e=index.editions.find(x=>x.date==='2026-12-15'&&x.revision===rev),b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);return daily.validateEdition(JSON.parse(b),e);};
 assert.equal(index.editions.find(x=>x.date==='2026-12-15'&&x.revision===3).sha256,'b908ca5d23eb58a6858b921e137a113b9d81c23f8812ca80a334685ca106c385');const before=get(3),after=get(4);assert.deepEqual(after.terms.slice(0,before.terms.length),before.terms);assert.deepEqual(after.terms.slice(-3).map(x=>x.id),ids);assert.equal(after.news.length,8);assert.equal(after.coverage.status,'partial');assert.deepEqual(after.news.map(x=>x.id),receipt.accepted_news_ids);assert.equal(after.news.find(x=>x.id.includes('fish-audio')).publication_date,null);
});
test('Certified December 15 news appears in the script-free archive until superseded',()=>{
 const index=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,receipt=ledger.find(x=>x.batch_id==='atlas-daily-20261215-142200z-source-review-a');
 const verified=new Set(ledger.filter(x=>x.production_verified_at&&x.publication_outcome.endsWith('_verified')).map(x=>x.publication_edition));
 const latest=index.editions.filter(x=>verified.has(x.date+'-v'+x.revision)&&json(x.path).news.length).at(-1);
 if(receipt.production_verified_at&&latest?.date==='2026-12-15'&&latest.revision===4){const html=read('whats-new.html').split('id="scriptfree-daily-archive"')[1].split('</section>')[0];const edition=json(latest.path);assert.ok(html.includes('data-edition-date="2026-12-15"'));assert.ok(html.includes('href="'+latest.path+'"'));for(const story of edition.news.slice(0,3))assert.ok(html.includes(story.source_url));assert.ok(html.includes('(8 reports total)'));}
});
