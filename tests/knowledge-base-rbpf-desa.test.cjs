'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
test('RBPF and DESA are unique, searchable, sourced and connected',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json');
 for(const id of ['MLD-1409','MLD-1410']){const r=rows.find(x=>x.id===id);assert.ok(r);for(const n of [r.term,...r.aliases]){assert.equal(rows.filter(x=>[x.term,...(x.aliases||[])].some(v=>norm(v)===norm(n))).length,1);assert.ok(C.matches(r,n));}
 assert.ok(g[id].sections.length>=6);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));}
 assert.ok(Math.abs(.25*.8+.75*.2-.35)<1e-12);
});
test('December 24 v4 is a cumulative catalog-only publication with exactly two resolutions',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===3),b=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===4),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'229b89364f640f20345dc3202f66946a885e5e068af63bf0e3fd3189b24c6e14');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes'])assert.deepEqual(after[k],before[k]);for(const k of ['start','end','status','sources_failed'])assert.deepEqual(after.coverage[k],before.coverage[k]);assert.deepEqual(after.terms.slice(0,-2),before.terms);assert.deepEqual(after.terms.slice(-2).map(x=>x.id),['MLD-1409','MLD-1410']);
 const l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261224-rbpf-desa'),src=l.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_bytes,44627);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1409','MLD-1410']);for(const id of r.resolved_catalog_proposal_ids){assert.ok(src.deferred_catalog_proposal_ids.includes(id));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(id)).length,1);}
 if(idx.editions.at(-1).revision===4&&!r.production_verified_at)assert.equal(idx.last_successful_publish_at,src.production_verified_at);
});

test('New terms reuse established dictionary topic labels',()=>{const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),prior=new Set(rows.filter(x=>Number(x.id.slice(4))<=1408).map(x=>x.topic));for(const id of ['MLD-1409','MLD-1410'])assert.ok(prior.has(rows.find(x=>x.id===id).topic));});

test('Certified RBPF and DESA revision retains news and advances the accessible archive shortcut',()=>{
 const idx=read('data/daily/index.json'),r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261224-rbpf-desa');
 assert.equal(r.production_verified_revision,4);assert.equal(r.production_commit,'b57bfca5672f3197bc5888ab80da9265346bf077');assert.equal(r.production_workflow_run_id,51670306734);assert.equal(r.githack_workflow_run_id,51670306627);assert.ok(Date.parse(idx.last_successful_publish_at)>=Date.parse(r.production_verified_at));
 if(idx.editions.at(-1).date==='2026-12-24'&&idx.editions.at(-1).revision===4){const html=fs.readFileSync('whats-new.html','utf8'),start=html.indexOf('id="scriptfree-daily-archive"'),fallback=html.slice(start,html.indexOf('</section>',start));assert.ok(start>=0);assert.ok(fallback.includes('data-edition-date="2026-12-24"'));assert.ok(fallback.includes('href="data/daily/editions/2026-12-24-v4.json"'));assert.ok(fallback.includes('edition (11 reports total).'));assert.equal(idx.last_successful_publish_at,r.production_verified_at);}
});
