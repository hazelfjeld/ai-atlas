'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8')),id='MLD-1373',proposal='term-proposal:weight-space-sampling:2026-12-17';
test('Weight-space sampling is distinct, searchable, and linked to related decoding techniques',()=>{
 const p=read('publication.json'),all=p.extensions.terms.flatMap(f=>read(f.path)),r=all.find(x=>x.id===id),g=read('content/term-guides.json')[id],m=read('terms/manifest.json');
 assert.equal(r.term,'Weight-space sampling'); for(const a of [r.term,...r.aliases]){assert.ok(core.matches(r,a));assert.equal(all.filter(x=>[x.term,...x.aliases].some(b=>core.normalize(b)===core.normalize(a))).length,1);}
 assert.equal(m[id].path,core.termPath(r));assert.ok(m[id].expanded);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const k of r.related_ids){assert.ok(all.some(x=>x.id===k));assert.ok(fs.readFileSync(m[k].path,'utf8').includes(path.basename(m[id].path)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id)); assert.match(g.sections.map(x=>x[1]).join(' '),/0\.048/);assert.match(r.caveat,/not distributional equivalence/);
});
test('Weight-space sampling candidate resolves one queued proposal and preserves every prior daily revision',()=>{
 const idx=D.validateIndex(read('data/daily/index.json')),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261217-weight-space-sampling'),src=l.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
 const old=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-17-v4.json'),ref=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-17-v5.json');assert.equal(crypto.createHash('sha256').update(fs.readFileSync(old.path)).digest('hex'),'27afabe1241d9b405b678c3a46dfc6400d61f504c3fd01722d3ed4601e3433b7');const raw=fs.readFileSync(ref.path);assert.equal(raw.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),ref.sha256);const e=D.validateEdition(JSON.parse(raw),ref);assert.equal(e.news.length,0);assert.deepEqual(e.terms.slice(0,-1),read(old.path).terms);assert.equal(e.terms.at(-1).id,id);assert.equal(idx.last_successful_publish_at,l.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
