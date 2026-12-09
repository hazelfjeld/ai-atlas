const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

for (const enhanced of [true, false]) test(`failed workspace catalog announces recovery and preserves Retry (shared chrome ${enhanced ? 'present' : 'absent'})`, async () => {
  const classes = new Set(), attrs = {}, children = [], formClasses = new Set();
  let reloads = 0, submissions = 0;
  const page = {classList:{add: value => classes.add(value)}, setAttribute:(key,value)=>attrs[key]=value, append: child=>children.push(child)};
  const form = {classList:{add: value => formClasses.add(value)}, addEventListener(type, callback){assert.equal(type,'submit'); assert.equal(typeof callback,'function'); submissions++;}};
  const document = {documentElement:{classList:{contains(name){assert.equal(name,'atlas-enhanced'); return enhanced;}}},getElementById: id => {if(id==='global-search') return form; assert.equal(id,'page'); return page;}, createElement: tag => {assert.equal(tag,'button'); return {};}};
  const window = {ATLAS_READY: Promise.reject(new Error('HTTP 503'))};
  await vm.runInNewContext(read('app.js'), {window,document,location:{reload:()=>reloads++}});
  assert.equal(submissions, enhanced ? 0 : 1);
  assert.equal(formClasses.has('atlas-search-recovery'), !enhanced);
  assert.ok(classes.has('catalog-recovery'));
  assert.equal(attrs.role,'status');
  assert.match(page.textContent,/HTTP 503/);
  assert.equal(children.length,1);
  assert.equal(children[0].textContent,'Retry loading');
  children[0].onclick();
  assert.equal(reloads,1);
});

test('shared recovery styling includes all four workspaces and stays synchronized offline', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-catalog-recovery:begin */')[1].split('/* atlas-shared-catalog-recovery:end */')[0];
  assert.ok(block.includes('#page.catalog-recovery:has(> button)'));
  assert.ok(block.includes(':is(#loading-status,#tech-status,#status.playbook-status):has(> button)'));
  assert.ok(block.includes('min-height:44px'));
  assert.ok(block.includes('var(--atlas-control-surface)'));
  assert.ok(block.includes(':focus-visible'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
  const workspace = read('app.js');
  const archiveLink = 'href="whats-new.html"';
  const offlineArchiveLink = 'href="https://aiupdates.app/whats-new.html" title="Online daily archive; internet required"';
  assert.ok(workspace.includes(archiveLink));
  // Match the offline builder's intentional route rewrites, keeping full-script parity.
  const offlineWorkspace = workspace.replaceAll('href="technology/index.html"', 'href="#/technologies"')
    .replaceAll(archiveLink, offlineArchiveLink).replace(/<\/script/g,'<\\/script');
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(offlineWorkspace));
});
