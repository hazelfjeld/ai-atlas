const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const loader = fs.readFileSync(path.join(root, 'catalog-loader.js'), 'utf8');
async function load(transform = (p, b) => b) {
  const window = {};
  const context = {window, crypto: webcrypto, TextDecoder, AbortSignal, URL, console, setTimeout,
    fetch: async p => {
      const bytes = transform(p, fs.readFileSync(path.join(root, p)));
      return {ok: true, arrayBuffer: async () => Uint8Array.from(bytes).buffer};
    }};
  vm.runInNewContext(loader, context);
  return {promise: window.ATLAS_READY, window};
}
const published = JSON.parse(fs.readFileSync(path.join(root, 'publication.json'), 'utf8'));
test('the real manifest loads all original records and every tracked addition', async () => {
  const {promise} = await load();
  const d = await promise;
  assert.equal(d.terms.length, published.published_counts.terms); assert.equal(d.technologies.length, published.published_counts.technologies); assert.ok(d.technologies.some(r=>r.id==='TECH-0303'));
  for(const [kind,prefix] of [['terms','MLD'],['technologies','TECH']]) {
    const ids=new Set(d[kind].map(r=>r.id));
    for(let n=1;n<=published.prepared_counts[kind];n++) assert.ok(ids.has(`${prefix}-${String(n).padStart(4,'0')}`));
    for(const r of published.catalog_additions[kind]||[]) assert.ok(ids.has(r.id));
  }
  assert.equal(d.papers.length, 30); assert.equal(d.alerts.length, 10); assert.equal(d.playbooks.length, 20);
  assert.equal(d.sources.length, 19); assert.equal(d.meta.automatic_refresh_active, false);
});
test('a damaged chunk rejects the whole edition before exposing data', async () => {
  const {promise, window} = await load((p, b) => p === 'data/terms-01.json' ? Buffer.from(b.toString().replace('A/B test', 'X/B test')) : b);
  await assert.rejects(promise, /Integrity mismatch/); assert.equal(window.OBSERVATORY_DATA, undefined);
});
test('a truncated transfer rejects the whole edition', async () => {
  const {promise, window} = await load((p, b) => p === 'data/technologies-01.json' ? b.subarray(0, b.length - 1) : b);
  await assert.rejects(promise, /Integrity mismatch/); assert.equal(window.OBSERVATORY_DATA, undefined);
});
test('incorrect published counts cannot masquerade as a complete import', async () => {
  const {promise} = await load((p, b) => {
    if (p !== 'publication.json') return b;
    const m = JSON.parse(b); m.published_counts.terms++; return Buffer.from(JSON.stringify(m));
  });
  await assert.rejects(promise, /Wrong terms total/);
});
test('a transient fetch failure is retried without publishing a partial catalog', async () => {
  let failed = false;
  const {promise} = await load((p, b) => {
    if (p === 'data/terms-01.json' && !failed) { failed = true; throw new TypeError('Failed to fetch'); }
    return b;
  });
  assert.equal((await promise).terms.length, published.published_counts.terms);
  assert.equal(failed, true);
});
test('a stalled term shard does not block other catalog families or exceed four fetches', async () => {
  let releaseStall;
  const stalled = new Promise(resolve => { releaseStall = resolve; });
  let startedTechnology = false, active = 0, peak = 0;
  const window = {};
  const context = {window, crypto: webcrypto, TextDecoder, AbortSignal, URL, console, setTimeout,
    fetch: async p => {
      active++; peak = Math.max(peak, active);
      try {
        if (p === 'data/terms-01.json') await stalled;
        if (p === 'data/technologies-01.json') startedTechnology = true;
        const bytes = fs.readFileSync(path.join(root, p));
        return {ok: true, arrayBuffer: async () => Uint8Array.from(bytes).buffer};
      } finally { active--; }
    }};
  vm.runInNewContext(loader, context);
  // The first term file remains pending. Technology must nevertheless start;
  // this failed under the old sequential kind-by-kind loader.
  await new Promise(resolve => setTimeout(resolve, 200));
  const beganWhileBlocked = startedTechnology;
  releaseStall();
  const data = await window.ATLAS_READY;
  assert.equal(beganWhileBlocked, true, 'a slow concept shard must not starve technology requests');
  assert.ok(peak <= 4, 'global request concurrency must stay bounded at four');
  assert.equal(data.terms.length, published.published_counts.terms);
  assert.equal(data.technologies.length, published.published_counts.technologies);
});

test('all browser-generated term URLs exactly match generated static pages', () => {
  const C = require('../core.js');
  const pages = JSON.parse(fs.readFileSync(path.join(root, 'terms/manifest.json')));
  for (const name of fs.readdirSync(path.join(root, 'data')).filter(p => /^terms-(?:[0-9]{2}|[1-9][0-9]{2,})\.json$/.test(p))) {
    for (const r of JSON.parse(fs.readFileSync(path.join(root, 'data', name)))) assert.equal(C.termPath(r), pages[r.id].path);
  }
});
test('offline fallback embeds all records and valid JavaScript without external runtime assets', () => {
  const html = fs.readFileSync(path.join(root, 'downloads/Atlas_Demo_Offline.html'), 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src=/i);
  assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"/i);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
  assert.ok(scripts.length >= 2, 'Offline archive inlines both shared navigation and workspace runtime');
  for (const source of scripts) new vm.Script(source);
  const script = scripts.find(source => source.includes('window.ATLAS_READY=Promise.resolve('));
  assert.ok(script, 'Offline workspace must preserve the complete verified dataset');
  const value = script.split('window.ATLAS_READY=Promise.resolve(')[1].split(');\n')[0];
  const d = JSON.parse(value);
  assert.equal(['papers','alerts','playbooks','terms','technologies'].reduce((n,k) => n+d[k].length, 0), Object.values(published.published_counts).reduce((a,b)=>a+b,0));
  for (const kind of ['papers','alerts','playbooks','terms','technologies']) {
    const m = d.publication;
    const files = kind === 'papers' || kind === 'alerts' ? m.files.filter(f => f.kind === kind) : m.extensions[kind];
    const original = files.flatMap(f => JSON.parse(fs.readFileSync(path.join(root, f.path))));
    assert.deepEqual(d[kind], original);
  }
});

test('three-digit term shards retain integrity checks and reject ambiguous leading-zero paths', async () => {
 const {promise,window}=await load((p,b)=>{
  if(p==='data/terms-100.json')return b.subarray(0,b.length-1);
  return b;
 });
 await assert.rejects(promise,/Integrity mismatch: data\/terms-100\.json/);assert.equal(window.OBSERVATORY_DATA,undefined);
 const invalid=await load((p,b)=>{if(p!=='publication.json')return b;const m=JSON.parse(b);m.extensions.terms.find(f=>f.path==='data/terms-100.json').path='data/terms-0100.json';return Buffer.from(JSON.stringify(m));});
 await assert.rejects(invalid.promise,/Invalid catalog manifest/);assert.equal(invalid.window.OBSERVATORY_DATA,undefined);
});
