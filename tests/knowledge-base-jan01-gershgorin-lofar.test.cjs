'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const props=['term-proposal:gershgorin-circle-theorem','term-proposal:lofar:2612.50938'];
test('both queued concepts preserve search, canonical provenance, related pages and offline parity',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(x=>read(x.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 for(const [i,id] of ['MLD-1455','MLD-1456'].entries()){
  const r=rows.find(x=>x.id===id);assert.ok(r);assert.equal(m[id].expanded,true);assert.equal(hash(m[id].path),m[id].sha256);assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,props[i]);
  for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(s=>C.normalize(s)===C.normalize(a))).length,1);}
  for(const other of r.related_ids){assert.ok(fs.readFileSync(m[other].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[other].path.split('/').at(-1)));}
  assert.ok(g[id].prerequisites.every(x=>m[x]));assert.ok(offline.includes('"id":"'+id+'"'));
 }
 assert.match(g['MLD-1455'].sections[3][1],/inconclusive/);assert.match(g['MLD-1456'].sections[3][1],/not independent replication/);
});
test('catalog-only revision retains reviewed news, previous catalog records and queue provenance',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),v3=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v3.json'),v4=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v4.json'),a=read(v3.path),b=D.validateEdition(read(v4.path),v4),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20270101-gershgorin-lofar');
 assert.equal(hash(v3.path),'3f70266563b08f444fbf548166668ae165e57aad329f7d76deb2069f84afff50');assert.equal(hash(v4.path),v4.sha256);assert.equal(fs.statSync(v4.path).size,v4.bytes);
 for(const k of ['news','technologies','site_changes','corrections'])assert.deepEqual(b[k],a[k]);assert.deepEqual(b.terms.slice(0,a.terms.length),a.terms);assert.deepEqual(b.terms.slice(a.terms.length).map(x=>x.id),['MLD-1455','MLD-1456']);assert.deepEqual(r.resolved_catalog_proposal_ids,props);
 const src=l.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,src.source_batch_sha256);for(const p of props){assert.ok(src.deferred_catalog_proposal_ids.includes(p));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(p)).length,1);}
 if(!r.production_verified_at&&ix.editions.at(-1).path===v4.path)assert.equal(ix.last_successful_publish_at,l.findLast(x=>x.production_verified_at).production_verified_at);
});
