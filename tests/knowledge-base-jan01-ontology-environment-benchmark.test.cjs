'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js'),D=require('../daily-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ids=['MLD-1457','MLD-1458'],props=['term-proposal:semantic-ontology-layer','term-proposal:environment-grounded-agent-benchmark'];
test('both deferred concepts preserve canonical provenance, search, connections and offline parity',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(x=>read(x.path)),m=read('terms/manifest.json'),g=read('content/term-guides.json'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 for(const [i,id] of ids.entries()){
  const r=rows.find(x=>x.id===id);assert.ok(r);assert.equal(m[id].expanded,true);assert.equal(hash(m[id].path),m[id].sha256);assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,props[i]);
  for(const a of [r.term,...r.aliases]){assert.ok(C.matches(r,a));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(s=>C.normalize(s)===C.normalize(a))).length,1);}
  for(const other of r.related_ids){assert.ok(fs.readFileSync(m[other].path,'utf8').includes(m[id].path.split('/').at(-1)));assert.ok(fs.readFileSync(m[id].path,'utf8').includes(m[other].path.split('/').at(-1)));}
  assert.ok(g[id].prerequisites.every(x=>m[x]));assert.ok(offline.includes('"id":"'+id+'"'));assert.ok(g[id].citations.length>=2);
 }
 assert.ok(!rows.find(x=>x.id===ids[0]).aliases.includes('enterprise semantic layer'));assert.match(g[ids[1]].sections[3][1],/one-shot artifact/);
});
test('revision 6 retains immutable v5 evidence and resolves only the two original deferred proposals',()=>{
 const ix=D.validateIndex(read('data/daily/index.json')),v5=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v5.json'),v6=ix.editions.find(x=>x.path==='data/daily/editions/2027-01-01-v6.json'),a=read(v5.path),b=D.validateEdition(read(v6.path),v6),l=read('data/daily/published-batches.json').receipts,r=l.find(x=>x.batch_id==='catalog-publication-20270101-ontology-environment-benchmark');
 assert.equal(hash(v5.path),'de58bb80693b5c4fe3fddfd151889fb4e7566fb4bb9d9fd15f71d6d06c2d4535');assert.equal(hash(v6.path),v6.sha256);assert.equal(fs.statSync(v6.path).size,v6.bytes);
 for(const k of ['news','technologies','site_changes','corrections','coverage'])assert.deepEqual(b[k],a[k]);assert.deepEqual(b.terms.slice(0,a.terms.length),a.terms);assert.deepEqual(b.terms.slice(a.terms.length).map(x=>x.id),ids);assert.deepEqual(r.resolved_catalog_proposal_ids,props);assert.deepEqual(r.accepted_news_ids,[]);
 const src=l.find(x=>x.batch_id===r.source_batch_id);assert.equal(r.source_batch_sha256,src.source_batch_sha256);assert.equal(r.source_batch_sha256,'2dcb25af14b960f9989527170fd88daf8ba2fb5f42dcff3b72f512b08ddb57d7');for(const p of props){assert.ok(src.deferred_catalog_proposal_ids.includes(p));assert.equal(l.filter(x=>x.resolved_catalog_proposal_ids?.includes(p)).length,1);}
 if(!r.production_verified_at&&ix.editions.at(-1).path===v6.path)assert.equal(ix.last_successful_publish_at,l.findLast(x=>x.production_verified_at).production_verified_at);
});
