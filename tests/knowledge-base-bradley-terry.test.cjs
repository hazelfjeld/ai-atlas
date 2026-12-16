'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../core.js'),daily=require('../daily-core.js'),root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const id='MLD-1363',proposal='term-proposal:bradley-terry-preference-model:2026-11-16';
test('Bradley-Terry preference model is distinct, searchable, sourced and reciprocally linked',()=>{
 const pub=json('publication.json'),rows=pub.extensions.terms.flatMap(f=>json(f.path)),m=json('terms/manifest.json'),r=rows.find(x=>x.id===id),g=json('content/term-guides.json')[id];
 assert.equal(r.term,'Bradley-Terry preference model');for(const alias of [r.term,...r.aliases]){assert.ok(core.matches(r,alias));assert.equal(rows.filter(x=>[x.term,...x.aliases].some(a=>core.normalize(a)===core.normalize(alias))).length,1);}
 assert.ok(pub.catalog_additions.terms.some(x=>x.id===id&&x.source_proposal_id===proposal));assert.equal(m[id].path,core.termPath(r));assert.equal(m[id].expanded,true);assert.equal(g.sections.length,5);assert.equal(g.citations.length,3);
 for(const link of r.related_ids){assert.ok(read(m[id].path).includes(path.basename(m[link].path)));assert.ok(read(m[link].path).includes(path.basename(m[id].path)));}
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(id));assert.ok(read('terms/index.html').includes(path.basename(m[id].path)));assert.ok(r.source_ids.every(i=>json('data/dictionary-sources.json').some(s=>s.id===i)));
});
test('Bradley-Terry preference model resolves exactly one queued proposal and does not claim new news',()=>{
 const idx=json('data/daily/index.json'),ledger=json('data/daily/published-batches.json').receipts,r=ledger.find(x=>x.batch_id==='catalog-publication-20261216-bradley-terry'),source=ledger.find(x=>x.batch_id===r.source_batch_id);
 assert.equal(r.source_batch_sha256,source.source_batch_sha256);assert.equal(r.source_batch_sha256,'7fcd9e6bb0987c8f3c8ac2b49ccc4168c177d3fe3da1d3bd564f7631dbc22558');assert.ok(source.deferred_catalog_proposal_ids.includes(proposal));assert.equal(ledger.filter(x=>x.resolved_catalog_proposal_ids?.includes(proposal)).length,1);assert.deepEqual(r.accepted_term_ids,[id]);
 const before=idx.editions.find(x=>x.date==='2026-12-16'&&x.revision===1);assert.equal(crypto.createHash('sha256').update(read(before.path)).digest('hex'),'4c8bf24ab795b81df3a0bf5aa357bc5a22f483243e748eb338f35b89bda459ae');
 const e=idx.editions.find(x=>x.date==='2026-12-16'&&x.revision===2),raw=fs.readFileSync(path.join(root,e.path));assert.equal(raw.length,e.bytes);assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),e.sha256);const v=daily.validateEdition(JSON.parse(raw),e);assert.equal(v.news.length,0);assert.deepEqual(v.terms.map(x=>x.id),['MLD-1362',id]);assert.equal(v.coverage.status,'partial');assert.ok(fs.existsSync(path.join(root,v.terms[1].catalog_path)));if(!r.production_verified_at)assert.equal(idx.last_successful_publish_at,ledger.filter(x=>x.production_verified_at).at(-1).production_verified_at);
});
test('Desktop rail keyboard focus shares one visible treatment in Discover and native page families',()=>{
 const css=read('site-chrome.css'),focus=css.split('/* atlas-shared-desktop-rail-focus:begin */')[1].split('/* atlas-shared-desktop-rail-focus:end */')[0];assert.match(focus,/\.sidebar-actions button:focus-visible/);assert.match(focus,/:is\(\.app-shell > \.sidebar,nav\.site-chrome\) :is\(a,summary\):focus-visible/);assert.match(focus,/outline:3px solid #d9a16f!important;outline-offset:2px!important/);
 for(const p of ['index.html','whats-new.html','research.html','playbooks.html','games.html','about.html','technology/index.html','terms/MLD-1363-bradley-terry-preference-model.html'])assert.ok(read(p).includes('site-chrome.css'),p);assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
