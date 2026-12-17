'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1370',proposal='term-proposal:stt-mram';
test('STT-MRAM is a searchable distinct memory concept with primary sources and reciprocal paths',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),m=json('terms/manifest.json'),r=rows.find(x=>x.id===id),g=json('content/term-guides.json')[id];
 assert.equal(r.term,'STT-MRAM');for(const alias of [r.term,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(m[id].path,core.termPath(r));assert.ok(m[id].expanded);assert.equal(g.sections.length,5);assert.equal(g.citations.length,3);
 for(const link of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[link].path)));assert.ok(read(m[link].path).includes(path.basename(m[id].path)));}
 assert.match(g.sections.map(s=>s[1]).join(' '),/40 ms/);assert.match(g.sections.map(s=>s[1]).join(' '),/not independent replication/);assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));assert.ok(read('terms/index.html').includes(path.basename(m[id].path)));assert.ok(r.source_ids.every(i=>json('data/dictionary-sources.json').some(s=>s.id===i)));
});
test('December 17 catalog-only edition preserves the previous certified archive and resolves only its original proposal',()=>{
 const idx=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261217-stt-mram'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'f6d155caec1fda714b8fdd456ec47cc886dd10856159b65b9745c69d64b9adb3');assert.equal(r.source_batch_bytes,32219);assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_term_ids,[id]);
 const old=idx.editions.find(x=>x.date==='2026-12-16'&&x.revision===8);assert.equal(crypto.createHash('sha256').update(read(old.path)).digest('hex'),'b6fa36a308e1c70808df6176c88b5e2aa04799b852d35dd5bc2b508024c6acb3');
 const e=idx.editions.find(x=>x.date==='2026-12-17'&&x.revision===1),raw=fs.readFileSync(path.join(root,e.path));assert.equal(raw.length,e.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);const v=daily.validateEdition(JSON.parse(raw),e);assert.equal(v.news.length,0);assert.deepEqual(v.terms.map(x=>x.id),[id]);assert.equal(v.coverage.status,'partial');assert.ok(fs.existsSync(path.join(root,v.terms[0].catalog_path)));if(!r.production_verified_at)assert.equal(idx.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
