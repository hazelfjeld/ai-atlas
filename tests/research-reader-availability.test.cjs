'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('Research does not expose unavailable local routes or an endless loading message', () => {
  const html = read('research.html');
  const js = read('checkpoint.js');
  assert.doesNotMatch(html, /\bsite-js-only\b/, 'Research readiness must be independent of shared appearance');
  assert.match(html, /html:not\(\.atlas-research-ready\):not\(\.atlas-research-pending-nav\) \.research-local-nav,html\.atlas-research-failed \.research-local-nav,html:not\(\.atlas-research-ready\) \.notice a\[href="#coverage"\],html:not\(\.atlas-research-reader-started\) #loading-status\{display:none!important\}/);
  assert.match(js, /if \(typeof window\.atlasSyncResearchNavigation === 'function'\)\s*document\.documentElement\.classList\.add\('atlas-research-pending-nav'\)/);
  assert.match(js, /catch \(error\) \{\s*document\.documentElement\.classList\.add\('atlas-research-failed'\)/);
  assert.ok(html.includes('id="scriptfree-research-catalog"'));
  assert.ok(html.includes('id="loading-status" role="status"'));
  assert.match(js, /window\.addEventListener\('hashchange', route\);[\s\S]*document\.documentElement\.classList\.add\('atlas-research-reader-started'\);\s*start\(\);/);
  assert.match(js, /route\(\);[\s\S]*?classList\.add\('atlas-research-ready'\)/);
  assert.equal((js.match(/classList\.add\('atlas-research-ready'\)/g) || []).length, 1);
  assert.doesNotMatch(read('site-theme.js'), /atlas-research-reader-started|atlas-research-ready/);
});
