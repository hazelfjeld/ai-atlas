'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'checkpoint.js'), 'utf8');
const start = source.indexOf('async function request(path) {');
const end = source.indexOf('async function start() {', start);
assert.ok(start >= 0 && end > start);
function reader(fetch) {
  const context = {fetch, AbortController, setTimeout, clearTimeout};
  vm.runInNewContext(source.slice(start, end), context);
  return context.request;
}
const bytes = new Uint8Array([1, 2, 3]).buffer;
for (const phase of ['fetch', 'body']) {
  test('Research retries one transient ' + phase + ' failure', async () => {
    let attempts = 0;
    const request = reader(async () => {
      attempts++;
      if (phase === 'fetch' && attempts === 1) throw new TypeError('Failed to fetch');
      return {ok: true, arrayBuffer: async () => {
        if (phase === 'body' && attempts === 1) throw new TypeError('Connection lost');
        return bytes;
      }};
    });
    assert.equal(await request('data/papers-01.json'), bytes);
    assert.equal(attempts, 2);
  });
}
test('Research exposes persistent transport failure after two attempts', async () => {
  let attempts = 0;
  const request = reader(async () => { attempts++; throw new TypeError('Failed to fetch'); });
  await assert.rejects(request('publication.json'), /Failed to fetch/);
  assert.equal(attempts, 2);
});
test('Research does not retry explicit HTTP errors', async () => {
  let attempts = 0;
  const request = reader(async () => { attempts++; return {ok: false, status: 503}; });
  await assert.rejects(request('publication.json'), /HTTP 503/);
  assert.equal(attempts, 1);
});
