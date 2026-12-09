'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('Research and Sources distinguish original snapshot telemetry from reviewed daily editions', () => {
  const workspace = read('app.js');
  const research = read('research.html');
  const about = read('about.html');
  for (const content of [workspace, research, about]) {
    assert.doesNotMatch(content, /Automatic refresh is not active\.|No automatic refresh,/);
    assert.match(content, /continuous(?:ly live news feed| crawler)/i);
  }
  assert.ok(workspace.includes('Original snapshot collector attempt: ${health.last_collection_run?E(health.last_collection_run):\'never\'}'));
  assert.ok(workspace.includes('Configuration and health labels below describe the prepared snapshot, not the daily editorial collector.'));
  assert.ok(workspace.includes('data-action="export-health">Export snapshot source health</button>'));
  assert.ok(workspace.includes('href="whats-new.html">Dated What’s New archive</a>'));
  const offline = read('downloads/Atlas_Demo_Offline.html');
  assert.ok(offline.includes('Original snapshot collector attempt:'));
  assert.ok(offline.includes('href="https://aiupdates.app/whats-new.html" title="Online daily archive; internet required">Dated What’s New archive</a>'));
  assert.doesNotMatch(offline, /Automatic refresh is not active\./);
});
