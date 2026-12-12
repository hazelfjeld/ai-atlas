'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = read('games.js');
function fixture(window) {
  const classes = new Set(), nodes = new Map();
  const document = {
    documentElement: {classList: {add: name => classes.add(name)}},
    addEventListener() {},
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, {addEventListener() {}, append(child) { this.child = child; }});
      return nodes.get(id);
    },
    createElement() { return {}; }
  };
  window.addEventListener = () => {};
  return {classes, nodes, run: () => vm.runInNewContext(script, {window, document})};
}
test('Games appearance alone cannot expose a false reader progress indicator', async () => {
  assert.match(read('games.css'), /:root:not\(\.atlas-games-reader-started\) :is\(\.catalog-badge,#load-status\)\{display:none!important\}/);
  const html = read('games.html');
  assert.match(html, /id="scriptfree-games-catalog"/);
  assert.match(html, /id="games" hidden/);
  for (const dependencies of [{}, {AtlasCore: {}}, {AtlasGames: {}}]) {
    const f = fixture(dependencies);
    await f.run();
    assert.equal(f.classes.has('atlas-games-reader-started'), false);
  }
});
test('Games announces actual pending work and labels a failed dictionary honestly', async () => {
  let fail;
  const f = fixture({AtlasCore: {}, AtlasGames: {}, ATLAS_READY: new Promise((_, reject) => { fail = reject; })});
  const done = f.run();
  assert.ok(f.classes.has('atlas-games-reader-started'));
  fail(new Error('interrupted'));
  await done;
  assert.equal(f.nodes.get('catalog-date').textContent, 'Dictionary unavailable');
  assert.match(f.nodes.get('load-status').textContent, /interrupted.*No partial deck is shown/);
  assert.equal(f.nodes.get('load-status').child.textContent, 'Retry');
});
