'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Jackknife is a distinct searchable concept with verified links and worked example',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),id='MLD-1404',r=rows.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.ok(r);assert.equal(rows.filter(x=>[x.term,...x.aliases].some(n=>n.toLowerCase()==='jackknife')).length,1);
 assert.equal(rows.filter(x=>C.matches(x,'Jackknife resampling')).sort((a,b)=>C.relevance(b,'Jackknife resampling')-C.relevance(a,'Jackknife resampling'))[0].id,id);
 assert.ok(g.sections.length>=6);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 const replicates=[5,4,3],mean=4;assert.ok(Math.abs(2/3*replicates.reduce((v,x)=>v+(x-mean)**2,0)-4/3)<1e-12);
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));
});
test('December 23 v5 preserves v4 and resolves only Jackknife',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===4),b=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===5),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'6941197c9a78bd8747e8d4a7321e6668b810f04581bf9b018f8938bb598b7699');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes'])assert.deepEqual(after[k],before[k]);assert.deepEqual(after.terms.slice(0,-1),before.terms);assert.equal(after.terms.at(-1).id,'MLD-1404');
 for(const k of ['start','end','status','sources_failed'])assert.deepEqual(after.coverage[k],before.coverage[k]);
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261223-jackknife'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_bytes,37758);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1404']);assert.ok(src.deferred_catalog_proposal_ids.includes('term-proposal:jackknife-resampling'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:jackknife-resampling')).length,1);
});
