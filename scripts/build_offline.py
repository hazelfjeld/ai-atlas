#!/usr/bin/env python3
"""Build a searchable single-file fallback from the same verified catalog chunks."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main():
    manifest = json.loads((ROOT / 'publication.json').read_bytes())
    data = {}
    for kind in ('papers', 'alerts', 'terms', 'technologies', 'playbooks'):
        files = [f for f in manifest['files'] if f['kind'] == kind] if kind in ('papers', 'alerts') else manifest['extensions'][kind]
        data[kind] = [r for f in files for r in json.loads((ROOT / f['path']).read_bytes())]
    for key, name in {'meta':'meta', 'sections':'sections', 'sources':'sources', 'sourceHealth':'source-health', 'reviewQueue':'review-queue', 'technologySources':'technology-sources', 'dictionarySources':'dictionary-sources'}.items():
        data[key] = json.loads((ROOT / f'data/{name}.json').read_bytes())
    data['publication'] = manifest
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<link rel="stylesheet" href="app.css">', '<style>' + (ROOT / 'app.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="games-tab.css">', '<style>' + (ROOT / 'games-tab.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="brand.css">', '<style>' + (ROOT / 'brand.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<link rel="stylesheet" href="site-chrome.css">', '<style>' + (ROOT / 'site-chrome.css').read_text(encoding='utf-8') + '</style>')
    html = html.replace('<script src="site-theme.js"></script>', '<script>' + (ROOT / 'site-theme.js').read_text(encoding='utf-8').replace('</script', '<\\/script') + '</script>')
    for name in ('catalog-loader.js', 'core.js', 'games-core.js', 'games-tab.js', 'discovery.js', 'app.js'):
        html = html.replace(f'<script defer src="{name}"></script>', '')
    script = 'window.ATLAS_OFFLINE=true;window.ATLAS_READY=Promise.resolve(' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ');\n'
    for filename in ('core.js', 'games-core.js', 'games-tab.js', 'discovery.js', 'app.js'):
        script += (ROOT / filename).read_text(encoding='utf-8') + '\n'
    script = script.replace('</script', '<\\/script').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    html = html.replace('</body>', '<script>' + script + '</script></body>')
    count = sum(len(data[k]) for k in ('papers','alerts','terms','technologies','playbooks'))
    html = html.replace('<main id="main" tabindex="-1">', f'<main id="main" tabindex="-1"><p class="notice">Offline demonstration fallback: all {count:,} catalog records (1,705 preserved originals), search, comparisons, Games and JSON exports work without internet. Term explanations open as record dialogs here. Expanded web pages, original downloads and external citations require the served edition.</p>')
    html = html.replace('href="calculators.html"', 'href="https://aiupdates.app/calculators.html" title="Online calculators; internet required"')
    html = html.replace('href="playbooks.html"', 'href="#/playbooks"').replace('href="about.html"', 'href="#/sources"').replace('href="technology/index.html"', 'href="#/technologies"')
    html = html.replace('href="demo.html"', 'href="#/overview"').replace('href="terms/index.html"', 'href="#/dictionary"')
    # All live Discover Research entries (desktop rail, mobile drawer and
    # reading desk) lead to the native page. The single-file demo must retain
    # the bundled hash workspace for all three rather than a missing HTML file.
    html = html.replace('href="research.html"', 'href="#/papers"')
    # Unlike self-contained workspace routes, daily editions are not bundled.
    # Resolve the shared nav to the real archive, not a nonexistent sibling of
    # the downloaded single-file HTML (which otherwise produces a file:// 404).
    html = html.replace('href="whats-new.html"',
                        'href="https://aiupdates.app/whats-new.html" title="Online daily archive; internet required"')
    # Keep the downloaded file recognizably Atlas even when it sits outside the
    # site tree. A relative favicon otherwise resolves beside the file and fails.
    import base64
    favicon = base64.b64encode((ROOT / 'favicon.svg').read_bytes()).decode('ascii')
    html = html.replace('href="favicon.svg" type="image/svg+xml"',
                        f'href="data:image/svg+xml;base64,{favicon}" type="image/svg+xml"')
    # This file is already the offline demo. A fresh copy can be downloaded
    # from the real hosted address; never link to a nonexistent local downloads/
    # directory beside the single HTML file.
    html = html.replace('href="downloads/Atlas_Demo_Offline.html" download',
                        'href="https://aiupdates.app/downloads/Atlas_Demo_Offline.html" download title="Online re-download; internet required"')
    # Live no-JavaScript hash destinations jump to actual static catalog links.
    # The downloaded demo must not point them at non-existent local files or
    # loop into its JavaScript-only bundled hash workspace.
    for original, replacement, expected in (
        ('href="#/dictionary" data-nojs-static="concepts"',
         'href="https://aiupdates.app/terms/index.html" title="Online static catalog; internet required" data-nojs-static="concepts"', 4),
        ('href="terms/index.html#recent-concepts" data-nojs-static="monthly-concepts"',
         'href="https://aiupdates.app/terms/index.html#recent-concepts" title="Online static catalog; internet required" data-nojs-static="monthly-concepts"', 1),
        ('href="#/technologies" data-nojs-static="technologies"',
         'href="https://aiupdates.app/technology/index.html" title="Online static catalog; internet required" data-nojs-static="technologies"', 2),
        ('href="games.html" data-nojs-static="games"',
         'href="https://aiupdates.app/games.html" title="Online Games; JavaScript required" data-nojs-static="games"', 1),
        ('href="#/papers" data-nojs-static="research"',
         'href="https://aiupdates.app/research.html" title="Online research library; internet required" data-nojs-static="research"', 3),
        ('href="#/sources" data-nojs-static="policy"',
         'href="https://aiupdates.app/about.html" title="Online editorial policy; internet required" data-nojs-static="policy"', 2),
        ('href="#/sources" data-nojs-static="queue-policy"',
         'href="https://aiupdates.app/about.html" title="Online editorial policy; internet required" data-nojs-static="queue-policy"', 1),
    ):
        assert html.count(original) == expected, 'Missing script-free route handoff: ' + original
        html = html.replace(original, replacement)
    # Discover's featured story and reference cards use hosted detail URLs.
    # Inside a single downloaded HTML file, these resolve beneath downloads/
    # and fail offline. Reuse the already bundled catalog record-dialog routes
    # instead of making an internet request or creating another detail page.
    import re
    offline_records = {
        'terms': {record['id'] for record in data['terms']},
        'technology': {record['id'] for record in data['technologies']},
    }

    def local_record_link(match):
        kind, record_id = match.groups()
        if record_id not in offline_records[kind]:
            raise ValueError(f'Unbundled Discover record link: {kind}/{record_id}')
        section = 'dictionary' if kind == 'terms' else 'technologies'
        return f'href="#/{section}?record={record_id}"'

    html = re.sub(
        r'href="(terms|technology)/((?:MLD|TECH)-[0-9]{4})-[^"]+\.html"',
        local_record_link, html,
    )
    html = html.replace('<meta name="robots" content="index,follow,max-image-preview:large">', '<meta name="robots" content="noindex,follow">')
    (ROOT / 'downloads/Atlas_Demo_Offline.html').write_bytes(html.encode('utf-8'))
    print('Built downloads/Atlas_Demo_Offline.html from the complete catalog.')


if __name__ == '__main__':
    main()
