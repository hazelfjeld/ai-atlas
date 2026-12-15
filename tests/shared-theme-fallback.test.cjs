'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const pages=['index.html','about.html','catalog-review.html','demo.html','games.html','hardware-review.html','playbooks.html','research.html','technologies.html','whats-new.html'];
const external='<script src="site-theme.js"></script>';
const marker='<script data-atlas-theme-fallback>';
const scripts=pages.map(page=>{
  const html=read(page), matches=[...html.matchAll(/<script data-atlas-theme-fallback>([\s\S]*?)<\/script>/g)];
  assert.equal(matches.length,1,page);assert.ok(html.includes(external+marker),page);
  assert.ok(html.indexOf(marker)<html.indexOf('</head>'),page);
  return matches[0][1];
});
const fallback=scripts[0];
function run({saved,host='aiupdates.app',enhanced=false,initial,throwStorage=false}={}){
  let reads=0;const classes=new Set(enhanced?['atlas-enhanced']:[]);
  const document={documentElement:{classList:{contains:x=>classes.has(x)},dataset:initial?{theme:initial}:{}}};
  vm.runInNewContext(fallback,{document,location:{hostname:host},localStorage:{getItem(key){reads++;assert.equal(key,'atlas.theme');if(throwStorage)throw Error('blocked');return saved}}});
  return {theme:document.documentElement.dataset.theme,reads,enhanced:classes.has('atlas-enhanced')};
}
test('one generated fallback follows the real parser-blocking script on every root workspace',()=>{
  for(const s of scripts)assert.equal(s,fallback);
  const offline=read('downloads/Atlas_Demo_Offline.html');
  assert.equal(offline.split(marker).length,2);
  assert.ok(offline.includes(marker+fallback+'</script>'));
  assert.ok(offline.indexOf("classList?.add('atlas-enhanced')")<offline.indexOf(marker));
  assert.ok(!offline.includes(external));
});
test('failed shared script retains valid saved appearance without declaring navigation enhanced',()=>{
  for(const saved of ['light','dark'])assert.deepEqual(run({saved}),{theme:saved,reads:1,enhanced:false});
});
test('normal initialization and shared-origin privacy are preserved',()=>{
  assert.deepEqual(run({saved:'dark',enhanced:true,initial:'light'}),{theme:'light',reads:0,enhanced:true});
  for(const host of ['raw.githack.com','rawcdn.githack.com'])assert.deepEqual(run({host,saved:'dark'}),{theme:undefined,reads:0,enhanced:false});
});
test('missing, invalid or inaccessible storage retains the normal CSS fallback',()=>{
  for(const saved of ['sepia','',null,undefined])assert.deepEqual(run({saved}),{theme:undefined,reads:1,enhanced:false});
  assert.deepEqual(run({throwStorage:true}),{theme:undefined,reads:1,enhanced:false});
});

 test('all generated reference pages use the same fallback and relative script exactly once',()=>{
  for(const dir of ['terms','technology']){
    const files=fs.readdirSync(path.join(__dirname,'..',dir)).filter(f=>f.endsWith('.html'));
    assert.ok(files.includes('index.html'));
    for(const file of files){
      const html=read(dir+'/'+file);
      const matches=[...html.matchAll(/<script data-atlas-theme-fallback>([\s\S]*?)<\/script>/g)];
      assert.equal(matches.length,1,file);
      assert.equal(matches[0][1],fallback,file);
      assert.equal(html.split('<script src="../site-theme.js"></script>'+marker).length,2,file);
      assert.ok(html.indexOf(marker)<html.indexOf('</head>'),file);
    }
  }
});
