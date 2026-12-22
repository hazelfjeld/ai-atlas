const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const c=require('../calculators.js');
const close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' != '+b);
test('6ND training and rental cost use effective aggregate FLOP/s',()=>{
 const r=c.training(3e8,6e9,65,2,.35,.5);
 close(r.C,1.08e19);close(r.hours,1.08e19/(45.5e12*3600));close(r.cost,r.hours);close(r.gpuHours,r.hours*2);
 close(c.budget(3e8,65,2,.35,r.hours).D,6e9);
});
test('Chinchilla loss decomposes into fitted size and data terms, and compare preserves compute',()=>{
 const r=c.loss(1e9,20e9);close(r.loss,1.69+406.4/1e9**.34+410.7/20e9**.28);
 close(r.loss-r.floor,r.reducible);assert.ok(c.loss(1e9,1e20).loss<r.loss);
 const diff=c.compare(4e9,80e9,2e9,160e9);close(diff.computeRatio,1);
});
test('compute allocation satisfies budget and minimizes loss near optimum',()=>{
 const C=1e20,r=c.optimal(C);close(6*r.N*r.D,C);close(6*r.ruleN*r.ruleD,C);
 for(const multiplier of [.5,2])assert.ok(r.loss<c.loss(r.N*multiplier,r.D/multiplier).loss);
});
test('weight and KV memory, roofline, LoRA and dataset math',()=>{
 const m=c.memory(7e9,4,32,8,128,8192,1,16);close(m.weights,3.5e9);close(m.kv,1073741824);
 close(c.decode(7e9,4,300,30).ceiling,300e9/3.5e9);
 close(c.lora(16,4096,4096,128,7e9).params,16777216);
 close(c.dataset(10000,512,3,32,1024).steps,469);
});
test('Wilson interval and invalid inputs are handled',()=>{
 const r=c.evalSize(500,.75);assert.ok(r.lower<75&&r.upper>75);
 assert.equal(c.evalSize(10,0).lower,0);assert.equal(c.evalSize(10,1).upper,100);
 assert.throws(()=>c.training(1,1,1,1,1.1));assert.throws(()=>c.loss(0,1));assert.throws(()=>c.memory(1,4,1,1,1,1,0,16));assert.throws(()=>c.lora(20,10,10,1,100));assert.throws(()=>c.evalSize(1,1.1));
});
test('calculator route is discoverable and included in public allowlist',()=>{
 const html=fs.readFileSync('index.html','utf8'), allow=JSON.parse(fs.readFileSync('deploy/public-files.json','utf8'));
 assert.equal((html.match(/href="calculators.html"/g)||[]).length,2);
 for(const file of ['calculators.html','calculators.js','calculators.css'])assert.ok(allow.root_files.includes(file));
 assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes('https://aiupdates.app/calculators.html'));
});

test('shared first-paint calculator entries preserve native route, order and selection',()=>{
 for(const route of ['index.html','whats-new.html','research.html','playbooks.html','games.html','about.html','technologies.html','catalog-review.html','hardware-review.html','demo.html','terms/index.html','technology/index.html','terms/MLD-1400-antithetic-variates.html','technology/TECH-0006-anthropic-claude-api.html','calculators.html']){
  const html=fs.readFileSync(route,'utf8'),prefix=route.includes('/')?'../':'',current=route==='calculators.html'?' aria-current="page"':'';
  for(const cls of ['calculator-mobile-link','calculator-rail-link']){
   const marker=`class="${cls}" href="${prefix}calculators.html"${current}>`;
   assert.equal(html.split(marker).length,2,route+' '+cls);
  }
  assert.match(html,/<div class="calculator-nav-entry"><a class="calculator-mobile-link"[^>]*>Calculators<\/a><\/div><details class="site-mobile-chrome__more"/);
  assert.match(html,/<div class="calculator-nav-entry"><a class="calculator-rail-link"[^>]*><svg[\s\S]*?<\/svg>Calculators<\/a><\/div><details class="(?:nav-more|site-chrome__more)"/);
 }
 const offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 assert.equal((offline.match(/href="https:\/\/aiupdates.app\/calculators.html" title="Online calculators; internet required"/g)||[]).length,2);
 assert.doesNotMatch(fs.readFileSync('site-theme.js','utf8'),/syncCalculatorNavigation/);
});
