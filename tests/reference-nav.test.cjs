const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('site-theme.js', 'utf8');
const helper = source.match(/function syncReferenceParentSelection\(chrome\) \{[\s\S]*?\n\}/)?.[0];

function simulate({breadcrumb=true, desktopCount=1, mobileCount=1, desktopHref='../index.html#/dictionary', mobileHref=desktopHref}={}) {
  const link = href => ({href, current:'page', getAttribute(name) {assert.equal(name,'href'); return this.href;}, setAttribute(name,value) {assert.equal(name,'aria-current'); this.current=value;}});
  const desktop = Array.from({length:desktopCount}, () => link(desktopHref));
  const mobile = Array.from({length:mobileCount}, () => link(mobileHref));
  const current = links => links.filter(link => link.current==='page');
  const document = {
    querySelector(selector) {assert.equal(selector,'main.term-shell .breadcrumb-links > span[aria-current="page"]'); return breadcrumb ? {} : null;},
    querySelectorAll(selector) {assert.equal(selector,'.site-chrome .site-chrome__links a[aria-current="page"]'); return current(desktop);}
  };
  const chrome = {querySelectorAll(selector) {assert.equal(selector,'.site-mobile-chrome__menu a[aria-current="page"]'); return current(mobile);}};
  vm.runInNewContext(helper+'; syncReferenceParentSelection(chrome); syncReferenceParentSelection(chrome);',{document,chrome});
  return [...desktop,...mobile].map(link=>link.current);
}

test('shared hydration identifies reference parent sections, not article pages',()=>{
  assert.ok(helper);
  assert.match(source,/ensureSharedWorkspaceTitle\(chrome, label\);\s*syncReferenceParentSelection\(chrome\);/);
  for (const route of ['dictionary','technologies']) {
    assert.deepEqual(simulate({desktopHref:'../index.html#/'+route}), ['location','location']);
  }
  assert.deepEqual(simulate({breadcrumb:false}), ['page','page']);
  assert.deepEqual(simulate({mobileHref:'../index.html#/overview'}), ['page','page']);
  assert.deepEqual(simulate({desktopCount:2}), ['page','page','page']);
  assert.deepEqual(simulate({mobileCount:0}), ['page']);
  assert.deepEqual(simulate({desktopHref:''}), ['page','page']);
  assert.ok(fs.readFileSync('downloads/Atlas_Demo_Offline.html','utf8').includes(helper));
});

// The article breadcrumb is the actual current page. Both independent
// navigation landmarks point to the parent workspace from first paint.
test('every generated detail article identifies its parent workspace before scripts load',()=>{
  const path=require('node:path');
  for(const [dir,re,parent] of [['terms',/^MLD-.*\.html$/,'dictionary'],['technology',/^TECH-.*\.html$/,'technologies']]){
    const files=fs.readdirSync(dir).filter(name=>re.test(name));
    assert.ok(files.length>0);
    for(const file of files){
      const html=fs.readFileSync(path.join(dir,file),'utf8');
      for(const selector of ['<nav class="site-mobile-chrome__menu"','<nav class="site-chrome term-nav"']){
        const start=html.indexOf(selector);assert.ok(start>=0,file);
        const nav=html.slice(start,html.indexOf('</nav>',start));
        assert.equal((nav.match(/aria-current=/g)||[]).length,1,file);
        assert.ok(nav.includes('href="../index.html#/'+parent+'" aria-current="location"'),file);
        assert.ok(!nav.includes('aria-current="page"'),file);
      }
      assert.match(html,/<p class="breadcrumb-links">[^<]*(?:<[^>]+>[^<]*<\/a>[^<]*)*<span aria-current="page">[^<]+<\/span><\/p>/,file);
    }
  }
});
