'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
test('Calculator landing uses the existing Discover heading and responsive reading frame',()=>{
 const html=read('calculators.html'),css=read('site-chrome.css'),legacy=read('calculators.css');
 assert.match(html,/<header class="calc-intro"><div class="discover-heading"><div><p class="eyebrow">RESEARCH PLANNING TOOLS<\/p><h1>Research calculators<\/h1><\/div><\/div><p class="lead">/);
 assert.doesNotMatch(legacy,/\.calc-intro h1\{/);
 assert.match(css,/\.calc-page > \.calc-main,\s*\.app-shell \.workspace > main\{padding-top:var\(--atlas-workspace-intro-inset\)\}/);
 assert.match(css,/\.calc-main > \.calc-intro > \.lead,/);
 assert.match(css,/\.term-shell,\s*\.calc-main,\s*\.review-shell,/);
 const mobile=css.split('/* atlas-mobile-first-content-alignment:begin */')[1].split('/* atlas-mobile-first-content-alignment:end */')[0];
 assert.match(mobile,/\.calc-page > \.calc-main,/);
 assert.match(mobile,/padding-top:calc\(var\(--atlas-workspace-intro-inset\) - 1px\)/);
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
 assert.match(html,/id="calculator-menu"/);assert.match(html,/id="calculator-list"/);assert.match(html,/<noscript>/);
});
