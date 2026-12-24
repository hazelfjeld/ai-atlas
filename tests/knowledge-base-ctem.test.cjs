'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
test('CTEM is unique, searchable, sourced and connected',()=>{
 const rows=read('publication.json').extensions.terms.flatMap(f=>read(f.path)),id='MLD-1408',r=rows.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.ok(r);for(const n of [r.term,...r.aliases]){assert.equal(rows.filter(x=>[x.term,...(x.aliases||[])].some(v=>norm(v)===norm(n))).length,1);assert.ok(C.matches(r,n));}
 assert.ok(g.sections.length>=6);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));
});
test('CTEM catalog-only revision is cumulative and preserves certified v1',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===1),b=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===2),before=read(a.path),after=read(b.path);
 assert.equal(hash(a.path),'fcbbe34e1949d2675f7f00837cebe7c96566c4074306a34aa1931e2a66ffc488');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes'])assert.deepEqual(after[k],before[k]);assert.deepEqual(after.terms.slice(0,-1),before.terms);assert.equal(after.terms.at(-1).id,'MLD-1408');
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261224-ctem'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1408']);assert.ok(src.deferred_catalog_proposal_ids.includes('term-proposal:critical-token-entity-match:2026-12-03'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:critical-token-entity-match:2026-12-03')).length,1);
});
test('Entity-level recovery differs from strict recording success',()=>{
 const clips=[[true,true],[false],[true,false,true]],total=clips.flat().length,matched=clips.flat().filter(Boolean).length;
 assert.equal(matched/total,4/6);assert.equal(clips.filter(c=>c.every(Boolean)).length/clips.length,1/3);
});
