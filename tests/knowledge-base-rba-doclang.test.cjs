'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
test('RBA and DocLang are distinct searchable source-reviewed concepts with generated links',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json'),s=read('data/dictionary-sources.json');
 for(const id of ['MLD-1413','MLD-1414']){const r=rows.find(x=>x.id===id);assert.ok(r);for(const n of [r.term,...r.aliases]){assert.equal(rows.filter(x=>[x.term,...(x.aliases||[])].some(v=>norm(v)===norm(n))).length,1);assert.ok(C.matches(r,n));}
 assert.ok(rows.some(x=>Number(x.id.slice(4))<1413&&x.topic===r.topic));assert.ok(g[id].sections.length>=6);assert.ok(r.source_ids.every(i=>s.some(x=>x.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));}
});
test('December 25 catalog-only edition resolves two queued proposals without modifying earlier archive',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===6),b=idx.editions.find(x=>x.date==='2026-12-25'&&x.revision===1),e=read(b.path);
 assert.equal(hash(a.path),'1e49e2758e1d73a0b5bdbbcf5d357cfb6a52a668968d0a973529ad22bf68903f');assert.equal(hash(b.path),b.sha256);D.validateEdition(e,b);assert.equal(e.coverage.status,'partial');assert.match(e.coverage.note,/No news collection/);assert.deepEqual(e.news,[]);assert.deepEqual(e.terms.map(x=>x.id),['MLD-1413','MLD-1414']);
 const l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261225-rba-doclang'),s=l.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.equal(r.source_batch_bytes,41159);assert.deepEqual(r.accepted_news_ids,[]);for(const id of r.resolved_catalog_proposal_ids){assert.ok(s.deferred_catalog_proposal_ids.includes(id));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);}
 if(idx.editions.at(-1).path===b.path&&!r.production_verified_at)assert.equal(idx.last_successful_publish_at,'2026-12-25T04:58:16Z');
});

test('Certified December 25 catalog-only edition keeps news fallback separate and advances verified clock',()=>{
 const idx=read('data/daily/index.json'),r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261225-rba-doclang');assert.equal(r.production_commit,'600f32f55a111bfd4266383d881fe8bb92411758');assert.equal(r.production_verified_revision,1);assert.equal(r.production_workflow_run_id,51754977600);assert.equal(r.githack_workflow_run_id,51754977571);assert.equal(r.production_verified_at,'2026-12-25T08:59:38Z');assert.ok(Date.parse(idx.last_successful_publish_at)>=Date.parse(r.production_verified_at));
 if(idx.editions.at(-1).path==='data/daily/editions/2026-12-25-v1.json'){const html=fs.readFileSync('whats-new.html','utf8'),start=html.indexOf('id="scriptfree-daily-archive"'),fallback=html.slice(start,html.indexOf('</section>',start));assert.ok(start>=0);assert.ok(fallback.includes('data-edition-date="2026-12-24"'));assert.ok(fallback.includes('href="data/daily/editions/2026-12-25-v1.json"'));assert.ok(fallback.includes('href="data/daily/editions/2026-12-24-v6.json"'));assert.equal(idx.last_successful_publish_at,'2026-12-25T08:59:38Z');}
});
