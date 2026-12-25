'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
test('WSP and MoVA are distinct searchable sourced terms with bidirectional links',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json'),sources=read('data/dictionary-sources.json');
 for(const id of ['MLD-1411','MLD-1412']){const r=rows.find(x=>x.id===id);assert.ok(r);for(const n of [r.term,...r.aliases]){assert.equal(rows.filter(x=>[x.term,...(x.aliases||[])].some(v=>norm(v)===norm(n))).length,1);assert.ok(C.matches(r,n));}
 assert.ok(rows.some(x=>Number(x.id.slice(4))<1411&&x.topic===r.topic));assert.ok(g[id].sections.length>=6);assert.ok(r.source_ids.every(i=>sources.some(s=>s.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));}
});
test('December 24 v6 is cumulative and resolves two distinct deferred proposals',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===5),b=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===6),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'a53300861d7646c35f155d59e49df0a9560b73bf8edef02dfebcb297252b9ff3');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes','coverage'])assert.deepEqual(after[k],before[k]);assert.deepEqual(after.terms.slice(0,-2),before.terms);assert.deepEqual(after.terms.slice(-2).map(x=>x.id),['MLD-1411','MLD-1412']);
 const l=read('data/daily/published-batches.json').receipts;
 for(const [name,id] of [['wsp','MLD-1411'],['mova','MLD-1412']]){const r=l.find(x=>x.batch_id==='catalog-publication-20261224-'+name),s=l.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,s.source_batch_sha256);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,[id]);for(const q of r.resolved_catalog_proposal_ids){assert.ok(s.deferred_catalog_proposal_ids.includes(q));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(q)).length,1);}}
});

test('Certified WSP and MoVA revision advances the verified clock and accessible archive shortcut',()=>{
 const idx=read('data/daily/index.json'),ledger=read('data/daily/published-batches.json').receipts;
 for(const name of ['wsp','mova']){const r=ledger.find(x=>x.batch_id==='catalog-publication-20261224-'+name);assert.equal(r.production_verified_revision,6);assert.equal(r.production_commit,'c1beda0c5060d9fc973f12bcb3008344dacc2567');assert.equal(r.production_workflow_run_id,51724715154);assert.equal(r.githack_workflow_run_id,51724715116);assert.equal(r.production_verified_at,'2026-12-25T04:58:16Z');assert.ok(Date.parse(idx.last_successful_publish_at)>=Date.parse(r.production_verified_at));}
 if(idx.editions.at(-1).date==='2026-12-24'&&idx.editions.at(-1).revision===6){const html=fs.readFileSync('whats-new.html','utf8'),start=html.indexOf('id="scriptfree-daily-archive"'),fallback=html.slice(start,html.indexOf('</section>',start));assert.ok(start>=0);assert.ok(fallback.includes('data-edition-date="2026-12-24"'));assert.ok(fallback.includes('href="data/daily/editions/2026-12-24-v6.json"'));assert.ok(fallback.includes('edition (11 reports total).'));assert.equal(idx.last_successful_publish_at,'2026-12-25T04:58:16Z');}
});
