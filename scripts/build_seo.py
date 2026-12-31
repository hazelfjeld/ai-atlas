#!/usr/bin/env python3
"""Build crawlable discovery/profile pages, canonical metadata and the sitemap.

No new catalog writer: read only the completed publication and original records.
"""
from html import escape as e
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from xml.etree.ElementTree import Element, SubElement, tostring
from site_seo import absolute, metadata, breadcrumbs, replace_head, technology_path, ORIGIN
from build_term_pages import rows, term_path, external
from site_chrome import render_shared_theme_bootstrap, render_directory_nav, DIRECTORY_MOBILE_CSS, STANDALONE_NAVS, normalize_standalone_chrome, ensure_footer_resources, normalize_discover_sidebar, sync_desktop_rail_icons_css, sync_app_primary_labels_js, ensure_skip_destination_focusable, native_directory_article_skip, render_directory_hero, sync_secondary_navigation_script, sync_native_catalog_counts_script, sync_native_catalog_counts_css, REFERENCE_LANDING_PATHS, REFERENCE_LANDING_HERO_CSS, wrap_reference_shell, render_reference_breadcrumb

ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    'index.html': ('AI Updates — AI Research, Tools & Concepts', 'Explore AI research, 300 technology profiles and 1,345 concepts. Source-linked guides, safety research, practice games and reviewed daily editions.'),
    'whats-new.html': ('AI News & Daily Editions | AI Updates', 'Read the AI Updates edition archive: AI news, research, technology releases, concepts and corrections with actual dates, sources and editorial review.'),
    'research.html': ('AI Safety Research Library | AI Updates', 'Explore 30 indexed AI research papers and 10 safety report records. Search the evidence, distinguish report types, and inspect sources and limitations.'),
    'technologies.html': ('Search AI Tools & Technologies | AI Updates', 'Search and compare 300 AI technology profiles by workload, strengths, runtime and tradeoffs. Explore linked concepts and original sources.'),
    'playbooks.html': ('AI Project Playbooks | AI Updates', 'Explore 20 practical AI project playbooks with suggested technologies, first experiments, validation steps, caveats and linked source material.'),
    'games.html': ('AI Learning Games: Quiz, Match & Flashcards | AI Updates', 'Practice 1,345 machine learning and AI concepts with Quiz, Match and Flashcards. Filter by topic or level, revisit missed answers and follow concept explanations.'),
    'demo.html': ('A Guided Tour of AI Updates', 'Take a guided tour of AI Updates: concept guides, technology comparisons, safety evidence, Quiz and Match, and the reviewed daily edition archive.'),
    'about.html': ('About & Editorial Policy | AI Updates', 'How AI Updates selects, explains and labels AI research, tools and concepts. Read our source policy, review levels, coverage limits and correction process.'),
}



def scriptfree_story_reviewed(row, accepted_ids=()):
    """Retain primary-source review, including receipt-backed checked reports."""
    if row.get('review_status') == 'primary_source_checked':
        return row.get('id') in accepted_ids
    if row.get('review_status', '').startswith('publisher_reviewed_'):
        return True
    return (
        row.get('review_status') == 'publisher_checked_introduced_bill_not_law'
        and row.get('source_url', '').startswith('https://www.govinfo.gov/content/pkg/BILLS-')
        and 'not enacted law' in (row.get('caveat') or '').lower()
    )


def sync_scriptfree_daily_archive(html):
    """Link the three newest *production-verified* immutable daily editions.

    The live reader uses the full integrity-checked edition index. But a
    pending edition can enter that index before public HTTP/browser checks
    finish. The script-free headline preview must not promote that record
    to a certified release merely because it is present in the repository.
    Consult the same publisher receipts used by the release-status checks.
    """
    index = json.loads((ROOT / 'data/daily/index.json').read_text(encoding='utf-8'))
    ledger = json.loads((ROOT / 'data/daily/published-batches.json').read_text(encoding='utf-8'))
    assert index['schema'] == ledger['schema'] == 1
    verified = {receipt['publication_edition'] for receipt in ledger['receipts']
                if receipt.get('production_verified_at') and
                receipt.get('publication_outcome', '').endswith('_verified')}
    latest = {}
    for edition in index['editions']:
        day = edition['date']
        parsed = date.fromisoformat(day)
        assert parsed.isoformat() == day
        revision = edition['revision']
        assert isinstance(revision, int) and revision > 0
        assert edition['path'] == f'data/daily/editions/{day}-v{revision}.json'
        if f'{day}-v{revision}' not in verified:
            continue
        if day not in latest or revision > latest[day]['revision']:
            latest[day] = edition
    # The same release receipt also owns the script-free headline preview.
    # This prevents an older dated headline appearing alongside an already
    # certified newer edition when JavaScript is unavailable.
    news_entries = []
    for entry in sorted(index['editions'], key=lambda row: (row['date'], row['revision']), reverse=True):
        if f'{entry["date"]}-v{entry["revision"]}' not in verified:
            continue
        raw = (ROOT / entry['path']).read_bytes()
        assert len(raw) == entry['bytes'] and sha256(raw).hexdigest() == entry['sha256']
        if json.loads(raw)['news']:
            news_entries.append(entry)
            break
    if news_entries:
        newest_entry = news_entries[0]
        newest_day = newest_entry['date']
        edition_bytes = (ROOT / newest_entry['path']).read_bytes()
        assert len(edition_bytes) == newest_entry['bytes']
        assert sha256(edition_bytes).hexdigest() == newest_entry['sha256']
        edition = json.loads(edition_bytes)
        assert edition['edition_date'] == newest_day
        assert edition['news'], 'Latest certified edition needs actual reviewed reports'
        parsed_day = date.fromisoformat(newest_day)
        display_date = f"{parsed_day.strftime('%B')} {parsed_day.day}, {parsed_day.year}"
        # Cumulative catalog revisions retain news accepted by earlier receipts.
        accepted_ids = {item_id for receipt in ledger['receipts']
                        if receipt.get('production_verified_at') and
                        receipt.get('publication_outcome', '').endswith('_verified')
                        for item_id in receipt.get('accepted_news_ids', [])}
        stories = []
        for row in edition['news'][:3]:
            assert scriptfree_story_reviewed(row, accepted_ids)
            assert row['source_url'].startswith('https://')
            source_date = row.get('publication_date') or 'unreported'
            caveat = row.get('caveat') or 'Primary report reviewed; independent replication not established'
            stories.append(
                '<li><article><h3><a href="' + e(row['source_url'], quote=True) +
                '" rel="noopener noreferrer">' + e(row['title']) + '</a></h3><p>' +
                e(row['summary']) + '</p><small>Source published ' +
                e(source_date) + ' · ' + e(caveat) +
                '</small></article></li>'
            )
        intro = (
            f'<h2>{parsed_day.strftime("%B")} {parsed_day.day} reviewed reports</h2>'
            '<p>Selected headlines from the production-verified ' + display_date +
            f' edition ({len(edition["news"])} reports total). Source dates appear on each story. This curated collection '
            'is not a live news feed, and publisher or author claims are not '
            'independently replicated.</p><ol class="site-static-fallback__stories" '
            'data-edition-date="' + newest_day + '">' + ''.join(stories) + '</ol>'
        )
        # The latest revision for a date can contain only catalog changes.
        # Preserve the exact news-bearing edition as a separate recovery link
        # whenever the three date shortcuts would not include it.
        shortcut_paths = {latest[day]['path'] for day in sorted(latest, reverse=True)[:3]}
        if newest_entry['path'] not in shortcut_paths:
            intro += (f'<p><a href="{newest_entry["path"]}">Read all {len(edition["news"])} '
                      f'reviewed reports (revision {newest_entry["revision"]}, JSON)</a></p>')
        preview_start = html.index('>', html.index(
            '<section class="site-static-fallback" id="scriptfree-daily-archive"')) + 1
        preview_end = html.index(
            '<h3 class="site-static-fallback__archive-title">', preview_start)
        # Match the reader's existing static text escaper and fixture contract.
        # html.escape uses &#x27; for apostrophes; the published native preview
        # consistently encodes them as &#39; (both render identically).
        intro = intro.replace('&#x27;', '&#39;')
        html = html[:preview_start] + intro + html[preview_end:]

    links = []
    for day in sorted(latest, reverse=True)[:3]:
        entry = latest[day]
        path = entry['path']
        data = (ROOT / path).read_bytes()
        assert len(data) == entry['bytes'] and sha256(data).hexdigest() == entry['sha256'], path
        parsed = date.fromisoformat(day)
        label = f"{parsed.strftime('%B')} {parsed.day}, {parsed.year} · reviewed edition JSON"
        links.append(f'<a href="{path}">{label}</a>')

    marker = '<section class="site-static-fallback" id="scriptfree-daily-archive"'
    start = html.index(marker)
    opening = '<div class="site-static-fallback__links">'
    closing = '<a href="about.html">Editorial policy and coverage limitations</a>'
    begin = html.index(opening, start) + len(opening)
    end = html.index(closing, begin)
    assert re.fullmatch(r'(?:<a href="data/daily/editions/[^"]+">[^<]+</a>)*',
                        html[begin:end]), 'Unexpected script-free edition markup'
    return html[:begin] + ''.join(links) + html[end:]


def nav(prefix=''):
    return f'<nav class="term-nav" aria-label="Site navigation"><a href="{prefix}index.html">AI Updates</a><a href="{prefix}whats-new.html">Daily editions</a><a href="{prefix}terms/index.html">Concepts</a><a href="{prefix}technology/index.html">Technologies</a><a href="{prefix}index.html#/games">Games</a><a href="{prefix}about.html">About</a></nav>'


def shell(title, description, path, body, structured=None, *, article_title=None):
    prefix = '../' if '/' in path else ''
    mobile_css = DIRECTORY_MOBILE_CSS if path.startswith('technology/') or path == 'about.html' else ''
    print_nav = ',.directory-mobile-topbar' if path == 'about.html' else ''
    # Detail pages supply their canonical h1 in the shared script-free workspace title.
    desktop_nav = render_directory_nav(prefix, 'Technology profiles', canonical_research=True, mobile_brand=True, native_secondary=True, mobile_secondary=True, page_label=('Technology profiles' if path == 'technology/index.html' else article_title), topbar_title=('Technology profiles' if path == 'technology/index.html' else article_title), rail_bottom=True, first_paint_context=True, current_kind=('page' if path == 'technology/index.html' else 'location'), native_collection=True) if path.startswith('technology/') else (render_directory_nav(prefix, 'About', canonical_research=True, mobile_brand=True, page_label='About', topbar_title='About', native_secondary=True, mobile_secondary=True, rail_bottom=True, first_paint_context=True, native_collection=True) if path == 'about.html' else nav(prefix))
    chrome_css = f'<link rel="stylesheet" href="{prefix}site-chrome.css">\n' if path == 'about.html' or path.startswith('technology/') else ''
    theme_script = f'<script src="{prefix}site-theme.js"></script>' if path == 'about.html' or path.startswith('technology/') else ''
    if theme_script:
        theme_script = render_shared_theme_bootstrap(prefix)
    # About reuses the same Discover hero component. Keep legacy detail-page
    # typography unchanged for the 303 existing technology profiles.
    heading_rule = '' if path in ('about.html', 'technology/index.html') else '.term-shell h1{font:400 clamp(34px,6vw,58px)/1.12 Georgia,serif;letter-spacing:-.04em}'
    eyebrow_rule = '' if path in ('about.html', 'technology/index.html') else '.term-shell .hero .eyebrow{font:600 11px/1.6 system-ui,sans-serif}'
    body, main_id = native_directory_article_skip(body, path)
    landing_css = REFERENCE_LANDING_HERO_CSS if path in REFERENCE_LANDING_PATHS else ''
    footer = f'<footer>AI Updates is a curated learning and research project. Imported evidence labels are preserved. <a href="{prefix}about.html">Editorial policy & coverage</a> · <a href="{prefix}index.html#/sources">Source registers & downloads</a></footer>'
    article = wrap_reference_shell(desktop_nav, body + footer, path, main_id)
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{metadata(title, description, path, structured)}
<link rel="stylesheet" href="{prefix}checkpoint.css"><link rel="stylesheet" href="{prefix}brand.css">
<style>.term-shell{{max-width:1000px;margin:auto;padding:32px 24px 70px}}.term-nav{{display:flex;flex-wrap:wrap;gap:18px;font-size:13px}}{heading_rule}.term-shell h2{{font-size:22px}}.term-shell p,.term-shell li{{font-size:15px;line-height:1.8}}.term-shell .hero{{margin:38px 0 24px}}{eyebrow_rule}.term-shell .lead{{margin-top:18px}}{mobile_css}{landing_css}@media print{{.term-nav{print_nav},.skip{{display:none}}.term-shell{{padding:0}}}}</style>
{chrome_css}{theme_script}</head><body><a class="skip" href="#main">Skip to content</a>{article}</body></html>'''


def main():
    # Persist one icon set derived from Discover into the shared desktop rail.
    chrome_css = ROOT / 'site-chrome.css'
    previous_css = chrome_css.read_text(encoding='utf-8')
    synced_css = sync_desktop_rail_icons_css(previous_css)
    if previous_css != synced_css:
        chrome_css.write_text(synced_css, encoding='utf-8')
    # Keep hydrated Discover hash-route titles aligned with the same native rail.
    app_path = ROOT / 'app.js'
    previous_app = app_path.read_text(encoding='utf-8')
    synced_app = sync_app_primary_labels_js(previous_app)
    if synced_app != previous_app:
        app_path.write_text(synced_app, encoding='utf-8')
    terms, techs = rows('terms'), rows('technologies')
    # Build the native rail from the same definitions used by Discover.
    theme_path = ROOT / 'site-theme.js'
    theme = theme_path.read_text(encoding='utf-8')
    synced_theme = sync_secondary_navigation_script(theme)
    catalog_counts = (len(terms), len(techs), len(rows("alerts")), len(rows("papers")))
    synced_theme = sync_native_catalog_counts_script(synced_theme, *catalog_counts)
    counted_css = sync_native_catalog_counts_css(synced_css, *catalog_counts)
    if counted_css != synced_css:
        chrome_css.write_text(counted_css, encoding='utf-8')
    if synced_theme != theme:
        theme_path.write_text(synced_theme, encoding='utf-8')
    new_count = len(techs) - 300
    assert new_count >= 0
    PAGES['index.html'] = (PAGES['index.html'][0], PAGES['index.html'][1].replace('300 technology profiles', f'{len(techs)} technology profiles').replace('1,345 concepts', f'{len(terms):,} concepts'))
    PAGES['games.html'] = (PAGES['games.html'][0], PAGES['games.html'][1].replace('1,345 machine learning', f'{len(terms):,} machine learning'))
    PAGES['technologies.html'] = (PAGES['technologies.html'][0], PAGES['technologies.html'][1].replace('300 AI technology profiles', f'{len(techs)} AI technology profiles'))
    by_term = {r['id']: r for r in terms}
    by_tech = {r['id']: r for r in techs}
    release_path = ROOT / 'content/technology-release-updates.json'
    release_bytes = release_path.read_bytes()
    from hashlib import sha256
    assert len(release_bytes) == 13339 and sha256(release_bytes).hexdigest() == '891947f359d0d9100b06718cfeb77ea058efcaf9082090bc3ba7d20d653e71d1', 'Release evidence digest mismatch'
    review_data = json.loads(release_bytes)
    assert review_data['schema'] == 1
    release_updates = review_data['updates']
    assert all(key in by_tech for key in release_updates), 'Release update references missing catalog profile'
    out = ROOT / 'technology'
    out.mkdir(exist_ok=True)
    profile_paths = []
    for r in techs:
        path = technology_path(r)
        profile_paths.append(path)
        origin = ('Added after the original November 1 snapshot; not a new product launch or independent benchmark replication.' if int(r['id'][5:]) > 300 else 'This profile preserves the prepared catalog’s original descriptions. Advantages depend on the workload; comparisons are editorial, not benchmark results.')
        body = render_reference_breadcrumb('Technologies', r['name']) + f'<header class="hero"><p class="eyebrow">TECHNOLOGY PROFILE · {e(r["id"])}</p><h1>{e(r["name"])}</h1><p class="lead">{e(r["what"])}</p></header><p class="notice">{e(r["evidence_status"])}. {e(origin)}</p>'
        fields = [('Where it has an edge', 'edge'), ('Best-fit problems', 'best_for'), ('Tradeoffs & cautions', 'watch_out'), ('What to test before choosing', 'test_before_choice'), ('Runtime & hardware', 'runtime'), ('Access & licensing', 'access'), ('Execution', 'execution'), ('Lifecycle', 'lifecycle'), ('Comparison basis', 'comparison_basis'), ('Original notes', 'notes')]
        for title, key in fields:
            if r.get(key):
                body += f'<section class="profile-section"><h2>{e(title)}</h2><p>{e(r[key])}</p></section>'
        for update in release_updates.get(r['id'], []):
            body += '<section class="profile-section"><h2>Reviewed release update · ' + e(update['version']) + '</h2><p>' + e(update['summary']) + '</p><p><strong>Compatibility:</strong> ' + e(update['compatibility']) + '</p><p><strong>Publication status:</strong> ' + e(update['status_note']) + '</p><p><strong>Evidence limitation:</strong> ' + e(update['caveat']) + '</p><p><strong>Source published:</strong> ' + e(update['published_at']) + ' · <strong>Reviewed:</strong> ' + e(update['reviewed_on']) + '</p><p>' + external(update['source_url'], 'First-party implementation documentation' if update.get('publication_kind') == 'implementation_documentation' else 'First-party release notes') + (' · ' + external(update['upstream_source_url'], 'Upstream model card') if update.get('upstream_source_url') else '') + '</p></section>'
        body += '<section class="profile-section"><h2>Connected concepts</h2><ul>' + ''.join(f'<li><a href="../{term_path(by_term[i])}">{e(by_term[i]["term"])}</a></li>' for i in r['concept_ids']) + '</ul></section>'
        body += '<section class="profile-section"><h2>Alternatives to investigate</h2><p>' + e(' · '.join(r['alternatives']) or 'None recorded') + '</p><ul>' + ''.join(f'<li><a href="{Path(technology_path(by_tech[i])).name}">{e(by_tech[i]["name"])}</a></li>' for i in r['alternative_ids']) + '</ul></section>'
        # Preserve the original reference and expose the other reviewed primary sources.
        # The same source-first pattern is already used by expanded concept guides.
        source_links = [(r['source_url'], r['name'] + ' — original reference')]
        seen_source_urls = {r['source_url']}
        for source in r.get('primary_sources', []):
            url = source['url']
            if url not in seen_source_urls:
                source_links.append((url, source['title']))
                seen_source_urls.add(url)
        body += '<section class="profile-section"><h2>Original source</h2><p>' + external(*source_links[0]) + '</p>'
        if len(source_links) > 1:
            body += '<ul>' + ''.join('<li>' + external(url, title) + '</li>' for url, title in source_links[1:]) + '</ul>'
        body += '</section>'
        body += f'<p><a href="../index.html#/technologies?record={r["id"]}">Compare, save or annotate this profile in the workspace →</a></p>'
        data = [{'@context': 'https://schema.org', '@type': 'WebPage', 'name': r['name'] + ' technology profile', 'description': r['what'], 'url': absolute(path), 'isPartOf': {'@type': 'WebSite', 'name': 'AI Updates', 'url': ORIGIN + '/'}, 'about': {'@type': 'Thing', 'name': r['name']}}, breadcrumbs([('AI Updates','index.html'), ('Technologies','technology/index.html'), (r['name'],path)])]
        description = (r['name'] + ': ' + r['what'] + ' Explore uses, tradeoffs and linked concepts.')[:170]
        (ROOT / path).write_bytes(shell(r['name'] + ' — Uses & Tradeoffs | AI Updates', description, path, body, data, article_title=r['name']).encode())
    body = render_directory_hero('THE TECHNOLOGY FIELD GUIDE', 'Tools, with context.', f'{len(techs)} AI technology profiles. Explore what each does, where it fits, its tradeoffs and the ideas behind it.', lead=True) + '<p class="notice">The original 300 profiles are preserved; added profiles are separately source-reviewed, not independently benchmarked. <a href="../technologies.html">Open searchable technology filters →</a></p><div class="reference-grid">' + ''.join(f'<a href="{Path(technology_path(r)).name}">{e(r["name"])}</a>' for r in sorted(techs,key=lambda r:r['name'].casefold())) + '</div>'
    (out / 'index.html').write_bytes(shell(f'AI Technology Directory: {len(techs)} Profiles | AI Updates', f'Browse {len(techs)} profiles: 300 preserved originals plus {new_count} source-reviewed addition(s), with context and limitations.', 'technology/index.html', body).encode())
    about = '''<header class="hero"><div class="discover-heading"><div><p class="eyebrow">ABOUT AI UPDATES</p><h1>The frontier, in context.</h1></div></div><p class="lead">AI is easier to understand when the explanation comes with its evidence, connections and limits.</p></header>
<section class="profile-section"><h2>A place to learn, investigate and build.</h2><p>AI Updates brings together an AI concept dictionary, technology field guide, research library, safety observatory and practical project playbooks. It began as Atlas; the original catalog, permanent IDs, citations and downloadable workbooks are retained.</p><p>The prepared November 1, 2026 snapshot contains 1,345 concepts, 300 technologies, 30 papers, 10 safety report records and 20 playbooks. Sixteen concept guides have expanded editorial explanations. The other references clearly mark their detailed expansion as pending.</p></section>
<section class="profile-section"><h2>Sources first. Claims in context.</h2><p>Source links and review labels stay with the records. “Primary report reviewed” means the report was read; it does not mean its findings were independently reproduced. A metadata-only entry is not a full methods review. Tool comparisons describe possible problem fit and are not experimental rankings.</p><p>Incident reports, controlled evaluations, misuse reports and mitigation updates are distinguished. Ten report records do not necessarily represent ten distinct incidents. Examples in educational guides are illustrative.</p></section>
<section class="profile-section"><h2>What appears in the daily edition?</h2><p>Reviewed editions can include AI news, technologies, terms, site updates and corrections. They retain their actual edition dates, publication times, collection windows, source coverage and failed-source status. “New to AI Updates” does not mean newly invented or newly released.</p><p>Reviewed daily editions are available in the dated archive. If a new day's edition has not been published, the archive shows the latest verified edition under its actual date rather than relabeling older reporting as today. Featured Discover guides remain evergreen educational selections. The website does not run a continuous crawler.</p><p><a href="whats-new.html">Read the edition archive →</a></p></section>
<section class="profile-section"><h2>Continue the conversation.</h2><p>Looking for a place to discuss AI Updates stories, AI research, models, tools, concepts and AI safety? <a href="https://discord.gg/mvRJjgdM4R" rel="noopener noreferrer">Join the AI Updates Discord discussion</a>. This opens a third-party community; availability and moderation rules are managed on Discord.</p></section>
<section class="profile-section"><h2>Corrections and limitations</h2><p>Coverage is curated, incomplete and may become outdated. Imported review labels do not constitute a new audit. External sources can change. Corrected daily editions are published as new immutable revisions with change notes, preserving the earlier edition.</p><p>To report a factual issue or broken source, <a href="https://github.com/hazelfjeld/ai-atlas/issues" rel="noopener noreferrer">open an issue in the source repository</a> with the record ID, disputed claim and supporting primary material.</p></section>
<section class="profile-section"><h2>Your notebook stays in your browser.</h2><p>AI Updates has no account backend, advertising tracker or paid news API. Bookmarks and notes are browser-local on this domain; export a backup to move them between devices or addresses. On shared GitHack origins, the notebook is session-only.</p><p><a href="index.html#/sources">Inspect source registers, coverage and original downloads →</a></p></section>'''
    guide_count = len(json.loads((ROOT / 'content/term-guides.json').read_bytes()))
    about = about.replace('Sixteen concept guides', str(guide_count) + ' concept guides')
    about = about.replace('The other references clearly mark their detailed expansion as pending.', f'The other references clearly mark their detailed expansion as pending. {new_count} technology profile(s) were source-reviewed and added after the original snapshot.')
    demo = ROOT / 'demo.html'
    demo_text = demo.read_text(encoding='utf-8')
    demo_text = re.sub(r'only \d+ guides are expanded', 'only ' + str(guide_count) + ' guides are expanded', demo_text)
    demo_text = re.sub(r'\d+ now have expanded explanations', str(guide_count) + ' now have expanded explanations', demo_text)
    demo_text = re.sub(r'[\d,]+ concepts(?=, \d+ technology profiles| have stable pages| have reference pages)', f'{len(terms):,} concepts', demo_text)
    demo_text = re.sub(r'(?<=concepts, )\d+(?= technology profiles,)', str(len(techs)), demo_text)
    demo.write_bytes(demo_text.encode())
    research = ROOT / 'research.html'
    research_text = research.read_text(encoding='utf-8')
    research.write_bytes(re.sub(r'includes all \d+ technologies and [\d,]+ concepts', f'includes all {len(techs)} technologies and {len(terms):,} concepts', research_text).encode())
    (ROOT / 'about.html').write_bytes(ensure_skip_destination_focusable(shell(*PAGES['about.html'], 'about.html', about), 'about.html').encode())
    calculator = ROOT / 'calculators.html'
    page = calculator.read_text(encoding='utf-8')
    chrome = render_directory_nav("", None, mobile_brand=True, native_secondary=True, mobile_secondary=True,
        page_label="Calculators", topbar_title="Calculators", rail_bottom=True, first_paint_context=True,
        native_collection=True, canonical_research=True)
    page, count = re.subn(r'<!-- calculator-chrome:start -->.*?<!-- calculator-chrome:end -->',
        lambda _: '<!-- calculator-chrome:start -->' + chrome + '<!-- calculator-chrome:end -->', page, flags=re.S)
    assert count == 1
    calculator.write_bytes(ensure_footer_resources(page, "calculators.html").encode())
    # Normalize existing page headers from the shared site-chrome component.
    for route in STANDALONE_NAVS:
        page = ROOT / route
        html = ensure_footer_resources(normalize_standalone_chrome(page.read_text(encoding="utf-8"), route), route)
        if route == 'whats-new.html':
            html = sync_scriptfree_daily_archive(html)
        page.write_bytes(html.encode())
    # Same view code on the server and in the browser: no crawler-only alternative.
    rendered = subprocess.check_output(['node', str(ROOT / 'scripts/render_discovery.cjs')], cwd=ROOT).decode('utf-8')
    index = normalize_discover_sidebar((ROOT / 'index.html').read_text(encoding='utf-8'), len(terms), len(techs))
    index = re.sub(r'Explore all [\d,]+ existing concepts', f'Explore all {len(terms):,} existing concepts', index)
    index, tech_notice_count = re.subn(r'Browse [\d,]+ existing profiles and their linked references without JavaScript', f'Browse {len(techs):,} existing profiles and their linked references without JavaScript', index)
    assert tech_notice_count == 1, 'Missing or duplicate native technology count notice'
    index, count = re.subn(r'<!-- discovery:start -->.*?<!-- discovery:end -->', lambda _: '<!-- discovery:start -->' + rendered + '<!-- discovery:end -->', index, flags=re.S)
    assert count == 1
    (ROOT / 'index.html').write_bytes(index.encode())
    for path, (title, description) in PAGES.items():
        data = None
        if path == 'index.html':
            data = [{'@context':'https://schema.org', '@type':'WebSite', '@id':ORIGIN+'/#website', 'name':'AI Updates', 'alternateName':'Atlas', 'url':ORIGIN+'/', 'description':description, 'inLanguage':'en'}, {'@context':'https://schema.org','@type':'Organization','@id':ORIGIN+'/#publisher','name':'AI Updates','url':ORIGIN+'/','logo':ORIGIN+'/favicon.svg','sameAs':['https://github.com/hazelfjeld/ai-atlas']}]
        p = ROOT / path
        p.write_bytes(replace_head(p.read_text(encoding='utf-8'), metadata(title, description, path, data)).encode())
    paths = ['index.html', 'calculators.html', 'catalog-review.html', 'hardware-review.html', 'terms/index.html', 'technology/index.html', *[p for p in PAGES if p != 'index.html'], *[term_path(r) for r in terms], *profile_paths]
    urlset = Element('urlset', {'xmlns':'http://www.sitemaps.org/schemas/sitemap/0.9'})
    for path in sorted(set(paths)):
        SubElement(SubElement(urlset, 'url'), 'loc').text = absolute(path)
    (ROOT / 'sitemap.xml').write_bytes(b'<?xml version="1.0" encoding="UTF-8"?>\n' + tostring(urlset, encoding='utf-8') + b'\n')
    (ROOT / 'robots.txt').write_bytes(f'User-agent: *\nAllow: /\n\nSitemap: {ORIGIN}/sitemap.xml\n'.encode())
    print(json.dumps({'technology_profiles':len(profile_paths), 'sitemap_urls':len(set(paths)), 'brand':'AI Updates'}))


if __name__ == '__main__':
    main()
