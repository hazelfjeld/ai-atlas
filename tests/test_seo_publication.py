"""SEO and source preservation at the actual generated-publication boundary."""
from html import escape
from html.parser import HTMLParser
import json
from pathlib import Path
import struct
import sys
import unittest
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from site_seo import ORIGIN, absolute, technology_path
from build_term_pages import rows, term_path
from site_chrome import DESTINATIONS, render_discover_primary, normalize_discover_sidebar, render_calculator_entry


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.canonicals, self.descriptions, self.schemas, self.titles = [], [], [], []
        self.links, self.headings = [], []
        self.capture = None
        self.value = ''
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link' and a.get('rel') == 'canonical': self.canonicals.append(a['href'])
        if tag == 'meta' and a.get('name') == 'description': self.descriptions.append(a['content'])
        if tag == 'a': self.links.append(a.get('href', ''))
        if tag in ('title','h1') or tag == 'script' and a.get('type') == 'application/ld+json':
            self.capture, self.value = tag, ''

    def handle_data(self, data):
        if self.capture: self.value += data

    def handle_endtag(self, tag):
        if tag != self.capture: return
        if tag == 'script': self.schemas.append(json.loads(self.value))
        elif tag == 'title': self.titles.append(self.value)
        elif tag == 'h1': self.headings.append(self.value)
        self.capture = None


class SEOPublication(unittest.TestCase):
    def test_research_readiness_styles_survive_metadata_regeneration(self):
        from site_seo import replace_head
        html = (ROOT / 'research.html').read_text(encoding='utf-8')
        metadata = html.split('<!-- seo:start -->\n', 1)[1].split('\n<!-- seo:end -->', 1)[0]
        self.assertIn('html:not(.atlas-research-ready):not(.atlas-research-pending-nav) .research-local-nav', html)
        self.assertEqual(replace_head(html, metadata), html)
        self.assertLess(html.index('html:not(.atlas-research-ready):not(.atlas-research-pending-nav) .research-local-nav'),
                        html.index('<!-- seo:start -->'))

    def test_scriptfree_daily_preview_generator_executes_and_is_reproducible(self):
        # Import and execute the real generator, rather than just inspecting
        # its committed HTML. Syntax errors must fail this publication test.
        from build_seo import sync_scriptfree_daily_archive
        html = (ROOT / 'whats-new.html').read_text(encoding='utf-8')
        self.assertEqual(sync_scriptfree_daily_archive(html), html)
        start = html.index('>', html.index(
            '<section class="site-static-fallback" id="scriptfree-daily-archive"')) + 1
        end = html.index('<h3 class="site-static-fallback__archive-title">', start)
        stale = html[:start] + '<p>Stale preview</p>' + html[end:]
        self.assertEqual(sync_scriptfree_daily_archive(stale), html)

    def test_scriptfree_preview_requires_reviewed_evidence_for_introduced_bills(self):
        from build_seo import scriptfree_story_reviewed
        bill = {
            'review_status': 'publisher_checked_introduced_bill_not_law',
            'source_url': 'https://www.govinfo.gov/content/pkg/BILLS-example/html/example.htm',
            'caveat': 'Introduced bill, not enacted law.',
        }
        self.assertTrue(scriptfree_story_reviewed(bill))
        self.assertTrue(scriptfree_story_reviewed({'review_status': 'publisher_reviewed_primary_source'}))
        self.assertFalse(scriptfree_story_reviewed(dict(bill, caveat='Proposed requirements')))
        self.assertFalse(scriptfree_story_reviewed(dict(bill, source_url='https://example.com/bill')))
        self.assertFalse(scriptfree_story_reviewed(dict(bill, review_status='publisher_checked_unresolved')))
        self.assertFalse(scriptfree_story_reviewed(dict(bill, review_status='pending')))

    def test_primary_source_checked_preview_requires_a_certified_receipt_id(self):
        from build_seo import scriptfree_story_reviewed
        story = {'id': 'checked-story', 'review_status': 'primary_source_checked'}
        self.assertFalse(scriptfree_story_reviewed(story))
        self.assertFalse(scriptfree_story_reviewed(story, {'other-story'}))
        self.assertTrue(scriptfree_story_reviewed(story, {'checked-story'}))
        self.assertFalse(scriptfree_story_reviewed(dict(story, review_status='pending'), {'checked-story'}))

    def test_community_discussion_invite_is_crawlable_and_generator_owned(self):
        invite = 'https://discord.gg/mvRJjgdM4R'
        html = (ROOT/'about.html').read_text(encoding='utf-8')
        source = (ROOT/'scripts/build_seo.py').read_text(encoding='utf-8')
        readme = (ROOT/'README.md').read_text(encoding='utf-8')
        self.assertEqual(Page(html).links.count(invite), 1)
        self.assertIn('<h2>Continue the conversation.</h2>', html)
        self.assertIn('href="' + invite + '" rel="noopener noreferrer"', html)
        self.assertIn('href="' + invite + '" rel="noopener noreferrer"', source)
        self.assertIn(invite, readme)
        # Visible editorial content, not an AI-only instruction or fake search control.
        self.assertLess(html.index('Continue the conversation.'), html.index('Corrections and limitations'))

    def test_sitemap_only_lists_real_canonical_pages_with_unique_metadata(self):
        urls = [node.text for node in ET.parse(ROOT/'sitemap.xml').findall('{*}url/{*}loc')]
        self.assertEqual(len(urls), len(set(urls)))
        self.assertEqual(len(urls), len(rows('terms')) + len(rows('technologies')) + 13)
        self.assertIn(ORIGIN+'/catalog-review.html', urls)
        titles = set()
        for url in urls:
            self.assertTrue(url.startswith(ORIGIN+'/'))
            self.assertFalse(urlsplit(url).fragment or urlsplit(url).query)
            path = url.removeprefix(ORIGIN+'/') or 'index.html'
            source = (ROOT/path).read_text(encoding='utf-8')
            page = Page(source)
            self.assertEqual(page.canonicals, [url], path)
            self.assertEqual(len(page.titles), 1, path)
            self.assertIn('AI Updates', page.titles[0], path)
            self.assertNotIn(page.titles[0], titles, path)
            titles.add(page.titles[0])
            self.assertEqual(len(page.descriptions), 1, path)
            self.assertGreater(len(page.descriptions[0]), 25, path)
            self.assertEqual(len(page.headings), 1, path)
            self.assertNotIn('noindex', source.split('</head>')[0], path)
        self.assertIn('Sitemap: '+ORIGIN+'/sitemap.xml', (ROOT/'robots.txt').read_text())

    def test_technology_profiles_preserve_original_claims_caveats_and_sources(self):
        techs = rows('technologies')
        release_updates = json.loads((ROOT/'content/technology-release-updates.json').read_bytes())['updates']
        self.assertEqual(len(techs), json.loads((ROOT/'publication.json').read_bytes())['published_counts']['technologies'])
        for row in techs:
            path = technology_path(row)
            source = (ROOT/path).read_text(encoding='utf-8')
            for key in ('name','what','edge','best_for','watch_out','test_before_choice','runtime','access','evidence_status'):
                self.assertIn(escape(row[key]), source, (row['id'],key))
            self.assertIn(escape(row['source_url'],quote=True), source)
            self.assertIn('technologies?record='+row['id'], source)
            for update in release_updates.get(row['id'], []):
                self.assertIn('Reviewed release update', source, row['id'])
                for key in ('version', 'summary', 'compatibility', 'status_note', 'caveat', 'published_at', 'reviewed_on'):
                    self.assertIn(escape(update[key]), source, (row['id'], key))
                self.assertIn('href="'+escape(update['source_url'], quote=True)+'"', source, row['id'])

    def test_reviewed_release_overlay_is_pinned_to_primary_evidence_and_existing_ids(self):
        import hashlib
        from urllib.parse import urlsplit
        blob = (ROOT / 'content/technology-release-updates.json').read_bytes()
        self.assertEqual(len(blob), 13339)
        self.assertEqual(hashlib.sha256(blob).hexdigest(), '891947f359d0d9100b06718cfeb77ea058efcaf9082090bc3ba7d20d653e71d1')
        overlay = json.loads(blob)
        self.assertEqual(overlay['schema'], 1)
        original = {r['id'] for r in rows('technologies')}
        self.assertEqual(set(overlay['updates']), {'TECH-0288', 'TECH-0006', 'TECH-0148', 'TECH-0145'})
        self.assertLessEqual(set(overlay['updates']), original)
        for updates in overlay['updates'].values():
            versions = [u['version'] for u in updates]
            self.assertEqual(len(versions), len(set(versions)))
            for u in updates:
                source = urlsplit(u['source_url'])
                self.assertEqual(source.scheme, 'https')
                self.assertFalse(source.username or source.password)
                self.assertIn('release', u['evidence_level'].lower())
                self.assertIn('not reproduced', u['review_status'].replace('_', ' ').lower())

    def test_every_term_has_matching_semantic_definition_and_actual_reference(self):
        for row in rows('terms'):
            path = term_path(row)
            page = Page((ROOT/path).read_text(encoding='utf-8'))
            term = page.schemas[0][0]
            self.assertEqual(term['@type'], 'DefinedTerm')
            self.assertEqual(term['name'], row['term'])
            self.assertEqual(term['description'], row['definition'])
            self.assertEqual(term['url'], absolute(path))
            self.assertEqual(term['termCode'], row['id'])
            self.assertIn(row['reference_url'], page.links)

    def test_discover_primary_nav_is_generated_from_the_shared_canonical_routes(self):
        source = (ROOT / 'index.html').read_text(encoding='utf-8')
        pub = json.loads((ROOT / 'publication.json').read_text(encoding='utf-8'))['published_counts']
        begin = '<div id="navigation">'
        primary = source.split(begin, 1)[1].split('<details class="nav-more"', 1)[0]
        self.assertEqual(len(DESTINATIONS), 7)
        self.assertEqual(primary, '<div class="site-chrome__links">' +
                         render_discover_primary(pub['terms'], pub['technologies']) + '</div>' + render_calculator_entry('', desktop=True))
        self.assertEqual(normalize_discover_sidebar(source, pub['terms'], pub['technologies']), source)
        self.assertIn('<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">', source)
        self.assertIn('</details></div><div class="sidebar-bottom">', source)
        self.assertNotIn('<aside class="sidebar" id="sidebar">', source)
        legacy = (source.replace('<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">', '<aside class="sidebar" id="sidebar">', 1)
                        .replace('<div id="navigation">', '<nav id="navigation" aria-label="Main navigation">', 1)
                        .replace('</details></div><div class="sidebar-bottom">', '</details></nav><div class="sidebar-bottom">', 1)
                        .replace('</nav><div class="workspace">', '</aside><div class="workspace">', 1))
        self.assertEqual(normalize_discover_sidebar(legacy, pub['terms'], pub['technologies']), source)
        # Editing a stale first-paint label or URL must not create a second source
        # of truth: rebuilding restores the generated canonical destinations.
        drifted = source.replace('>What’s New Today</span>', '>Different news</span>', 1)
        drifted = drifted.replace('href="whats-new.html"', 'href="incorrect.html"', 1)
        self.assertNotEqual(drifted, source)
        self.assertEqual(normalize_discover_sidebar(drifted, pub['terms'], pub['technologies']), source)
        self.assertIn('<details class="nav-more" id="additional-navigation">', source)

    def test_primary_renderer_preserves_native_and_discover_variants(self):
        from html import escape
        from site_chrome import render_primary_links

        for prefix in ("", "../"):
            for selected in [None] + [label for _, label in DESTINATIONS]:
                for current_kind in ("page", "location"):
                    with self.subTest(prefix=prefix, selected=selected, current=current_kind):
                        expected = "".join(
                            '<a href="' + prefix + route + '"' +
                            (' aria-current="' + current_kind + '"' if label == selected else '') +
                            '>' + escape(label) + '</a>'
                            for route, label in DESTINATIONS
                        )
                        self.assertEqual(render_primary_links(prefix, selected, current_kind), expected)

        for terms, technologies in [(0, 0), (999, 1000), (100000, 42)]:
            with self.subTest(terms=terms, technologies=technologies):
                links = render_primary_links("", None, discover_counts=(terms, technologies))
                self.assertEqual(links, render_discover_primary(terms, technologies))
                self.assertEqual(links.count('<a '), 7)
                self.assertEqual(links.count('class="nav-count"'), 2)
                self.assertIn('<span class="nav-count">' + format(terms, ",") + '</span>', links)
                self.assertIn('<span class="nav-count">' + format(technologies, ",") + '</span>', links)
                self.assertIn('data-view="dictionary" href="#/dictionary" data-view-aliases="terms"', links)
                self.assertIn('data-view="overview" href="#/overview"', links)
                self.assertIn('data-static="daily" href="whats-new.html"', links)
                self.assertNotIn('aria-current=', links)

    def test_desktop_rail_assembly_preserves_both_navigation_variants(self):
        from site_chrome import render_desktop_rail, render_primary_links
        for prefix in ("", "../"):
            links = render_primary_links(prefix, None)
            rail = render_desktop_rail(prefix, links, "")
            self.assertEqual(rail.count('aria-label="AI Updates primary navigation"'), 1)
            self.assertIn('<div class="site-chrome__links">' + links + '</div>', rail)
            self.assertIn('href="' + prefix + 'index.html#/overview"', rail)
            self.assertNotIn('id="navigation"', rail)
        rail = render_desktop_rail("", render_discover_primary(1363, 305), "", discover=True)
        self.assertIn('id="sidebar"', rail)
        self.assertIn('id="navigation"', rail)
        self.assertIn('id="theme-toggle"', rail)
        self.assertEqual(rail.count('aria-label="AI Updates primary navigation"'), 1)
        self.assertIn('href="#/overview"', rail)

    def test_rail_bottom_is_one_generated_component_with_preserved_route_hooks(self):
        import re
        from site_chrome import render_rail_bottom, render_static_rail_bottom

        pattern = re.compile(r'<div class="sidebar-bottom(?: site-chrome__bottom)?">.*?</div></div>', re.S)
        source = (ROOT / 'index.html').read_text(encoding='utf-8')
        discover = render_rail_bottom(discover=True)
        self.assertEqual(pattern.findall(source), [discover])
        self.assertIn('id="snapshot-date"', discover)
        self.assertIn('id="theme-toggle"', discover)
        self.assertIn('href="#/sources"', discover)
        for prefix in ("", "../"):
            native = render_rail_bottom(prefix)
            self.assertEqual(native, render_static_rail_bottom(prefix))
            self.assertIn('href="' + prefix + 'index.html#/sources"', native)
            self.assertNotIn('id="theme-toggle"', native)
            self.assertNotIn('id="snapshot-date"', native)
        pages = [ROOT / name for name in (
            'whats-new.html', 'research.html', 'about.html', 'games.html',
            'technologies.html', 'playbooks.html', 'demo.html', 'hardware-review.html',
            'catalog-review.html',
        )] + list((ROOT / 'terms').glob('*.html')) + list((ROOT / 'technology').glob('*.html'))
        for page in pages:
            with self.subTest(page=page.relative_to(ROOT)):
                prefix = "" if page.parent == ROOT else "../"
                self.assertEqual(pattern.findall(page.read_text(encoding='utf-8')), [render_rail_bottom(prefix)])
        offline = (ROOT / 'downloads' / 'Atlas_Demo_Offline.html').read_text(encoding='utf-8')
        self.assertEqual(pattern.findall(offline), [discover.replace('href="calculators.html"', 'href="https://aiupdates.app/calculators.html" title="Online calculators; internet required"')])
        pub = json.loads((ROOT / 'publication.json').read_text(encoding='utf-8'))['published_counts']
        drifted = source.replace('Coverage & collection status ↗', 'Stale rail label', 1)
        self.assertNotEqual(drifted, source)
        self.assertEqual(normalize_discover_sidebar(drifted, pub['terms'], pub['technologies']), source)

    def test_discovery_is_in_the_initial_html_and_has_crawlable_content_links(self):
        source = (ROOT/'index.html').read_text(encoding='utf-8')
        page = Page(source)
        self.assertEqual(page.headings, ['Discover'])
        self.assertIn('Why AI can get the reward', source)
        self.assertIn('terms/MLD-1039-reward-hacking.html', page.links)
        self.assertIn('technology/TECH-0216-pytorch.html', page.links)
        self.assertIn('about.html', page.links)
        self.assertIn('curated learning and research collection', source)
        self.assertIn('noindex,follow', (ROOT/'downloads/Atlas_Demo_Offline.html').read_text(encoding='utf-8'))
        png = (ROOT/'social-card.png').read_bytes()
        self.assertEqual(png[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack('>II',png[16:24]), (1200,630))


if __name__ == '__main__': unittest.main()
