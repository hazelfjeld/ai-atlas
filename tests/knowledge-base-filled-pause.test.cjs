const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('filled pause is uniquely cataloged and source-linked without changing prior editions',()=>{
 const p=read('publication.json'),rows=p.extensions.terms.flatMap(f=>read(f.path)),r=rows.find(x=>x.id==='MLD-1376');
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 for(const name of [r.term,...r.aliases])assert.equal(rows.filter(x=>[x.term,...x.aliases].some(t=>norm(t)===norm(name))).length,1);
 assert.ok(r.related_ids.every(id=>rows.some(x=>x.id===id)));
 assert.ok(r.source_ids.every(id=>read('data/dictionary-sources.json').some(s=>s.id===id)));
 assert.ok(read('content/term-guides.json')['MLD-1376'].sections.length>=5);
 const html=fs.readFileSync('terms/MLD-1376-filled-pause.html','utf8');assert.match(html,/Filled pause/);assert.match(html,/33\.3%/);
 const e=read('data/daily/index.json').editions.find(x=>x.date==='2026-12-17'&&x.revision===8);assert.equal(digest(e.path),e.sha256);assert.equal(fs.statSync(e.path).size,e.bytes);
 assert.equal(read(e.path).news.length,0);assert.ok(read(e.path).terms.some(x=>x.id==='MLD-1376'));
 assert.equal(digest('data/daily/editions/2026-12-17-v7.json'),'7e8e5e8219c691bdac65381dc455c6c0f60ce0eacc175704e13f707a6e98a4a6');
});
