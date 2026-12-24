'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),D=require('../daily-core.js'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Born-rule attention is unique, searchable, sourced and connected',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),id='MLD-1407',r=rows.find(x=>x.id===id),m=read('terms/manifest.json'),g=read('content/term-guides.json')[id];
 assert.ok(r);for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...(x.aliases||[])].some(n=>n.toLowerCase().replace(/[^a-z0-9]/g,'')===name.toLowerCase().replace(/[^a-z0-9]/g,''))).length,1);
 assert.equal(rows.filter(x=>C.matches(x,'Born-rule attention')).sort((a,b)=>C.relevance(b,'Born-rule attention')-C.relevance(a,'Born-rule attention'))[0].id,id);
 assert.ok(g.sections.length>=6);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const rel of r.related_ids){assert.ok(fs.readFileSync(m[rel].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[rel].path.split('/').at(-1)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));
});
test('December 24 catalog-only edition preserves the previous verified archive',()=>{
 const idx=read('data/daily/index.json'),a=idx.editions.find(x=>x.date==='2026-12-23'&&x.revision===7),b=idx.editions.find(x=>x.date==='2026-12-24'&&x.revision===1),after=read(b.path);
 assert.equal(hash(a.path),'ab80bbcbba58d2a783df264003a13d7470718ce1c6fae3c12ed4f63886cdc398');assert.equal(hash(b.path),b.sha256);D.validateEdition(after,b);
 for(const k of ['news','technologies','corrections','site_changes'])assert.deepEqual(after[k],[]);assert.equal(after.terms[0].id,'MLD-1407');assert.equal(after.coverage.status,'partial');
 const ledger=read('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261224-born-attention'),src=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'1eb8af047f512c7b36c0760083219688a68a5ae1e602afc6cfad801a7334270f');assert.deepEqual(r.accepted_news_ids,[]);assert.deepEqual(r.accepted_term_ids,['MLD-1407']);assert.ok(src.deferred_catalog_proposal_ids.includes('term-proposal:born-rule-attention:2026-12-03'));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes('term-proposal:born-rule-attention:2026-12-03')).length,1);
});

test('Born kernel matrix-feature recurrence reproduces a phase-sensitive causal weighted sum',()=>{
 // q=(1,i), k1=(1,i), k2=(1,1), k3=(1,-i); all complex two-vectors.
 const q=[[1,0],[0,1]],keys=[[[1,0],[0,1]],[[1,0],[1,0]],[[1,0],[0,-1]]],values=[10,20,30];
 const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],conj=([a,b])=>[a,-b],add=([a,b],[c,d])=>[a+c,b+d];
 const inner=(x,y)=>x.map((v,i)=>mul(conj(v),y[i])).reduce(add,[0,0]);
 const rho=x=>x.map(a=>x.map(b=>mul(a,conj(b))));
 const score=k=>inner(q,k).reduce((s,x)=>s+x*x,0);
 const sum=keys.map(score),direct=sum.reduce((s,w,i)=>s+w*values[i],0)/sum.reduce((s,w)=>s+w,0);
 const state=weights=>q.map((_,i)=>q.map((_,j)=>keys.map((k,n)=>rho(k)[i][j].map(x=>x*weights[n])).reduce(add,[0,0])));
 const contract=M=>q.flatMap((_,i)=>q.map((_,j)=>mul(rho(q)[i][j],M[j][i]))).reduce(add,[0,0]);
 assert.deepEqual(sum,[4,2,0]);assert.ok(Math.abs(contract(state(values))[0]/contract(state([1,1,1]))[0]-direct)<1e-12);
});

test('Certified catalog-only edition has a script-free shortcut without relabeling news',()=>{
 const idx=read('data/daily/index.json'),r=read('data/daily/published-batches.json').receipts.find(x=>x.batch_id==='catalog-publication-20261224-born-attention'),html=fs.readFileSync('whats-new.html','utf8');
 assert.ok(r.production_verified_at);assert.equal(r.production_verified_revision,1);assert.equal(r.production_commit,'5cc0a3529336b24bf8b3571d25ed5f71b2d68c0e');assert.ok(Date.parse(idx.last_successful_publish_at)>=Date.parse(r.production_verified_at));
 const fallback=html.match(/<section class="site-static-fallback" id="scriptfree-daily-archive"[\s\S]*?<\/section>/)?.[0];assert.ok(fallback);assert.ok(fallback.includes('data/daily/editions/2026-12-24-v1.json')||Date.parse(idx.last_successful_publish_at)>Date.parse(r.production_verified_at));
 if(idx.editions.at(-1).date==='2026-12-24'&&idx.editions.at(-1).revision===1){assert.match(fallback,/data-edition-date="2026-12-23"/);assert.ok(fallback.includes('href="data/daily/editions/2026-12-24-v1.json">December 24, 2026 · reviewed edition JSON</a>'));assert.deepEqual(read('data/daily/editions/2026-12-24-v1.json').news,[]);}
});
