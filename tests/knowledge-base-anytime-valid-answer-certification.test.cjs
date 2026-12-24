'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Anytime-valid answer certification is searchable, sourced and connected',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),id='MLD-1406',r=rows.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.ok(r);assert.equal(rows.filter(x=>[x.term,...x.aliases].some(n=>n.toLowerCase()==='anytime-valid answer certification')).length,1);
 assert.equal(rows.filter(x=>C.matches(x,'Anytime-valid answer certification')).sort((a,b)=>C.relevance(b,'Anytime-valid answer certification')-C.relevance(a,'Anytime-valid answer certification'))[0].id,id);
 assert.ok(g.sections.length>=6);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));assert.ok(!r.related_ids.includes('MLD-0078'));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));
});
test('December 23 v7 retains v6 evidence and resolves one original proposal',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===6),b=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===7),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'34da1499a1c34d0e84ef267f4b175ae9a66cd70cd07849bdc7cf2cd635375a1f');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes','coverage'])assert.deepEqual(after[k],before[k]);assert.deepEqual(after.terms.slice(0,-1),before.terms);assert.equal(after.terms.at(-1).id,'MLD-1406');
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261223-anytime-valid'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'4cfd97f0d01165e5b291ed49b265d20e72fefe4652dee1f4024e6abb2b9cc5f5');assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1406']);assert.ok(src.deferred_catalog_proposal_ids.includes('term-proposal:anytime-valid-answer-stopping:2026-11-21'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:anytime-valid-answer-stopping:2026-11-21')).length,1);
});
