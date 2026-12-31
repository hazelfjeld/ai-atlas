'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Hutch++ and QDecay retain canonical provenance, searchable aliases, reciprocal links and offline records',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),manifest=read('terms/manifest.json'),guides=read('content/term-guides.json'),sources=read('data/dictionary-sources.json'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 for(const [id,alias,proposal] of [['MLD-1452','Hutch++','term-proposal:hutch-plus-plus'],['MLD-1453','QDecay','term-proposal:query-dependent-decay:2612.49109']]){
  const r=rows.find(x=>x.id===id);assert.ok(r);assert.ok(C.matches(r,alias));for(const a of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(s=>C.normalize(s)===C.normalize(a))).length,1);
  assert.equal(p.catalog_additions.terms.find(x=>x.id===id).source_proposal_id,proposal);assert.equal(manifest[id].expanded,true);assert.equal(digest(manifest[id].path),manifest[id].sha256);
  for(const other of r.related_ids)assert.ok(fs.readFileSync(manifest[other].path,'utf8').includes(manifest[id].path.split('/').at(-1)));
  assert.ok(r.source_ids.every(i=>sources.some(x=>x.id===i)));assert.ok(guides[id].prerequisites.every(i=>rows.some(x=>x.id===i)));assert.ok(offline.includes('"id":"'+id+'","term":"'+r.term+'"'));
 }
 assert.match(guides['MLD-1452'].sections[3][1],/positive semidefinite/);assert.match(guides['MLD-1453'].sections[3][1],/not independent replication/);
 assert.equal(rows.length,p.published_counts.terms);
});
