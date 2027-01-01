"""Shared secondary navigation must remain idempotent and fail on drift."""
import sys
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from site_chrome import SECONDARY_DESTINATIONS, sync_secondary_navigation_script, sync_discover_secondary, render_mobile_secondary_nav

class SecondaryNavigationTests(unittest.TestCase):
    def test_native_generator_and_offline_source(self):
        script = (ROOT / "site-theme.js").read_text(encoding="utf-8")
        self.assertEqual(sync_secondary_navigation_script(script), script)
        self.assertEqual(len(SECONDARY_DESTINATIONS), 8)

    def test_discover_is_canonical_without_dropping_icons_or_downloads(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        start = html.index('<details class="nav-more"')
        end = html.index("</details>", start)
        nav = html[start:end]
        self.assertEqual(sync_discover_secondary(nav), nav)
        self.assertIn('href="downloads/Atlas_Demo_Offline.html" download', nav)
        changed = nav.replace(">Research library</span>", ">Outdated label</span>", 1)
        self.assertEqual(sync_discover_secondary(changed), nav)

    def test_discover_uses_the_same_complete_disclosure_renderer(self):
        import re
        from html.parser import HTMLParser
        from site_chrome import render_secondary_disclosure, render_secondary_nav
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        start = html.index('<details class="nav-more"')
        end = html.index("</details>", start) + len("</details>")
        nav = html[start:end]
        counts = dict(zip(("safety", "papers", "saved"),
                          re.findall(r'<span class="nav-count">([0-9,]+)</span>', nav),
                          strict=True))
        self.assertEqual(render_secondary_disclosure("", canonical_research=True, discover_counts=counts), nav)
        counts["saved"] = "1,234"
        self.assertEqual(sync_discover_secondary(render_secondary_disclosure(
            "", canonical_research=True, discover_counts=counts)),
            render_secondary_disclosure("", canonical_research=True, discover_counts=counts))
        self.assertIn('<span class="nav-count">1,234</span>', render_secondary_disclosure(
            "", canonical_research=True, discover_counts=counts))

        class Links(HTMLParser):
            def __init__(self):
                super().__init__()
                self.links = []

            def handle_starttag(self, tag, attrs):
                if tag == "a":
                    self.links.append(dict(attrs))

        desktop, discover = Links(), Links()
        desktop.feed(render_secondary_nav("", canonical_research=True))
        discover.feed(nav)
        self.assertEqual(len(discover.links), 8)
        for native, spa, (key, kind, _, _) in zip(desktop.links, discover.links,
                                                  SECONDARY_DESTINATIONS, strict=True):
            self.assertEqual(native["href"], "index.html" + spa["href"]
                             if spa["href"].startswith("#") else spa["href"])
            self.assertEqual(spa["data-" + kind], key)
            self.assertEqual("download" in native, "download" in spa)
        for drifted in (
            nav.replace(' download', ' target="_blank"', 1),
            nav.replace('role="separator"', 'role="presentation"', 1),
            nav.replace('<span class="nav-count">' + counts["safety"] + '</span>', '', 1),
        ):
            with self.assertRaises(AssertionError):
                sync_discover_secondary(drifted)

    def test_every_technology_profile_has_native_secondary_navigation(self):
        """All published technology detail links work even with JavaScript off."""
        from site_chrome import render_secondary_nav
        expected = render_secondary_nav("../", canonical_research=True)
        self.assertEqual(expected.count("<a "), len(SECONDARY_DESTINATIONS))
        pages = sorted((ROOT / "technology").glob("TECH-*.html"))
        self.assertEqual(len(pages), json.loads((ROOT / "publication.json").read_text())["published_counts"]["technologies"])
        for page in pages:
            source = page.read_text(encoding="utf-8")
            with self.subTest(path=page.name):
                self.assertEqual(source.count('<details class="site-chrome__more">'), 1)
                self.assertIn(expected, source)
                self.assertEqual(source.count('<details class="site-mobile-chrome__more">'), 1)
                self.assertIn(render_mobile_secondary_nav("../", canonical_research=True), source)
                self.assertNotIn('href="../index.html#/papers"', source)
                self.assertEqual(source.count('<div class="site-mobile-chrome__more-links">'), 1)
                self.assertEqual(source.count('aria-label="AI Updates primary navigation"'), 1)
                self.assertIn('href="../terms/index.html" data-search-route="../index.html#/search"', source)
                self.assertEqual(source.count('id="main"'), 1)

    def test_secondary_pages_expose_their_own_active_location_without_scripts(self):
        """Secondary destinations match Discover's expanded current section."""
        from site_chrome import render_secondary_nav, render_mobile_secondary_nav
        for route, prefix, key in (
            ("demo.html", "", "demo"),
        ):
            with self.subTest(route=route):
                html = (ROOT / route).read_text(encoding="utf-8")
                desktop = render_secondary_nav(prefix, key, canonical_research=True)
                mobile = render_mobile_secondary_nav(prefix, key, canonical_research=True)
                self.assertIn(desktop, html)
                self.assertIn(mobile, html)
                self.assertIn('<details class="site-chrome__more" open>', desktop)
                self.assertIn('<details class="site-mobile-chrome__more" open>', mobile)
                self.assertEqual(desktop.count('aria-current="location"'), 1)
                self.assertEqual(mobile.count('aria-current="location"'), 1)
                self.assertIn('href="' + prefix + 'terms/index.html" data-search-route="' + prefix + 'index.html#/search"', html)
                self.assertEqual(html.count('aria-label="AI Updates primary navigation"'), 1)

    def test_encyclopedia_and_details_select_same_primary_section(self):
        from site_chrome import render_secondary_nav, render_mobile_secondary_nav
        for route in ("terms/index.html", "terms/MLD-0002-ablation-study.html"):
            html = (ROOT / route).read_text(encoding="utf-8")
            self.assertIn(render_secondary_nav("../", canonical_research=True), html)
            self.assertIn(render_mobile_secondary_nav("../", canonical_research=True), html)
            self.assertEqual(html.count('href="../index.html#/dictionary" aria-current="location"'), 2)
            self.assertNotIn('href="../terms/index.html" aria-current=', html)

    def test_technology_collections_select_parent_workspace_not_current_page(self):
        from site_chrome import render_standalone_nav
        for route, prefix in (("technologies.html", ""), ("technology/index.html", "../"),
                              ("technology/TECH-0216-pytorch.html", "../")):
            with self.subTest(route=route):
                html = (ROOT / route).read_text(encoding="utf-8")
                href = 'href="' + prefix + 'index.html#/technologies"'
                self.assertEqual(html.count(href + ' aria-current="location"'), 2)
                self.assertNotIn(href + ' aria-current="page"', html)
                if route == "technologies.html":
                    self.assertIn(render_standalone_nav(route), html)

    def test_native_disclosure_surfaces_share_routes_and_current_state(self):
        """Responsive surfaces must differ only in their existing CSS namespace."""
        from html.parser import HTMLParser
        from site_chrome import render_secondary_nav

        class Links(HTMLParser):
            def __init__(self):
                super().__init__()
                self.links = []

            def handle_starttag(self, tag, attrs):
                if tag == "a":
                    self.links.append(dict(attrs))

        for prefix in ("", "../"):
            for current in [None] + [key for key, _, _, _ in SECONDARY_DESTINATIONS]:
                for canonical in (False, True):
                    with self.subTest(prefix=prefix, current=current, canonical=canonical):
                        desktop = render_secondary_nav(prefix, current, canonical_research=canonical)
                        mobile = render_mobile_secondary_nav(prefix, current, canonical_research=canonical)
                        self.assertEqual(desktop.replace("site-chrome__more", "site-mobile-chrome__more"), mobile)
                        self.assertTrue(desktop.startswith('<details class="site-chrome__more"' +
                                                           (' open' if current else '') + '>'))
                        parsed = Links()
                        parsed.feed(desktop)
                        self.assertEqual(len(parsed.links), 8)
                        for attrs, (key, _, route, _) in zip(parsed.links, SECONDARY_DESTINATIONS, strict=True):
                            self.assertEqual(attrs["href"], prefix + (
                                "research.html" if canonical and key == "papers" else route))
                            self.assertEqual("download" in attrs, key == "offline")
                            self.assertEqual(attrs.get("aria-current"), "location" if key == current else None)

    def test_unexpected_key_and_bad_markers_fail_closed(self):
        html = (ROOT / "index.html").read_text(encoding="utf-8")
        nav = html[html.index('<details class="nav-more"'):].split("</details>", 1)[0]
        with self.assertRaises(AssertionError):
            sync_discover_secondary(nav.replace('data-view="papers"', 'data-view="unknown"', 1))
        script = (ROOT / "site-theme.js").read_text(encoding="utf-8")
        with self.assertRaises(AssertionError):
            sync_secondary_navigation_script(script.replace("/* atlas-secondary-data:end */", "/* missing */"))

if __name__ == "__main__":
    unittest.main()
