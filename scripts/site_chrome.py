"""Shared, script-free AI Updates navigation for the two generated catalog directories.

The CSS belongs to site-chrome.css. Keep labels and routes aligned with the
existing Discover/editorial header, without adding a browser-side dependency.
"""
from html import escape

DESTINATIONS = (
    ("index.html#/overview", "Discover"),
    ("whats-new.html", "What’s New Today"),
    ("index.html#/dictionary", "Concept dictionary"),
    ("index.html#/technologies", "Technology profiles"),
    ("index.html#/games", "Games"),
    ("playbooks.html", "Playbooks"),
    ("about.html", "About"),
)
# Build-time source of truth for Discover and native desktop secondary destinations.
# Existing Discover icons and dynamic counts are preserved; this adds no routes.
# These legacy hash aliases belong to the existing canonical navigation,
# not to separately maintained early and hydrated JavaScript route tables.
ROUTE_ALIASES = {"dictionary": "terms", "safety": "alerts", "sources": "coverage"}

SECONDARY_DESTINATIONS = (
    ("safety", "view", "index.html#/safety", "Safety observatory"),
    ("papers", "view", "index.html#/papers", "Research library"),
    ("compare", "view", "index.html#/compare", "Compare tools"),
    ("saved", "view", "index.html#/saved", "Your notebook"),
    ("sources", "view", "index.html#/sources", "Sources & coverage"),
    ("demo", "static", "demo.html", "Guided professor demo"),
    ("encyclopedia", "static", "terms/index.html", "Concept encyclopedia"),
    ("offline", "static", "downloads/Atlas_Demo_Offline.html", "Offline demo download ↓"),
)

# Canonical secondary SVGs are shared by Discover markup and native CSS masks.
# Keep the offline download text-only, exactly as in Discover.
SECONDARY_ICONS = {
    "safety": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4z M8 12l3 3 5-6\"/></svg>",
    "papers": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7\"/></svg>",
    "compare": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 5h6v14H4z M14 5h6v14h-6z M10 12h4\"/></svg>",
    "saved": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 3h12v18l-6-4-6 4V3z\"/></svg>",
    "sources": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18z\"/></svg>",
    "demo": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h7\"/></svg>",
    "encyclopedia": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16\"/></svg>",
    "offline": "",
}

def secondary_destination_href(prefix, key, route, canonical_research=False):
    """Share a native Research route across script-free page-family navigation.

    Canonical native Research links are available in all generated catalogs.
    Legacy hash deep links remain supported separately in Discover and offline.
    """
    assert prefix in ("", "../")
    return prefix + ("research.html" if canonical_research and key == "papers" else route)


def render_secondary_script_data():
    """Generate only the existing native desktop enhancement destinations."""
    import json
    lines = ["      /* atlas-secondary-data:begin */", "      const sharedSecondarySections = ["]
    for _, _, route, label in SECONDARY_DESTINATIONS:
        lines.append("        [" + json.dumps(route, ensure_ascii=False) + ", " +
                     json.dumps(label, ensure_ascii=False) + "],")
    lines.extend(["      ];", "      /* atlas-secondary-data:end */"])
    return "\n".join(lines)

def sync_secondary_navigation_script(script):
    """Update generated JS data, rejecting duplicated or missing markers."""
    import re
    block = render_secondary_script_data()
    start, end = "      /* atlas-secondary-data:begin */", "      /* atlas-secondary-data:end */"
    if start in script or end in script:
        assert script.count(start) == script.count(end) == 1, "Ambiguous secondary navigation markers"
        first, last = script.index(start), script.index(end) + len(end)
        return script[:first] + block + script[last:]
    original = re.compile(r"      const sharedSecondarySections = \[\n(?:[^\n]*\n)*?      \];")
    replaced, count = original.subn(lambda _: block, script, count=1)
    assert count == 1, "Missing secondary navigation data block"
    return replaced

def native_catalog_counts(term_count, tech_count, alert_count, paper_count):
    """One count mapping for the native rail's first paint and enhancement."""
    routes = {key: route for (route, _), (key, _, _) in
              zip(DESTINATIONS, DISCOVER_LINKS, strict=True)}
    secondary_routes = {key: route for key, _, route, _ in SECONDARY_DESTINATIONS}
    counts = {routes["dictionary"]: term_count, routes["technologies"]: tech_count,
              secondary_routes["safety"]: alert_count, secondary_routes["papers"]: paper_count,
              secondary_destination_href("", "papers", secondary_routes["papers"],
                                         canonical_research=True): paper_count}
    assert all(type(value) is int and value >= 0 for value in counts.values())
    return counts


def sync_native_catalog_counts_css(css, term_count, tech_count, alert_count, paper_count):
    """Generate only the first-paint selectors/content; reuse the live badge style.

    CSS alternative text is intentionally empty: destination names stay stable.
    Hydration adds the existing accessible catalog-count description. Single
    quotes keep CSS selectors separate from offline HTML href rewrites.
    """
    import json
    counts = native_catalog_counts(term_count, tech_count, alert_count, paper_count)

    def selector(routes):
        attrs = ",".join("[href='" + prefix + route + "']"
                         for route in routes for prefix in ("", "../"))
        return ("  :is(.site-chrome .site-chrome__links,.site-chrome .site-chrome__more-links)"
                " a:not([data-atlas-catalog-count]):is(" + attrs + ")::after")

    def replace_block(source, name, lines):
        start, end = "  /* atlas-native-count-" + name + ":begin */", "  /* atlas-native-count-" + name + ":end */"
        assert source.count(start) == source.count(end) == 1, "Ambiguous native count CSS markers"
        first, last = source.index(start), source.index(end) + len(end)
        assert first < last
        return source[:first] + start + "\n" + "\n".join(lines) + "\n" + end + source[last:]

    css = replace_block(css, "selector", [selector(counts) + ","])
    return replace_block(css, "content", [
        selector([route]) + "{content:" + json.dumps(format(value, ",")) + ' / "";}'
        for route, value in counts.items()
    ])


def sync_native_catalog_counts_script(script, term_count, tech_count, alert_count, paper_count):
    """Generate native desktop counts from the same catalog rows as Discover."""
    import json
    counts = native_catalog_counts(term_count, tech_count, alert_count, paper_count)
    start = "  /* atlas-native-catalog-counts:begin */"
    end = "  /* atlas-native-catalog-counts:end */"
    assert script.count(start) == script.count(end) == 1, "Ambiguous native catalog count markers"
    first, last = script.index(start), script.index(end) + len(end)
    assert first < last
    block = start + "\n  const counts = " + json.dumps(counts, separators=(",", ":")) + ";\n" + end
    return script[:first] + block + script[last:]


def sync_discover_secondary(secondary):
    """Regenerate Discover's disclosure, retaining its three first-paint counts."""
    import re
    pattern = re.compile(r'<a class="nav-link" data-(view|static)="([^"]+)" href="([^"]+)"([^>]*)>(.*?)</a>', re.S)
    matches = list(pattern.finditer(secondary))
    assert [(m.group(2), m.group(1)) for m in matches] == [
        (key, kind) for key, kind, _, _ in SECONDARY_DESTINATIONS
    ], "Unexpected Discover secondary key/order"
    counts = {}
    for match in matches:
        key = match.group(2)
        count = re.findall(r'<span class="nav-count">([0-9,]+)</span>', match.group(5))
        assert len(count) == (1 if key in SECONDARY_COUNT_KEYS else 0), "Unexpected Discover secondary count"
        if count:
            counts[key] = count[0]
        # The only supported link attributes beyond the route hooks are aliases
        # and the native download flag. Reject unknown markup rather than lose it.
        attrs = re.sub(r' data-view-aliases="[^"]+"', '', match.group(4))
        assert attrs == (' download' if key == 'offline' else ''), "Unexpected Discover secondary attributes"
    # Validate the surrounding structure before replacing the entire disclosure.
    # Some callers inspect a fragment ending immediately before </details>.
    closed = secondary.endswith('</details>')
    expected = render_secondary_disclosure('', canonical_research=True, discover_counts=counts)
    if not closed:
        expected = expected.removesuffix('</details>')
    assert pattern.sub('', secondary) == pattern.sub('', expected), "Unexpected Discover secondary structure"
    return expected


SECONDARY_COUNT_KEYS = frozenset(('safety', 'papers', 'saved'))
SECONDARY_GROUP_STARTS = frozenset(('safety', 'demo'))


def render_secondary_disclosure(prefix, current=None, *, canonical_research=False,
                                mobile=False, discover_counts=None):
    """Render all three secondary navigation surfaces from one ordered component.

    The existing SPA hooks/counts and native links are deliberate presentation
    variants, not separate destination lists or independently edited markup.
    """
    assert prefix in ('', '../')
    assert current is None or current in {key for key, _, _, _ in SECONDARY_DESTINATIONS}
    discover = discover_counts is not None
    if discover:
        assert prefix == '' and current is None and not mobile and canonical_research
        assert set(discover_counts) == SECONDARY_COUNT_KEYS
        assert all(value and all(c in '0123456789,' for c in value) for value in discover_counts.values())
        opening = ('<details class="nav-more" id="additional-navigation">'
                   '<summary class="nav-more-toggle"><span>More sections</span>'
                   '<span class="nav-more-chevron" aria-hidden="true">⌄</span></summary>'
                   '<div class="nav-more-links">')
    else:
        namespace = 'site-mobile-chrome' if mobile else 'site-chrome'
        opening = ('<details class="' + namespace + '__more"' + (' open' if current else '') +
                   '><summary>More sections</summary><div class="' + namespace + '__more-links">')
    parts = [opening]
    for key, kind, route, label in SECONDARY_DESTINATIONS:
        href = secondary_destination_href(prefix, key, route, canonical_research)
        download = ' download' if route == 'downloads/Atlas_Demo_Offline.html' else ''
        if discover:
            if key in SECONDARY_GROUP_STARTS:
                parts.append('<div class="nav-separator" role="separator"></div>')
            alias = (' data-view-aliases="' + ROUTE_ALIASES[key] + '"' if key in ROUTE_ALIASES else '')
            attrs = ' class="nav-link" data-' + kind + '="' + key + '"'
            # Keep the existing byte-for-byte first-paint markup. These labels
            # are trusted build constants, not content or user input.
            assert '<' not in label and '>' not in label
            content = SECONDARY_ICONS[key] + '<span>' + label + '</span>'
            if key in discover_counts:
                content += '<span class="nav-count">' + discover_counts[key] + '</span>'
            href = href.removeprefix('index.html')
            suffix = alias + download
        else:
            attrs = ''
            suffix = (' aria-current="location"' if key == current else '') + download
            content = escape(label)
        parts.append('<a' + attrs + ' href="' + href + '"' + suffix + '>' + content + '</a>')
    return ''.join(parts) + '</div></details>'


def render_native_secondary_disclosure(prefix, current=None, *, canonical_research=False, mobile=False):
    """Retain the native entry point for generated catalogs and standalone pages."""
    return render_secondary_disclosure(prefix, current, canonical_research=canonical_research, mobile=mobile)

def render_secondary_nav(prefix, current=None, *, canonical_research=False):
    """Script-free desktop disclosure using the shared native renderer."""
    return render_native_secondary_disclosure(prefix, current, canonical_research=canonical_research)

def render_mobile_secondary_nav(prefix, current=None, *, canonical_research=False):
    """The same native disclosure in the mobile drawer, including Discover."""
    return render_native_secondary_disclosure(prefix, current, canonical_research=canonical_research, mobile=True)

# Reference directory landings and About use the same outer site chrome.
# Reference detail pages reuse the same footer groups and canonical resource labels.
REFERENCE_LANDING_PATHS = frozenset(("about.html", "terms/index.html", "technology/index.html"))
REFERENCE_LANDING_HERO_CSS = '@media(min-width:651px){.term-shell>.hero{margin-top:8px}}@media(max-width:650px){.term-shell>.hero{margin-top:18px}body>.directory-mobile-topbar{margin:0;padding-inline:20px}}'

def render_reference_breadcrumb(section, title):
    """One native parent-directory route for both reference detail families."""
    assert section in ("Concept encyclopedia", "Technologies")
    return ('<p class="breadcrumb-links"><a href="../index.html">Home</a> / '
            '<a href="index.html">' + escape(section) + '</a> / '
            '<span aria-current="page">' + escape(title) + '</span></p>')


def wrap_reference_shell(nav, content, path, main_id, *, expanded_concept=False):
    """Keep the canonical shared navigation outside the main landmark on migrated pages."""
    is_tech_detail = path.startswith('technology/TECH-') and path.endswith('.html')
    is_concept_detail = path.startswith('terms/MLD-') and path.endswith('.html')
    assert not expanded_concept or is_concept_detail, path
    if path in REFERENCE_LANDING_PATHS or is_tech_detail or is_concept_detail:
        if path == "about.html" and main_id == ' id="main"':
            marker = '<header class="hero">'
            assert content.count(marker) == 1, path
            content = content.replace(marker, '<header class="hero" id="main" tabindex="-1">', 1)
        if is_tech_detail or is_concept_detail:
            assert content.startswith('<p class="breadcrumb-links">'), path
            assert content.count('<header class="hero" id="main" tabindex="-1">') == 1, path
        else:
            assert content.startswith('<header class="hero" id="main" tabindex="-1">'), path
        if path in REFERENCE_LANDING_PATHS or is_tech_detail or is_concept_detail:
            # Every existing concept (reference or expanded), technology profile
            # and landing page uses one script-free global contentinfo landmark.
            # Preserve the original policy/source links rather than copying them.
            assert content.count('<footer>') == 1 and content.endswith('</footer>'), path
            article, footer_tail = content.rsplit('<footer>', 1)
            footer = '<footer class="site-chrome__footer">' + footer_tail
            footer = group_editorial_footer(footer)
            return nav + '<main class="term-shell">' + article + '</main>' + footer
        return nav + '<main class="term-shell">' + content + '</main>'
    return '<main class="term-shell"' + main_id + '>' + nav + content + '</main>'

DIRECTORY_MOBILE_CSS = '@media(max-width:650px){.term-shell{padding:0 20px 65px}.term-shell .term-nav{display:none}.directory-mobile-topbar{margin:0 -20px;padding:14px 20px;border-bottom:1px solid var(--line)}}'

def render_primary_links(prefix, selected, current_kind="page", *, discover_counts=None):
    """Render native and Discover primary links from one ordered component."""
    discover = discover_counts is not None
    if discover:
        assert prefix == "" and selected is None
        term_count, tech_count = discover_counts
        assert term_count >= 0 and tech_count >= 0
    parts = []
    for (route, label), (key, kind, icon) in zip(DESTINATIONS, DISCOVER_LINKS, strict=True):
        href = prefix + route
        attrs = ""
        suffix = (' aria-current="' + current_kind + '"' if label == selected else '')
        content = escape(label)
        if discover:
            href = route.removeprefix("index.html")
            cls = "nav-link active" if key == "overview" else "nav-link"
            attrs = ' class="' + cls + '" data-' + kind + '="' + key + '"'
            suffix = (' data-view-aliases="' + ROUTE_ALIASES[key] + '"' if key in ROUTE_ALIASES else '')
            count = ('<span class="nav-count">' + format(term_count, ",") + '</span>'
                     if key == "dictionary" else
                     '<span class="nav-count">' + format(tech_count, ",") + '</span>'
                     if key == "technologies" else "")
            content = icon + '<span>' + content + '</span>' + count
        parts.append('<a' + attrs + ' href="' + href + '"' + suffix + '>' + content + '</a>')
    return "".join(parts)


def native_directory_article_skip(body, path, *, native_concept_article=False):
    """Put native skip focus on directory content, not the shared navigation.

    Both A–Z directories and individual technology profiles now reach the
    article with JavaScript disabled. Every concept article uses the same native article target.
    Keep the main landmark and place the fragment ID on the real hero.
    """
    is_directory = path in ("terms/index.html", "technology/index.html")
    is_technology_detail = path.startswith("technology/TECH-") and path.endswith(".html")
    is_concept_detail = path.startswith("terms/MLD-") and path.endswith(".html")
    if not (is_directory or is_technology_detail or
            (native_concept_article and is_concept_detail)):
        return body, ' id="main"'
    heading = '<header class="hero">'
    assert body.count(heading) == 1, 'Missing or repeated article hero: ' + path
    if is_directory:
        assert body.startswith(heading), 'Directory must start with the article heading: ' + path
    return body.replace(heading, '<header class="hero" id="main" tabindex="-1">', 1), ''

def render_reference_grid(items, label, *, dated=False):
    """Render catalog links using the shared native grid, optionally with dates.

    Keep list semantics, DOM order and direct URLs without requiring scripts.
    Dated entries include their semantic time inside the full-width link.
    Related-concept prose lists deliberately retain their own layout.
    """
    if dated:
        links = (('<li><a href="' + escape(href) + '"><span>' + escape(title)
                  + ' · <time datetime="' + escape(added) + '">' + escape(added)
                  + '</time></span></a></li>') for href, title, added in items)
    else:
        links = ('<li><a href="' + escape(href) + '">' + escape(title) + '</a></li>'
                 for href, title in items)
    return ('<ul class="reference-grid" role="list" aria-label="' + escape(label) + '">'
            + ''.join(links) + '</ul>')


def render_directory_hero(eyebrow, title, summary, *, lead=False):
    """One Discover-style heading component for both A-Z reference directories.

    Use the existing .discover-heading styles from brand.css. This is only
    for directory landing pages; individual profiles keep their own layouts.
    """
    suffix = ' class="lead"' if lead else ''
    return (
        '<header class="hero"><div class="discover-heading"><div>'
        '<p class="eyebrow">' + escape(eyebrow) + '</p>'
        '<h1>' + escape(title) + '</h1></div></div>'
        '<p' + suffix + '>' + escape(summary) + '</p></header>'
    )

# One canonical SVG and wordmark for Discover, native workspaces and
# reference details. Their wrappers keep their original layout and routes.
BRAND_SVG = (
    '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M5 7h12v12H5zM21 17h10v12H21z" stroke="currentColor" stroke-width="2"/>'
    '<path d="M21 6h10M26 1v10M5 25h12M5 30h8" stroke="currentColor" stroke-linecap="round" stroke-width="2"/></svg>'
)
BRAND_WORDMARK = 'AI Updates<small>THE FRONTIER, IN CONTEXT</small>'


def render_brand(prefix, classes="site-chrome__brand"):
    """One shared mark for native desktop and mobile menus, with safe routes."""
    assert prefix in ("", "../")
    return (
        '<a class="' + classes + '" href="' + prefix + 'index.html#/overview" aria-label="AI Updates home">'
        + BRAND_SVG + '<span class="site-chrome__name">' + BRAND_WORDMARK + '</span></a>'
    )


def render_discover_brand():
    """Reuse the mark/wordmark in the existing Discover visual-reference shell."""
    return (
        '<a class="brand" href="#/overview" aria-label="AI Updates home">'
        '<span class="brandmark">' + BRAND_SVG + '</span><span>'
        + BRAND_WORDMARK + '</span></a>'
    )


def render_calculator_entry(prefix, *, desktop=False, current=False):
    """Keep the same calculator route, order and current state before hydration."""
    assert prefix in ("", "../")
    icon = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h2m4 0h2m-8 4h2m4 0h2m-8 4h2m4 0h2"/></svg>' if desktop else '')
    cls = 'calculator-rail-link' if desktop else 'calculator-mobile-link'
    active = ' aria-current="page"' if current else ''
    return ('<div class="calculator-nav-entry"><a class="' + cls + '" href="' + prefix +
            'calculators.html"' + active + '>' + icon + 'Calculators</a></div>')


def render_desktop_rail(prefix, links, secondary, *, desktop_classes="site-chrome term-nav",
                        rail_bottom=True, discover=False, calculator_current=False):
    """Assemble the common desktop navigation landmark; retain SPA hooks."""
    assert prefix in ("", "../")
    assert not discover or (prefix == "" and rail_bottom)
    classes = "sidebar" if discover else desktop_classes
    attrs = ' id="sidebar"' if discover else ''
    brand = render_discover_brand() if discover else render_brand(prefix)
    # One actual section label in both rails, rather than generated CSS text.
    context = '<div class="nav-label">EXPLORE</div>' + ('<div id="navigation">' if discover else '')
    primary = '<div class="site-chrome__links">' + links + '</div>'
    bottom = (render_rail_bottom(discover=True) if discover else
              render_static_rail_bottom(prefix) if rail_bottom else '')
    return ('<nav class="' + classes + '"' + attrs + ' aria-label="AI Updates primary navigation">'
            + brand + context + primary + render_calculator_entry(prefix, desktop=True, current=calculator_current) + secondary + ('</div>' if discover else '') + bottom + '</nav>')


def render_workspace_collection_link(prefix, *, discover=False):
    """Render the native coverage shortcut before search, using the shared route."""
    assert prefix in ("", "../")
    assert not discover or prefix == ""
    href = '#/sources' if discover else prefix + 'index.html#/sources'
    return '<a class="topbar-status" href="' + href + '"><span aria-hidden="true"></span>Curated collection</a>'


def render_directory_nav(prefix, selected, *, mobile_classes="directory-mobile-topbar site-mobile-chrome",
                         details_classes="site-mobile-chrome__nav", details_id="directory-mobile-nav",
                         toggle_classes="site-mobile-chrome__toggle", menu_classes="site-mobile-chrome__menu",
                         search_classes="site-mobile-chrome__search", icon_classes="site-mobile-chrome__search-icon",
                         search_label_classes="site-mobile-chrome__search-placeholder",
                         desktop_classes="site-chrome term-nav", labeled=True, current_kind="page", page_label=None, mobile_brand=False, native_secondary=False, mobile_secondary=False, secondary_current=None, topbar_title=None, rail_bottom=False, first_paint_context=False,
                         include_search=True, mobile_only=False, canonical_research=False, native_collection=False):
    """One script-free site header, with only page-specific shell classes configurable."""
    assert prefix in ("", "../")
    assert selected is None or selected in {name for _, name in DESTINATIONS}
    assert current_kind in ("page", "location")
    # A section may be represented by its primary or secondary destination,
    # but never by two simultaneous current links in the same landmark.
    assert not (selected and secondary_current), "Only one current navigation destination"
    assert not first_paint_context or (topbar_title or page_label), "A contextual toggle needs a real workspace title"
    links = render_primary_links(prefix, selected, current_kind)
    calculator_current = page_label == "Calculators"
    brand = render_brand(prefix)
    mobile_wordmark = render_brand(prefix, "site-mobile-chrome__brand") if mobile_brand else ""
    title = ('<span class="site-mobile-chrome__title">' + escape(topbar_title) + '</span>') if topbar_title else ''
    mobile_search = (
        '<a class="' + search_classes + '" href="' + prefix + 'terms/index.html" data-search-route="' + prefix + 'index.html#/search" aria-label="Browse concept encyclopedia; interactive search requires JavaScript">'
        '<span class="' + icon_classes + '" aria-hidden="true">⌕</span>'
        '<span class="' + search_label_classes + '">Browse concepts ↗</span></a>'
    ) if include_search else ''
    mobile = (
        '<div class="' + mobile_classes + '"' +
        (' aria-label="AI Updates mobile header"' if labeled else '') +
        (' data-page-label="' + escape(page_label) + '"' if page_label else '') + '>'
        '<details class="' + details_classes + '" id="' + details_id + '">'
        '<summary class="' + toggle_classes + '" aria-label="Toggle navigation' +
        (' · ' + escape(topbar_title or page_label) if first_paint_context else '') +
        '"><span aria-hidden="true">☰</span></summary>'
        '<nav class="' + menu_classes + '" aria-label="AI Updates sections">' + mobile_wordmark + links + render_calculator_entry(prefix, current=calculator_current) +
        (render_mobile_secondary_nav(prefix, secondary_current, canonical_research=canonical_research) if mobile_secondary else '') + '</nav></details>' + title +
        (render_workspace_collection_link(prefix) if include_search and native_collection else '') + mobile_search + '</div>'
    )
    desktop = render_desktop_rail(
        prefix, links,
        render_secondary_nav(prefix, secondary_current, canonical_research=canonical_research) if native_secondary else "",
        desktop_classes=desktop_classes, rail_bottom=rail_bottom, calculator_current=calculator_current,
    )
    return mobile if mobile_only else mobile + desktop


# Retain each page's established layout classes, but generate the visible
# site navigation, brand and search from the same source as catalog directories.
# tuple: mobile extra, details extra/id, toggle, menu, search, icon, label,
#        desktop extra, selected label, aria-current kind, mobile aria-label
STANDALONE_NAVS = {
    # The guided demo is an existing secondary Discover destination; retain its
    # page identity while showing Discover as the parent shared section.
    "demo.html": ("", "", "demo-mobile-nav", "", "", "", "", "",
                  "demo-site-chrome", "Discover", "location", True),
    "research.html": ("research-mobile-topbar", "research-mobile-nav", "research-mobile-nav", "research-menu-toggle",
                      "research-menu-panel", "research-search-link", "research-search-icon",
                      "research-search-placeholder", "research-site-chrome", "Discover", "location", True),
    "catalog-review.html": ("review-mobile-topbar", "", "review-mobile-nav", "", "", "", "", "",
                            "nav", "What’s New Today", "location", True),
    "hardware-review.html": ("hardware-mobile-topbar", "", "hardware-mobile-nav", "", "", "", "", "",
                             "review-nav", "What’s New Today", "location", True),
    "games.html": ("", "", "games-mobile-nav", "", "", "", "", "", "games-site-chrome", "Games", "page", True),
    "technologies.html": ("tech-mobile-topbar", "tech-mobile-nav", "tech-mobile-nav", "tech-menu-toggle",
                          "tech-menu-panel", "tech-search-link", "tech-search-icon", "tech-search-placeholder",
                          "tech-top", "Technology profiles", "location", True),
    "playbooks.html": ("playbook-mobile-topbar", "playbook-mobile-nav", "playbook-mobile-nav", "playbook-menu-toggle",
                       "playbook-menu-panel", "playbook-search-link", "playbook-search-icon",
                       "playbook-search-placeholder", "playbook-top", "Playbooks", "page", True),
    "whats-new.html": ("mobile-topbar", "archive-mobile-nav", "archive-mobile-nav", "archive-menu-toggle",
                       "archive-menu-panel", "archive-search-link", "archive-search-icon",
                       "archive-search-placeholder", "top", "What’s New Today", "page", True),
}



def render_rail_bottom(prefix="", *, discover=False):
    """One first-paint rail bottom; preserve the SPA's live hooks and native links."""
    assert prefix in ("", "../")
    assert not discover or prefix == ""
    classes = "sidebar-bottom" if discover else "sidebar-bottom site-chrome__bottom"
    dot = '<i></i>' if discover else '<i aria-hidden="true"></i>'
    date_attrs = ' id="snapshot-date"' if discover else ''
    coverage_href = '#/sources' if discover else prefix + 'index.html#/sources'
    theme = ('<button id="theme-toggle" class="icon-button" aria-label="Toggle color theme">◐</button>'
             if discover else '')
    return (
        '<div class="' + classes + '">'
        '<div class="snapshot">' + dot + '<span>Research snapshot'
        '<small' + date_attrs + '>November 1, 2026</small></span></div>'
        '<p>Sources, not speculation.<br>Tradeoffs, not rankings.</p>'
        '<a href="' + coverage_href + '">Coverage & collection status ↗</a>'
        '<div class="sidebar-actions">' + theme + '<span>Curated & sourced</span></div></div>'
    )


def render_static_rail_bottom(prefix=""):
    """Native rail; site-theme.js hydrates the existing action slot."""
    return render_rail_bottom(prefix)


def render_standalone_nav(path):
    (mobile, details, details_id, toggle, menu, search, icon, label, desktop, selected, kind, labeled) = STANDALONE_NAVS[path]
    def classes(extra, core):
        return (extra + " " if extra else "") + core
    page_title = {
        "research.html": "Research library",
        "demo.html": "Guided demo",
        "catalog-review.html": "Catalog review",
        "hardware-review.html": "Hardware evidence",
    }.get(path, selected)
    # A secondary destination is the current page, not Discover itself.
    # Keep the canonical Discover link, but never announce two current links
    # inside the same native mobile or desktop navigation landmark.
    secondary_current = {"demo.html": "demo", "research.html": "papers"}.get(path)
    markup = render_directory_nav(
        "", (None if secondary_current else selected),
        mobile_classes=classes(mobile, "site-mobile-chrome"),
        details_classes=classes(details, "site-mobile-chrome__nav"), details_id=details_id,
        toggle_classes=classes(toggle, "site-mobile-chrome__toggle"),
        menu_classes=classes(menu, "site-mobile-chrome__menu"),
        search_classes=classes(search, "site-mobile-chrome__search"),
        icon_classes=classes(icon, "site-mobile-chrome__search-icon"),
        search_label_classes=classes(label, "site-mobile-chrome__search-placeholder"),
        desktop_classes="site-chrome " + desktop, labeled=labeled, current_kind=kind,
        page_label=page_title, topbar_title=page_title,
        mobile_brand=True, native_secondary=True, mobile_secondary=True,
        secondary_current=secondary_current, rail_bottom=True,
        canonical_research=True, first_paint_context=True, native_collection=True,
    )
    # All native and reference rails now use the same first-paint component
    # boundary. Keep each page's article landmark outside this navigation.
    # Match Discover's section-aware mobile navigation announcement at first
    # paint. Native pages retain this context without needing JavaScript.
    return markup


# Discover has a distinct interactive sidebar, but uses the same canonical
# destinations and labels as the standalone mobile/desktop header. The icons,
# route semantics, and first-paint counts are generated here rather than copied
# from another independent list of anchors in index.html.
DISCOVER_LINKS = (
    ("overview", "view", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z\"/></svg>"),
    ("daily", "static", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7\"/></svg>"),
    ("dictionary", "view", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3z M12 6v16\"/></svg>"),
    ("technologies", "view", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3 3 8l9 5 9-5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5\"/></svg>"),
    ("games", "view", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 7h10a3 3 0 0 1 3 3l1 7a2 2 0 0 1-3 2l-3-3H9l-3 3a2 2 0 0 1-3-2l1-7a3 3 0 0 1 3-3z M7 10v4 M5 12h4 M16 11h.01 M18 13h.01\"/></svg>"),
    ("playbooks", "view", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h7\"/></svg>"),
    ("about", "static", "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 4h16v16H4z M8 8h8 M8 12h5 M8 16h7\"/></svg>"),
)



# The desktop rail reuses Discover's SVG geometries rather than maintaining
# seven separately drawn symbols in another stylesheet or page template.
RAIL_ICON_START = "/* atlas-rail-icons:begin */"
RAIL_ICON_END = "/* atlas-rail-icons:end */"

def render_desktop_rail_icons_css():
    """Generate the existing standalone rail icons from Discover's canonical SVGs."""
    from urllib.parse import quote
    parts = [
        RAIL_ICON_START,
        '/* Generated from the very same DISCOVER_LINKS SVG paths as the Discover rail. */',
        '@media (min-width:651px){',
        '.site-chrome .site-chrome__links a{gap:10px}',
        '.site-chrome .site-chrome__links a::before{content:"";display:block;flex:0 0 16px;width:16px;height:16px;background:currentColor;-webkit-mask:var(--atlas-rail-icon) center/contain no-repeat;mask:var(--atlas-rail-icon) center/contain no-repeat}',
        '.site-chrome .site-chrome__links a[aria-current]::before{background:#d9a16f}',
    ]
    for (route, _), (_, _, icon) in zip(DESTINATIONS, DISCOVER_LINKS, strict=True):
        uri = 'data:image/svg+xml,' + quote(icon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1).replace('currentColor', 'black'), safe='')
        parts.append('.site-chrome .site-chrome__links a[href$="' + route + '"]{--atlas-rail-icon:url("' + uri + '")}')
    parts.extend((
        "/* Secondary masks share the canonical Discover SVG geometry. */",
        ".site-chrome .site-chrome__more-links a:not([download])::before{content:\"\";display:block;flex:0 0 17px;width:17px;height:17px;background:currentColor;opacity:.8;-webkit-mask:var(--atlas-rail-icon) center/contain no-repeat;mask:var(--atlas-rail-icon) center/contain no-repeat}",
        ".site-chrome .site-chrome__more-links a[aria-current]:not([download])::before{background:#d9a16f;opacity:1}",
    ))
    selector = '.site-chrome .site-chrome__more-links a'
    for key, _, route, _ in SECONDARY_DESTINATIONS:
        icon = SECONDARY_ICONS[key]
        if not icon:
            continue
        uri = 'data:image/svg+xml,' + quote(icon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ', 1).replace('currentColor', 'black'), safe='')
        href = secondary_destination_href("", key, route, True)
        sel = selector + '[href$="' + href + '"]'
        if key == "papers":
            sel += ',' + selector + '[href$="' + route + '"]'
        parts.append(sel + '{--atlas-rail-icon:url("' + uri + '")}')
    parts.extend(('}', RAIL_ICON_END))
    return '\n'.join(parts)

def sync_desktop_rail_icons_css(css):
    """Replace exactly one generated CSS block; never append duplicate rails."""
    assert css.count(RAIL_ICON_START) == css.count(RAIL_ICON_END) == 1
    first = css.index(RAIL_ICON_START)
    last = css.index(RAIL_ICON_END) + len(RAIL_ICON_END)
    return css[:first] + render_desktop_rail_icons_css() + css[last:]



APP_LABELS_START = "/* atlas-app-primary-labels:begin */"
APP_LABELS_END = "/* atlas-app-primary-labels:end */"

def render_app_primary_labels_js():
    """Keep hydrated workspace names identical to the native seven-link rail."""
    import json
    entries = [(key, label) for (_, label), (key, kind, _) in
               zip(DESTINATIONS, DISCOVER_LINKS, strict=True) if kind == "view"]
    assert {key for key, _ in entries} == {"overview", "dictionary", "technologies", "games", "playbooks"}
    return (APP_LABELS_START + "\n" +
            "".join(json.dumps(key) + ":" + json.dumps(label, ensure_ascii=False) + ",\n"
                    for key, label in entries) + APP_LABELS_END)

def sync_app_primary_labels_js(script):
    """Replace only the tagged primary labels, leaving secondary routes intact."""
    assert script.count(APP_LABELS_START) == script.count(APP_LABELS_END) == 1
    start = script.index(APP_LABELS_START)
    end = script.index(APP_LABELS_END) + len(APP_LABELS_END)
    return script[:start] + render_app_primary_labels_js() + script[end:]


def render_discover_primary(term_count, tech_count):
    """Keep Discover's existing SPA hooks and catalog counts."""
    return render_primary_links("", None, discover_counts=(term_count, tech_count))


def render_discover_mobile():
    """Reuse the native mobile header's real markup, links and disclosure.

    Discover owns an already-working search input in its desktop/mobile topbar:
    omit the native search link rather than placing two search controls beside
    each other. Preserve hash-only links for this same-document SPA.
    """
    mobile = render_directory_nav(
        "", "Discover",
        mobile_classes="site-mobile-chrome discover-mobile-chrome",
        details_id="discover-mobile-nav",
        page_label="Discover", mobile_brand=True, mobile_secondary=True,
        include_search=False, mobile_only=True, canonical_research=True,
    )
    assert mobile.count('aria-label="Toggle navigation"') == 1
    assert mobile.count('href="research.html">Research library') == 1
    # The initial route is hash-dependent. The shared client router assigns
    # aria-current at DOMContentLoaded; do not statically announce Discover
    # as current when no-JavaScript native links target another hash view.
    assert mobile.count('href="index.html#/overview" aria-current="page">Discover') == 1
    return (mobile.replace('aria-label="Toggle navigation"',
                           'aria-label="Toggle navigation · Discover"', 1)
                  .replace('href="index.html#/', 'href="#/')
                  .replace('href="#/overview" aria-current="page">Discover',
                           'href="#/overview">Discover', 1))


def sync_discover_hash_context(html):
    """Derive native hash titles and accessible menu names from existing fallback headings.

    CSS selects real text, not generated content or a second navigation tree.
    The hydrated router still owns the precise aria-label and breadcrumb text.
    """
    import re
    routes = html.split('<!-- atlas-nojs-primary-hash-routes:begin -->', 1)[1].split(
        '<!-- atlas-nojs-primary-hash-routes:end -->', 1)[0]
    rows = re.findall(
        r'<section class="notice" id="/([a-z]+)"><div role="heading" aria-level="1" aria-current="location">([^<]+)</div>',
        routes,
    )
    assert rows and len(rows) == len({key for key, _ in rows}), 'Missing or duplicate native hash contexts'
    by_label = {}
    for key, label in rows:
        by_label.setdefault(label, []).append(key)
    context = ('<span class="atlas-hash-context"><span class="atlas-hash-default">Discover</span>' +
               ''.join('<span data-atlas-hash-context="' + ' '.join(keys) + '">' + label + '</span>'
                       for label, keys in by_label.items()) + '</span>')
    summary = ('<summary class="site-mobile-chrome__toggle"><span aria-hidden="true">☰</span>'
               '<span class="atlas-hash-menu-name">Toggle navigation · ' + context + '</span></summary>')
    html, count = re.subn(
        r'(<details class="site-mobile-chrome__nav" id="discover-mobile-nav">)<summary class="site-mobile-chrome__toggle"[^>]*>.*?</summary>',
        lambda match: match.group(1) + summary, html, flags=re.S)
    assert count == 1, 'Missing shared Discover menu toggle'
    html, count = re.subn(
        r'(<span class="breadcrumb site-mobile-chrome__title" id="breadcrumb">).*?(</span><a class="topbar-status")',
        lambda match: match.group(1) + context + match.group(2), html, flags=re.S)
    assert count == 1, 'Missing Discover breadcrumb'
    # Keep the route selectors generated from the very same native headings.
    # The default remains usable where :has() is unsupported.
    css = ('\n.atlas-hash-menu-name{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n'
           '.atlas-hash-context [data-atlas-hash-context]{display:none}\n'
           'html:has(.nojs-primary-routes > .notice:target) .atlas-hash-context > .atlas-hash-default{display:none}\n' +
           ''.join('html:has(.nojs-primary-routes > .notice[id="/' + key + '"]:target) .atlas-hash-context > [data-atlas-hash-context~="' + key + '"]{display:inline}\n'
                   for key, _ in rows))
    # The monthly filter is a dictionary route, not a new workspace title.
    if 'id="/dictionary?added=this-month"' in routes:
        assert any(key == 'dictionary' for key, _ in rows)
        css += 'html:has(.nojs-primary-routes > .notice[id="/dictionary?added=this-month"]:target) .atlas-hash-context > [data-atlas-hash-context~="dictionary"]{display:inline}\n'
    start = '<!-- atlas-native-hash-context:begin -->'
    end = '<!-- atlas-native-hash-context:end -->'
    style = start + '\n<style>' + css + '</style>\n' + end
    if start in html:
        html, count = re.subn(re.escape(start) + '.*?' + re.escape(end), lambda _: style, html, flags=re.S)
        assert count == 1, 'Duplicate generated native hash context styles'
    else:
        anchor = '</style></noscript>'
        assert html.count(anchor) == 1, 'Missing native hash fallback head styles'
        html = html.replace(anchor, anchor + '\n' + style, 1)
    return html


def render_shared_theme_bootstrap(prefix=""):
    """Keep the saved appearance if the parser-blocking shared script fails.

    Generate one tiny fallback for workspaces and generated reference pages. It deliberately
    does not advertise enhanced navigation; the real script owns that state.
    """
    return f'<script src="{prefix}site-theme.js"></script>' + "<script data-atlas-theme-fallback>(function(){\n  var root=document.documentElement;\n  if(root.classList.contains('atlas-enhanced'))return;\n  if(location.hostname==='raw.githack.com'||location.hostname==='rawcdn.githack.com')return;\n  try{var theme=localStorage.getItem('atlas.theme');\n    if(theme==='dark'||theme==='light')root.dataset.theme=theme;\n  }catch(_){/* Keep the existing system appearance fallback. */}\n})();</script>"


def ensure_shared_theme_bootstrap(html, prefix=""):
    original = f'<script src="{prefix}site-theme.js"></script>'
    complete = render_shared_theme_bootstrap(prefix)
    assert html.count(original) == 1, "Missing or duplicated shared theme script"
    if complete in html:
        assert html.count('data-atlas-theme-fallback') == 1
        return html
    assert 'data-atlas-theme-fallback' not in html, "Unexpected theme fallback"
    return html.replace(original, complete, 1)


def normalize_discover_sidebar(html, term_count, tech_count):
    """Normalize the shared semantic desktop rail and canonical Discover links.

    The outer desktop container now matches the native pages' <nav> landmark,
    with #navigation retained as a plain hydration and link-list hook. Migrate
    older aside/nested-nav snapshots once, then remain idempotent on rebuild.
    """
    import re
    marker = '<div id="navigation">'
    legacy = '<nav id="navigation" aria-label="Main navigation">'
    if legacy in html:
        assert html.count(legacy) == html.count('<aside class="sidebar" id="sidebar">') == 1
        html = html.replace('<aside class="sidebar" id="sidebar">',
                            '<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">', 1)
        html = html.replace(legacy, marker, 1)
        assert html.count('</details></nav><div class="sidebar-bottom">') == 1
        html = html.replace('</details></nav><div class="sidebar-bottom">',
                            '</details></div><div class="sidebar-bottom">', 1)
        assert html.count('</aside><div class="workspace">') == 1
        html = html.replace('</aside><div class="workspace">',
                            '</nav><div class="workspace">', 1)
    # Remove independently maintained Discover logo markup on every build.
    # The original brandmark wrapper, hash route and script-free link survive.
    brand_start = '<a class="brand" href="#/overview" aria-label="AI Updates home">'
    brand_end = '</a><div class="nav-label">'
    assert html.count(brand_start) == html.count(brand_end) == 1, 'Ambiguous Discover brand'
    before_brand, brand_tail = html.split(brand_start, 1)
    existing_brand, after_brand = brand_tail.split(brand_end, 1)
    assert existing_brand.count('<svg') == 1 and BRAND_WORDMARK in existing_brand, 'Unexpected Discover logo'
    html = before_brand + render_discover_brand() + '<div class="nav-label">' + after_brand
    assert html.count(marker) == 1, 'Unexpected Discover navigation structure'
    assert html.count('<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">') == 1
    assert html.count('</details></div><div class="sidebar-bottom">') == 1
    assert html.count('</nav><div class="workspace">') == 1
    before, rest = html.split(marker, 1)
    disclosure = '<details class="nav-more"'
    assert rest.count(disclosure) == 1
    original_primary, trailing = rest.split(disclosure, 1)
    secondary_tail, after = trailing.split('</details></div><div class="sidebar-bottom">', 1)
    secondary = disclosure + secondary_tail + '</details>'
    assert secondary.count('<div class="nav-more-links">') == 1
    calculator = render_calculator_entry("", desktop=True)
    if original_primary.endswith(calculator):
        original_primary = original_primary[:-len(calculator)]
    primary_wrapper = '<div class="site-chrome__links">'
    if original_primary.startswith(primary_wrapper):
        assert original_primary.endswith('</div>'), 'Malformed Discover primary-link wrapper'
        original_primary = original_primary[len(primary_wrapper):-len('</div>')]
    else:
        assert primary_wrapper not in original_primary, 'Ambiguous Discover primary-link wrapper'
    existing_keys = re.findall(
        r'<a class="nav-link(?: active)?" data-(?:view|static)="([^"]+)"',
        original_primary,
    )
    assert existing_keys == [key for key, _, _ in DISCOVER_LINKS], (
        'Unexpected Discover primary links: ' + repr(existing_keys)
    )
    secondary = sync_discover_secondary(secondary)
    assert 'data-view="playbooks"' not in secondary, 'Playbooks must appear only once'
    rail_bottom_end = '</nav><div class="workspace">'
    old_bottom, workspace = after.split(rail_bottom_end, 1)
    assert old_bottom.endswith('</div></div>') and old_bottom.count('class="sidebar-actions"') == 1, (
        'Unexpected Discover rail bottom'
    )
    rail_start = '<nav class="sidebar" id="sidebar" aria-label="AI Updates primary navigation">'
    before_rail = before.split(rail_start, 1)[0]
    normalized = (before_rail + render_desktop_rail(
        "", render_discover_primary(term_count, tech_count), secondary, discover=True
    ) + '<div class="workspace">' + workspace)
    mobile = render_discover_mobile()
    old_button = '<button id="menu-toggle" class="icon-button mobile-only" aria-label="Toggle navigation" aria-controls="sidebar" aria-expanded="false">☰</button>'
    native_pattern = r'<div class="site-mobile-chrome discover-mobile-chrome"[^>]*>.*?</nav></details></div>'
    if old_button in normalized:
        normalized = normalized.replace(old_button, mobile, 1)
    else:
        normalized, count = re.subn(native_pattern, lambda _: mobile, normalized, count=1, flags=re.S)
        assert count == 1, 'Discover native drawer missing during rebuild'
    css_anchor = '<link rel="stylesheet" href="brand.css">'
    if 'href="site-chrome.css"' not in normalized:
        normalized = normalized.replace(css_anchor, css_anchor + '<link rel="stylesheet" href="site-chrome.css"><script src="site-theme.js"></script>', 1)
    assert normalized.count('id="discover-mobile-nav"') == 1
    normalized, count = re.subn(
        r'<footer class="main-footer site-chrome__footer">[\s\S]*?</footer>',
        lambda match: group_editorial_footer(match.group(0)), normalized)
    assert count == 1, 'Discover global footer missing or duplicated'
    normalized, count = re.subn(r'<a class="topbar-status" href="#/sources">.*?</a>',
        lambda _: render_workspace_collection_link("", discover=True), normalized, flags=re.S)
    assert count == 1, 'Missing or duplicated Discover coverage shortcut'
    normalized = ensure_shared_theme_bootstrap(normalized)
    return sync_discover_hash_context(normalized)



def ensure_skip_destination_focusable(html, path=None):
    """Keep script-free skip links keyboard-focusable across page families.

    A fragment scroll alone need not move focus. Preserve the existing
    destination, native link, and page-specific text; never add a duplicate.
    """
    import re
    # Keep native article skips out of the shared rail nested in <main>.
    # This is a build-time change, so it also works without JavaScript.
    article_targets = {
        "about.html": '<header class="hero">',
        "research.html": '<section class="hero">',
        "playbooks.html": '<section class="playbook-hero">',
        "technologies.html": '<section class="tech-hero">',
        "hardware-review.html": '<header>',
    }
    if path in article_targets:
        main = re.search(r'<main\b[^>]*>', html)
        assert main, 'Missing main landmark: ' + path
        marker = article_targets[path]
        if ' id="main"' in main.group(0):
            assert html.count(marker) == 1, 'Ambiguous article target: ' + path
            assert html.index(marker) > html.index('</nav>', main.end()), 'Article precedes shared rail: ' + path
            bare_main = main.group(0).replace(' id="main"', '').replace(' tabindex="-1"', '')
            html = html[:main.start()] + bare_main + html[main.end():]
            html = html.replace(marker, marker[:-1] + ' id="main" tabindex="-1">', 1)
        else:
            assert marker[:-1] + ' id="main" tabindex="-1">' in html, 'Missing native article target: ' + path
    skip = re.search(r'<a\b[^>]*\bclass="skip"[^>]*\bhref="#([^"]+)"', html)
    assert skip, 'Missing native skip link'
    target = re.compile(r'<[a-z][a-z0-9]*\b[^>]*\bid="' + re.escape(skip.group(1)) + r'"[^>]*>', re.I)

    def focusable(match):
        tag = match.group(0)
        return tag if re.search(r'\btabindex=', tag) else tag[:-1] + ' tabindex="-1">'

    result, count = target.subn(focusable, html, count=1)
    assert count == 1, 'Missing skip destination: ' + skip.group(1)
    return result


EDITORIAL_FOOTER_GROUP_PATHS = (
    "demo.html", "research.html", "catalog-review.html",
    "whats-new.html", "playbooks.html", "technologies.html",
    "hardware-review.html", "games.html", "calculators.html",
)


FOOTER_RESOURCE_LABELS = (
    ("about.html", "Editorial policy & coverage"),
    ("index.html#/sources", "Sources & downloads"),
)


def group_editorial_footer(footer):
    """Retain every anchor and caveat, with canonical resource names."""
    import re
    prefix = '<footer class="site-chrome__footer">'
    discover_prefix = '<footer class="main-footer site-chrome__footer">'
    if footer.startswith(discover_prefix):
        prefix = discover_prefix
        if footer.startswith(prefix + '<span>'):
            footer = footer.replace(prefix + '<span>', prefix, 1).replace('</span><a ', ' <a ', 1)
        # Discover retains its native hash route; use the same label source.
        resources = FOOTER_RESOURCE_LABELS + (("#/sources", dict(FOOTER_RESOURCE_LABELS)["index.html#/sources"]),)
    else:
        resources = FOOTER_RESOURCE_LABELS
    # Generated reference landings use relative links; normalize only those
    # exact local destinations, never repository links or contextual caveats.
    for resource_prefix in ("", "../"):
        for url, label in resources:
            link = re.compile(r'(<a href="' + re.escape(resource_prefix + url) + r'">)[^<]*(</a>)')
            footer, count = link.subn(lambda match: match.group(1) + label + match.group(2), footer)
            assert count <= 1, "Duplicate grouped footer resource: " + resource_prefix + url
    note_start = '<span class="site-chrome__footer-note">'
    links_start = '<span class="site-chrome__footer-links">'
    anchor = r'<a\b[^>]*>[^<]*</a>'
    # Contextual links retain their relative order. Standalone footers end
    # with the same policy/evidence pair, in actual DOM and keyboard order.
    # Discover retains its existing guided-demo link between the two.
    def ordered_links(links):
        if prefix == discover_prefix:
            return links
        ranks = {url: i + 1 for i, (url, _) in enumerate(FOOTER_RESOURCE_LABELS)}
        def rank(link):
            match = re.match(r'<a href="(?:\.\./)?([^"]+)"', link)
            return ranks.get(match.group(1), 0) if match else 0
        return sorted(links, key=rank)

    if footer.startswith(prefix + note_start) or footer.startswith(prefix + links_start):
        pattern = (re.escape(prefix) + '(?:' + re.escape(note_start) +
                   r'[^<]+</span> )?' + re.escape(links_start) + '(' + anchor +
                   r'(?: · ' + anchor + r')+)</span></footer>')
        grouped = re.fullmatch(pattern, footer)
        assert grouped, "Unexpected grouped editorial footer"
        start, end = grouped.span(1)
        return footer[:start] + ' · '.join(ordered_links(re.findall(anchor, grouped.group(1)))) + footer[end:]
    assert footer.startswith(prefix) and footer.endswith('</footer>')
    first = footer.index('<a ')
    note = footer[len(prefix):first].strip().rstrip('·').rstrip()
    # Legacy Games had two plain-text paragraphs and a separator span.
    # Fold their full guidance into the same note group used elsewhere.
    if note.startswith('<p>'):
        assert re.fullmatch(r'(?:<p>[^<]+</p>)+', note), "Unexpected footer note markup"
        note = ' '.join(re.findall(r'<p>([^<]+)</p>', note))
    assert '<' not in note
    if note and not note.endswith(('.', '!', '?')):
        note += '.'
    suffix = footer[first:-len('</footer>')].replace('<span> · </span>', ' · ')
    links = re.findall(anchor, suffix)
    assert len(links) >= 2 and not re.sub(anchor, '', suffix).strip(' .·\t\r\n')
    return (prefix + (note_start + note + '</span> ' if note else '') +
            links_start + ' · '.join(ordered_links(links)) + '</span></footer>')


def ensure_footer_resources(html, path):
    """Keep existing footer caveats and links while making resources universal.

    As with the primary navigation, these are static links: a reader without
    JavaScript can reach policy and source coverage from every standalone page.
    Rebuilding an already-normalized page must not duplicate either link.
    """
    import re
    assert path in STANDALONE_NAVS or path == "calculators.html"
    if path == "calculators.html":
        # Migrate the original Calculator footer once, preserving its note
        # and policy destination, then use the canonical global component.
        legacy = re.compile(r'<footer class="main-footer"><span>([^<]+)</span>(<a href="about.html">[^<]+</a>)</footer></main>')
        html, count = legacy.subn(r'</main><footer class="site-chrome__footer">\1 \2</footer>', html)
        assert count <= 1 and re.search(r'</main><footer class="site-chrome__footer">', html), path
    # Games also uses the canonical footer resources. Its generated native
    # workspace deliberately omits the duplicate policy link supplied by the app shell.
    match = re.search(r"<footer\b[^>]*>[\s\S]*?</footer>", html)
    assert match, "Missing standalone footer: " + path
    original_footer = match.group(0)
    footer = original_footer
    # The two editorial and two native directory pages already keep the
    # footer outside <main>. Give them one global footer component,
    # preserving their existing policy links and source-specific caveats.
    if path in ("whats-new.html", "catalog-review.html", "technologies.html", "playbooks.html"):
        if footer.startswith("<footer>"):
            footer = footer.replace("<footer>", '<footer class="site-chrome__footer">', 1)
        else:
            assert footer.startswith('<footer class="site-chrome__footer">'), (
                "Unexpected editorial footer: " + path)
    # One canonical resource label for all native page families, matching
    # their shared navigation and preserving page-specific editorial caveats.
    # Only exact local policy/coverage anchors are changed, not external links.
    footer_labels = FOOTER_RESOURCE_LABELS
    for url, label in footer_labels:
        link = re.compile(r'(<a href="' + re.escape(url) + r'">)[^<]*(</a>)')
        footer, count = link.subn(
            lambda match: match.group(1) + label + match.group(2), footer
        )
        assert count <= 1, "Duplicate footer resource on " + path + ": " + url
    extra = ""
    for url, label in footer_labels:
        if ('href="' + url + '"') not in footer:
            extra += ' · <a href="' + url + '">' + label + "</a>"
    # Keep native editorial notes and resource links as two explicit flex
    # items, not loose separator text nodes that become isolated flex items.
    updated_footer = footer.replace("</footer>", extra + "</footer>", 1)
    if path in EDITORIAL_FOOTER_GROUP_PATHS:
        updated_footer = group_editorial_footer(updated_footer)
    if updated_footer == original_footer:
        return html
    return html[:match.start()] + updated_footer + html[match.end():]



def migrate_legacy_article_landmark(html, path):
    """Place the existing native chrome before the article on two legacy pages.

    Keep the exact shared nav output and content in place; change only the
    landmark boundary. Idempotent on subsequent deterministic rebuilds.
    """
    targets = {
        "demo.html": ("<main>", '<div class="site-mobile-chrome"',
                      '<nav class="site-chrome demo-site-chrome"'),
        "hardware-review.html": ('<main class="review-shell">',
                                 '<div class="hardware-mobile-topbar site-mobile-chrome"',
                                 '<nav class="site-chrome review-nav"'),
    }
    if path not in targets:
        return html
    main_tag, mobile_tag, rail_tag = targets[path]
    assert html.count(main_tag) == html.count(mobile_tag) == html.count(rail_tag) == 1, path
    main_at, mobile_at, rail_at = (html.index(mark) for mark in (main_tag, mobile_tag, rail_tag))
    rail_end = html.index('</nav>', rail_at) + len('</nav>')
    article_at = html.index('<header id="main" tabindex="-1">', rail_end)
    if rail_end < main_at < article_at:
        assert mobile_at < rail_at, path
        return html
    assert main_at < mobile_at < rail_at < rail_end < article_at, path
    assert not html[main_at + len(main_tag):mobile_at].strip(), path
    # Remove the old opening tag and the empty gap before the existing
    # mobile header, then restore the identical opening after the shared rail.
    html = html[:main_at] + html[mobile_at:]
    rail_end -= mobile_at - main_at
    return html[:rail_end] + '\n' + main_tag + html[rail_end:]


def normalize_standalone_chrome(html, path):
    """Replace only the known navigation pair; fail if page markup drifts."""
    import re
    mobile, *rest = STANDALONE_NAVS[path]
    desktop = rest[7]
    start = '<div class="' + ((mobile + " ") if mobile else "") + 'site-mobile-chrome"'
    end = '<nav class="site-chrome ' + desktop + '" aria-label="AI Updates primary navigation">'
    middle = r'(?:<main(?: id="main")?(?: tabindex="-1")?>)?\s*' if path == "research.html" else r'\s*'
    pattern = re.compile(re.escape(start) + r'[^>]*>.*?</div>' + middle +
                         re.escape(end) + r'.*?</nav>', re.S)
    normalized, count = pattern.subn(lambda _: render_standalone_nav(path), html)
    assert count == 1, 'Unexpected shared header structure on ' + path
    # A few older standalone shells still force light-only native controls
    # even when Discover's shared saved theme is dark. Normalize the existing
    # color-scheme hint in the same source of truth as their site chrome.
    # Keep pages without a hint untouched, and make rebuilds idempotent.
    light_only = '<meta name="color-scheme" content="light">'
    dual_scheme = '<meta name="color-scheme" content="light dark">'
    if light_only in normalized:
        assert normalized.count(light_only) == 1, path
        normalized = normalized.replace(light_only, dual_scheme, 1)
    # Native editorial pages with no color-scheme hint still flash light-only
    # browser controls before shared CSS/theme hydration. Reuse the existing
    # two-scheme contract across every standalone page on first paint.
    if dual_scheme not in normalized:
        charset = '<meta charset="utf-8">'
        assert normalized.count(charset) == 1, path
        normalized = normalized.replace(charset, charset + '\n' + dual_scheme, 1)
    assert normalized.count(dual_scheme) == 1, path
    normalized = ensure_shared_theme_bootstrap(normalized)
    return ensure_skip_destination_focusable(migrate_legacy_article_landmark(normalized, path), path)
