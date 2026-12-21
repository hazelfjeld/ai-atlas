'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const css = read('site-chrome.css');

test('narrative reference and evidence prose shares a bounded reading measure and list gutter', () => {
  const block = css.split('/* atlas-shared-reading-prose:begin */')[1]?.split('/* atlas-shared-reading-prose:end */')[0];
  assert.ok(block);
  assert.match(block, /--atlas-reading-size:15px;--atlas-reading-leading:1\.75;--atlas-reading-measure:70ch;--atlas-reading-gap:12px/);
  for (const selector of ['.term-shell > .profile-section', '.term-shell > .detail-block', '.review-shell > section', '.shell:has(> .site-chrome.nav) > main > section']) {
    assert.ok(block.includes(selector), selector);
  }
  assert.match(block, /> :is\(p,ul,ol\):not\(\[class\]\)\{\s*box-sizing:border-box;\s*max-width:var\(--atlas-reading-measure\);\s*font-size:var\(--atlas-reading-size\);\s*line-height:var\(--atlas-reading-leading\);/);
  assert.match(block, /> :is\(ul,ol\):not\(\[class\]\)\{\s*padding-inline-start:1\.4em;/);
  assert.match(block, /> :is\(ul,ol\):not\(\[class\]\) > li\{\s*font-size:inherit;\s*line-height:inherit;/);
  assert.doesNotMatch(block, /list-style\s*:|display\s*:\s*none|!important/);
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes(css));
});

test('real native article templates retain prose, native list markers and source links', () => {
  for (const [file, heading] of [
    ['about.html', 'Sources first. Claims in context.'],
    ['terms/MLD-0724-memory-bandwidth.html', 'Prerequisites'],
    ['technology/TECH-0303-tohoku-aisin-16-nm-stt-mram-edge-ai-soc.html', 'Connected concepts'],
    ['hardware-review.html', 'Limits that change the conclusion'],
    ['catalog-review.html', 'What publication still requires'],
  ]) {
    const html = read(file);
    assert.ok(html.includes(heading), file);
    assert.match(html, /<link rel="stylesheet" href="(?:\.\.\/)?site-chrome\.css">/);
    assert.match(html, /<p>[^<]/);
  }
  const evidence = read('hardware-review.html');
  assert.match(evidence, /<ul>\s*<li>/);
  assert.match(evidence, /<ol>\s*<li>/);
  assert.match(evidence, /<a href="https:\/\//);
});

test('daily summary and guided route introductions use the same narrative component, not card or metadata styles', () => {
  const block = css.split('/* atlas-shared-reading-prose:begin */')[1].split('/* atlas-shared-reading-prose:end */')[0];
  for (const selector of ['#edition-summary > #summary-content > p:not([class])', 'body:has(> .site-chrome.demo-site-chrome) > main > .quick-intro > p:not([class])']) {
    assert.ok(block.includes(selector + ','), selector);
    assert.ok(block.includes(selector + ':last-child,'), selector);
  }
  assert.match(read('whats-new.html'), /id="edition-summary"[^>]*>.*id="summary-content"/);
  assert.ok(read('whats-new.js').includes("$('summary-content').replaceChildren(...edition.tldr.map(s=>element('p',s)))"));
  assert.equal((read('demo.html').match(/class="quick-intro"/g) || []).length, 2);
});

test('shared narrative and primary summaries use the Discover reading font while the guided tour retains its presentation reading size',()=>{
  const summary=css.split('/* atlas-shared-primary-card-summary:begin */')[1].split('/* atlas-shared-primary-card-summary:end */')[0];
  const prose=css.split('/* atlas-shared-reading-prose:begin */')[1].split('/* atlas-shared-reading-prose:end */')[0];
  assert.match(summary,/--atlas-reading-sans:Inter,ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif/);
  assert.match(summary,/font-family:var\(--atlas-reading-sans\)/);
  assert.match(prose,/font-family:var\(--atlas-reading-sans\)/);
  assert.match(read('demo.html'),/article\.story-body>p,article\.story-body>h3\+p\{color:var\(--muted\);font-size:16px;line-height:1\.65;margin:12px 0;font-family:var\(--atlas-reading-sans,system-ui,sans-serif\)\}/);
  assert.doesNotMatch(read('demo.html'),/article\.story-body>p:not\(h3\+p\)/);
});
