'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('forced-colors current-section cue includes the shared calculator destination in both rails',()=>{
 const css=read('site-chrome.css'),begin=css.indexOf('/* atlas-forced-current-navigation:begin */'),end=css.indexOf('/* atlas-forced-current-navigation:end */'),block=css.slice(begin,end);
 const selector=':is(#sidebar,nav.site-chrome) .calculator-nav-entry > a.calculator-rail-link';
 assert.ok(begin>css.indexOf('background:transparent!important;text-decoration:none!important;',css.indexOf('/* The research utility sits directly after')));
 assert.ok(block.includes(selector+')[aria-current]'));assert.ok(block.includes(selector+',\n      #navigation'));
 assert.match(block,/--atlas-forced-current:underline/);assert.match(block,/text-decoration-line:var\(--atlas-forced-current,none\)!important/);
 assert.equal(css.split('/* atlas-forced-current-navigation:begin */').length,2);
 for(const p of ['index.html','research.html','terms/MLD-0002-ablation-study.html','calculators.html'])assert.ok(read(p).includes('class="calculator-rail-link"'),p);
 const current=read('calculators.html');assert.match(current,/class="calculator-rail-link"[^>]*aria-current="page"/);assert.match(current,/class="calculator-mobile-link"[^>]*aria-current="page"/);
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});
