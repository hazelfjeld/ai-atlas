'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('reference desks and collection landings share one intro-to-content gap before hydration',()=>{
 const css=read('site-chrome.css'),block=css.split('/* atlas-shared-introduction-copy:begin */')[1]?.split('/* atlas-shared-introduction-copy:end */')[0];
 assert.ok(block);assert.match(block,/--atlas-intro-content-gap:24px/);
 assert.match(block,/\.playbook-shell > main > \.playbook-note\)\{margin-block:var\(--atlas-intro-content-gap\) 20px\}/);
 assert.match(block,/\.term-shell > header\.hero:has\(> p:not\(\.eyebrow\)\)\) > p:last-child\{margin-block-end:0\}/);
 assert.match(block,/\.term-shell > header\.hero:has\(> p:not\(\.eyebrow\)\)\{\s*padding-block-end:calc\(var\(--atlas-intro-content-gap\) \/ 2 - 1px\);/);
 assert.match(block,/\.term-shell > header\.hero:has\(> p:not\(\.eyebrow\)\) \+ :is\(\.notice,\.profile-section,\.detail-block,\.reference-grid\)\{\s*margin-block-start:calc\(var\(--atlas-intro-content-gap\) \/ 2\);/);
 for(const route of ['about.html','terms/index.html','technology/index.html','terms/MLD-0001-a-b-test.html','technology/TECH-0216-pytorch.html']){
  const html=read(route);assert.match(html,/<main class="term-shell">/);assert.match(html,/<header class="hero" id="main" tabindex="-1">/);assert.match(html,/<\/header>\s*<(?:p|section|div)\b[^>]*\bclass="(?:notice|profile-section|detail-block|reference-grid)(?:\s[^"]*)?"/);
 }
 assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
 assert.match(read('tests/site-deployment-browser.py'),/Shared reference introduction gap/);
});
