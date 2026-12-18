'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),D=require('../daily-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8')),id='MLD-1375',proposal='term-proposal:multi-teacher-on-policy-distillation:2026-11-28';
test('Multi-teacher on-policy distillation is a distinct searchable guide with preserved original records',()=>{
 const p=read('publication.json'),all=p.extensions.terms.flatMap(f=>read(f.path)),r=all.find(x=>x.id===id),g=read('content/term-guides.json')[id],m=read('terms/manifest.json');
 assert.equal(r.term,'Multi-teacher on-policy distillation');for(const a of [r.term,...r.aliases]){assert.ok(core.matches(r,a));assert.equal(all.filter(x=>[x.term,...x.aliases].some(b=>core.normalize(b)===core.normalize(a))).length,1);}
 assert.equal(m[id].path,core.termPath(r));assert.ok(m[id].expanded);assert.equal(g.citations.length,3);assert.ok(r.source_ids.every(i=>read('data/dictionary-sources.json').some(s=>s.id===i)));
 for(const k of r.related_ids){assert.ok(all.some(x=>x.id===k));assert.ok(fs.readFileSync(m[k].path,'utf8').includes(path.basename(m[id].path)));}
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(id));assert.match(g.sections.map(x=>x[1]).join(' '),/0\.916 nats/);assert.match(r.caveat,/does not guarantee accuracy or safety/);
});
test('Multi-teacher on-policy distillation resolves only its deferred proposal and preserves all prior revisions',()=>{
 const idx=D.validateIndex(read('data/daily/index.json')),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20261217-multi-teacher-on-policy-distillation'),src=l.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'09c24295c4b6ee2cab58d29d20b29e7dacff02acfcff0ab350e1d8f64ef9433e');assert.ok(src.deferred_catalog_proposal_ids.includes(proposal));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);
 const old=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-17-v6.json'),ref=idx.editions.find(x=>x.path==='data/daily/editions/2026-12-17-v7.json');assert.equal(crypto.createHash('sha256').update(fs.readFileSync(old.path)).digest('hex'),'ae8c207d2559c792a3f0e91a924697953eb2fad2cfbf95e2b49da3a7cabf9a39');const raw=fs.readFileSync(ref.path);assert.equal(raw.length,ref.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),ref.sha256);const e=D.validateEdition(JSON.parse(raw),ref);assert.equal(e.news.length,0);assert.deepEqual(e.terms.slice(0,-1),read(old.path).terms);assert.equal(e.terms.at(-1).id,id);assert.equal(idx.last_successful_publish_at,l.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
