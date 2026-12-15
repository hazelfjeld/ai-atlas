'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1355',proposal='term-proposal:single-forward-self-speculative-decoding:2026-12-13';
test('single-forward decoding is a distinct searchable technique linked to its parent concepts',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),manifest=json('terms/manifest.json'),guides=json('content/term-guides.json'),r=rows.find(x=>x.id===id);
 assert.equal(r.term,'Single-forward self-speculative decoding');
 for(const label of [r.term,...r.aliases]){assert.ok(core.matches(r,label));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(label))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(manifest[id].path,core.termPath(r));assert.equal(manifest[id].expanded,true);assert.equal(guides[id].citations.length,3);
 for(const link of r.related_ids){assert.ok(read(manifest[id].path).includes(path.basename(manifest[link].path)));assert.ok(read(manifest[link].path).includes(path.basename(manifest[id].path)));}
});
test('December 15 catalog-only edition retains the original receipt and cannot claim fresh news',()=>{
 const ledger=json('data/daily/published-batches.json').receipts,idx=json('data/daily/index.json');const receipt=ledger.find(x=>x.batch_id==='catalog-publication-20261215-single-forward-self-speculative'),source=ledger.find(x=>x.batch_id===receipt.source_batch_id);
 assert.equal(receipt.source_batch_sha256,source.source_batch_sha256);assert.equal(source.source_batch_sha256,'cb3f18ef1cc468058fdefd64941adbca25046aa60e91fb8b7b8a4f60605c0292');
 assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(receipt.accepted_term_ids,[id]);
 const e=idx.editions.find(x=>x.date==='2026-12-15'&&x.revision===1),b=fs.readFileSync(path.join(root,e.path));assert.equal(b.length,e.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);const ed=daily.validateEdition(JSON.parse(b),e);
 assert.equal(ed.news.length,0);assert.deepEqual(ed.terms.map(x=>x.id),[id]);assert.equal(ed.coverage.status,'partial');assert.match(ed.coverage.note,/no new news collection/);
 assert.equal(idx.editions.find(x=>x.date==='2026-12-14'&&x.revision===6).sha256,'77bc14c96ea13b5744832ca9d6cce7b8ed39537ed555e12750e3b91eb7a50bf6');
});
