'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');
const invite = 'https://discord.gg/mvRJjgdM4R';
const occurrences = (text, needle) => text.split(needle).length - 1;

test('Discord invitation is a discoverable, descriptive link in existing site content', () => {
  const home = read('index.html'), about = read('about.html'), readme = read('README.md');
  assert.equal(occurrences(home, invite), 1, 'Discover first paint must contain exactly one invite');
  assert.equal(occurrences(about, invite), 1, 'About must contain exactly one invite');
  assert.equal(occurrences(readme, invite), 1, 'GitHub README must expose the invite');
  assert.match(home, /<aside class="discover-community" id="community" aria-label="AI Updates Discord community">/);
  assert.match(home, /<strong>Interested in AI research\?<\/strong>/);
  assert.match(home, /<a href="https:\/\/discord\.gg\/mvRJjgdM4R" rel="noopener noreferrer">Apply for research opportunities/);
  assert.ok(home.indexOf('id="community"') > home.indexOf('<h1>Discover</h1>'));
  assert.ok(home.indexOf('id="community"') < home.indexOf('<nav class="discovery-topics"'));
  assert.doesNotMatch(home, /<section class="rail-section" id="community"/);
  assert.match(home, /Visit our Discord to ask about opportunities and how to apply\./);
  assert.match(about, /Join the AI Updates Discord discussion/);
});

test('Community invitation remains available in the dynamic and offline Discover views', () => {
  const script = read('discovery.js'), offline = read('downloads/Atlas_Demo_Offline.html');
  assert.equal(occurrences(script, invite), 1, 'Only one source invitation in the Discover renderer');
  assert.match(script, /Apply for research opportunities/);
  assert.match(offline, /Apply for research opportunities/);
  assert.equal(occurrences(offline, invite), 2,
    'The offline file includes the pre-rendered HTML and the embedded Discover renderer');
  assert.equal(occurrences(offline, 'class="discover-community" id="community"'), 2);
  assert.match(offline, /<meta name="robots" content="noindex,follow">/);
  const shared = read('site-chrome.css');
  const calloutFocus = shared.match(/:is\([^)]*\.app-shell \.discover-community[^)]*\) a:focus-visible\s*\{([^}]+)\}/);
  assert.ok(calloutFocus, 'Community participates in the shared callout focus selector');
  assert.match(calloutFocus[1], /outline:3px solid/);
  assert.match(calloutFocus[1], /outline-offset:3px/);
  assert.ok(offline.includes(calloutFocus[0]), 'Offline must retain the exact shared focus rule');
});
