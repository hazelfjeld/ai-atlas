'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('mobile drawer inherits its typography from shared chrome rather than each editorial body',()=>{
 const css=read('site-chrome.css');assert.match(css,/\.site-mobile-chrome__menu\{line-height:1\.6\}/);assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));assert.match(read('tests/site-deployment-browser.py'),/Shared script-free drawer typography/);
});
