'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1369',proposal='term-proposal:near-memory-computing';
test('Near-memory computing is a distinct searchable architecture with primary sources and reciprocal paths',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),m=json('terms/manifest.json'),r=rows.find(x=>x.id===id),g=json('content/term-guides.json')[id];
 assert.equal(r.term,'Near-memory computing');for(const alias of [r.term,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(m[id].path,core.termPath(r));assert.ok(m[id].expanded);assert.equal(g.sections.length,5);assert.equal(g.citations.length,2);
 for(const link of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[link].path)));assert.ok(read(m[link].path).includes(path.basename(m[id].path)));}
 assert.match(g.sections.map(s=>s[1]).join(' '),/umbrella for both/);assert.match(g.sections.map(s=>s[1]).join(' '),/7\.2 ms/);assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));assert.ok(read('terms/index.html').includes(path.basename(m[id].path)));assert.ok(r.source_ids.every(i=>json('data/dictionary-sources.json').some(s=>s.id===i)));
});
test('Near-memory candidate resolves exactly one prior proposal and preserves verified archive',()=>{
 const idx=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261216-near-memory-computing'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'f6d155caec1fda714b8fdd456ec47cc886dd10856159b65b9745c69d64b9adb3');assert.equal(r.source_batch_bytes,32219);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_term_ids,[id]);
 const old=idx.editions.find(x=>x.date==='2026-12-16'&&x.revision===7);assert.equal(crypto.createHash('sha256').update(read(old.path)).digest('hex'),'f9bb6eb62d1f64f4f1514da1caa60dea25e7faa794365612683774a42855dd30');
 const e=idx.editions.find(x=>x.date==='2026-12-16'&&x.revision===8),raw=fs.readFileSync(path.join(root,e.path));assert.equal(raw.length,e.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);const v=daily.validateEdition(JSON.parse(raw),e);assert.equal(v.news.length,0);assert.deepEqual(v.terms.map(x=>x.id),[id]);assert.equal(v.coverage.status,'partial');assert.ok(fs.existsSync(path.join(root,v.terms[0].catalog_path)));if(!r.production_verified_at)assert.equal(idx.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
