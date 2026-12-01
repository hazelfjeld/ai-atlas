const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
test('Midwidth Discover keeps the feed full width with its secondary rail below', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-midwidth-discover-reading:begin */')[1]?.split('/* atlas-midwidth-discover-reading:end */')[0];
  assert.ok(block);
  assert.match(block, /@media \(min-width:901px\) and \(max-width:1150px\)\{/);
  assert.match(block, /\.app-shell \.discover-layout\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(block, /\.app-shell \.discover-rail\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);align-items:start\}/);
  assert.doesNotMatch(block, /display\s*:\s*none|\.sidebar|\.topbar|\.site-chrome/);
  assert.ok(read('index.html').includes('class="discover-rail"'));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css), 'offline carries exact shared CSS');
});
