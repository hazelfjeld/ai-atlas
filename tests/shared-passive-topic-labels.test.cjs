const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('Passive topics share a wrap-safe workspace style without styling filter buttons or evidence badges', () => {
  const css = read('site-chrome.css');
  const block = css.split('/* atlas-shared-passive-topic-labels:begin */')[1]
    ?.split('/* atlas-shared-passive-topic-labels:end */')[0];
  assert.ok(block, 'Missing shared passive topic labels');
  const selectors = [
    '.app-shell span.chip',
    '#record-dialog span.chip',
    '#detail .tags > span.tag',
    '.shell:has(> .site-chrome.research-site-chrome) .cards .card .tags > span.tag',
    '.tech-shell .tech-card .tags > span.tag',
    '.playbook-shell .playbook .tags > span.tag',
    '#edition-content .item > .tags:not(:first-child) > span.tag',
    '#edition-content .item > .tags:first-child > span.atlas-topic'
  ];
  const rule = block.slice(block.indexOf(selectors[0]));
  assert.deepEqual(rule.split('{')[0].split(',').map(s => s.trim()), selectors);
  for (const declaration of ['max-width:100%','min-width:0','border:1px solid var(--atlas-card-line)','border-radius:4px','padding:3px 6px','font-size:11px','line-height:1.2','white-space:normal','overflow-wrap:anywhere']) {
    assert.ok(rule.includes(declaration), declaration);
  }
  assert.ok(block.includes(':root[data-theme="dark"]'));
  assert.ok(block.includes(':root:not([data-theme="light"])'));
  assert.ok(read('app.js').includes('class="chip chip-button"'));
  const daily = read('whats-new.js');
  assert.ok(daily.includes("article.append(top,element('h3'"));
  assert.ok(daily.includes("article.append(tags)"));
  assert.ok(read('downloads/Atlas_Demo_Offline.html').includes('<style>' + css + '</style>'));
});
