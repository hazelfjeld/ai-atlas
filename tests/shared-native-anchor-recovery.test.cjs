'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Exercise the actual standalone route handlers, including their script-free
// shared-core failure mode. A malformed URL is not a catalog integrity error.
for (const [file, name, boundary, id, encoded] of [
  ['technologies.js', 'anchor', '\nfunction draw()', 'TECH-0001', '%54ECH-0001'],
  ['playbooks.js', 'restoreAnchor', '\n// Canonical IDs', 'PB-01', '%50B-01'],
]) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const start = source.indexOf('function ' + name + '()');
  const end = source.indexOf(boundary, start);
  assert.ok(start >= 0 && end > start, 'Read the actual native route handler');
  function fixture(hash) {
    const location = {hash};
    const details = {open: false};
    let scrolls = 0, redraws = 0;
    const record = {
      querySelector: selector => selector === 'details' ? details : null,
      scrollIntoView: options => { assert.equal(options.block, 'start'); scrolls++; }
    };
    const document = {getElementById: key => key === id ? record : null};
    const navigate = Function('location', 'document', 'matches', 'visible', 'draw',
      source.slice(start, end) + '\nreturn ' + name + ';')(
        location, document, [{id}], 40, () => { redraws++; });
    return {location, navigate, details, counts: () => [scrolls, redraws]};
  }
  test(file + ' ignores malformed fragments without turning a verified catalog into an error', () => {
    for (const hash of ['#%', '#%GG', '#%E0%A4%A', '#%FF', '#unrelated', '']) {
      const page = fixture(hash);
      assert.doesNotThrow(page.navigate, hash);
      assert.deepEqual(page.counts(), [0, 0]);
      assert.equal(page.details.open, false);
      // A valid subsequent hash must still open the existing mounted record.
      page.location.hash = '#' + id;
      page.navigate();
      assert.deepEqual(page.counts(), [1, 0]);
      assert.equal(page.details.open, true);
    }
  });
  test(file + ' preserves plain and percent-encoded canonical deep links', () => {
    for (const hash of ['#' + id, '#' + encoded]) {
      const page = fixture(hash);
      page.navigate();
      assert.deepEqual(page.counts(), [1, 0]);
      assert.equal(page.details.open, true);
    }
  });
}
