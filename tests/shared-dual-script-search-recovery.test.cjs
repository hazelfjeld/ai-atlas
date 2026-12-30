'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Discover exposes one native browse destination until either existing handler starts',()=>{
 const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('site-chrome.css','utf8'),offline=fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8');
 assert.match(html,/<\/form><a class="global-search atlas-unstarted-search-link" href="terms\/index\.html"/);
 assert.match(html,/<noscript><style>[^<]*\.topbar > a\.atlas-unstarted-search-link\{display:none!important\}/);
 assert.match(css,/html:not\(\.atlas-enhanced\) .app-shell .topbar > form\.global-search:not\(\.atlas-search-recovery\)\{display:none\}/);
 assert.match(css,/html:not\(\.atlas-enhanced\) .app-shell .topbar > form\.global-search:not\(\.atlas-search-recovery\) \+ a\.atlas-unstarted-search-link\{display:flex\}/);
 assert.match(offline,/<\/form><a class="global-search atlas-unstarted-search-link" href="#\/dictionary"/);
 assert.ok(offline.includes(css));
});
