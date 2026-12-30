#!/usr/bin/env python3
"""Validate Atlas's incremental publication and optionally compare GitHack bytes."""
from __future__ import annotations
import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import os
import gzip
from functools import lru_cache
import sqlite3
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor
import urllib.parse
import urllib.request
import urllib.error
import time
from http.client import IncompleteRead, RemoteDisconnected

ROOT = Path(__file__).resolve().parents[1]
BASE_KINDS = ('papers', 'alerts')


def read_batch(item: dict, kind: str, ids: set[str], paths: set[str]) -> list[dict]:
    path = item['path']
    shard = r'(?:[0-9]{2}|[1-9][0-9]{2,})' if kind == 'terms' else r'[0-9]{2}'
    assert re.fullmatch(rf'data/{kind}-{shard}\.json', path), path
    assert path not in paths, f'Duplicate path: {path}'
    assert item['kind'] == kind, f'Unexpected catalog kind: {path}'
    paths.add(path)
    blob = (ROOT / path).read_bytes()
    assert len(blob) == item['bytes'], f'Byte count mismatch: {path}'
    assert hashlib.sha256(blob).hexdigest() == item['sha256'], f'Checksum mismatch: {path}'
    records = json.loads(blob)
    assert isinstance(records, list) and len(records) == item['count'], path
    for record in records:
        assert isinstance(record, dict) and isinstance(record.get('id'), str), path
        assert record['id'] not in ids, f'Duplicate ID: {record["id"]}'
        ids.add(record['id'])
        if kind == 'playbooks':
            assert re.fullmatch(r'PB-[0-9]{2}', record['id']), path
            for key in ('title', 'problem', 'rationale', 'first_step', 'validation', 'caveat', 'status'):
                assert isinstance(record.get(key), str) and record[key], f'{path}: {key}'
            for key in ('tags', 'technologies', 'technology_ids'):
                assert isinstance(record.get(key), list), f'{path}: {key}'
            assert len(record['technologies']) == len(record['technology_ids']), path
            assert all(isinstance(t, str) and t for t in record['technologies']), path
            assert all(re.fullmatch(r'TECH-[0-9]{4}', t) for t in record['technology_ids']), path
        elif kind == 'terms':
            assert re.fullmatch(r'MLD-[0-9]{4}', record['id']), path
            for key in ('term', 'definition', 'topic', 'example', 'caveat', 'reference_url'):
                assert isinstance(record.get(key), str) and record[key], f'{path}: {key}'
            for key in ('aliases', 'related_ids', 'source_ids'):
                assert isinstance(record.get(key), list), f'{path}: {key}'
        elif kind == 'technologies':
            assert re.fullmatch(r'TECH-[0-9]{4}', record['id']), path
            for key in ('name', 'what', 'edge', 'best_for', 'watch_out', 'source_url', 'evidence_status'):
                assert isinstance(record.get(key), str) and record[key], f'{path}: {key}'
            for key in ('concept_ids', 'alternative_ids'):
                assert isinstance(record.get(key), list), f'{path}: {key}'
        else:
            for key in ('title', 'summary', 'caveat', 'source_url', 'review_status'):
                assert isinstance(record.get(key), str) and record[key], f'{path}: {key}'
            assert isinstance(record.get('tags'), list), path
            assert urllib.parse.urlparse(record['source_url']).scheme == 'https', path
    return records


def validate_daily_publication() -> dict:
    """Validate the separate, immutable daily archive without asserting any news exists."""
    from datetime import date, datetime
    index_path = ROOT / 'data/daily/index.json'
    ledger_path = ROOT / 'data/daily/published-batches.json'
    index = json.loads(index_path.read_text(encoding='utf-8'))
    ledger = json.loads(ledger_path.read_text(encoding='utf-8'))
    assert index.get('schema') == ledger.get('schema') == 1, 'Daily schema mismatch'
    assert index.get('timezone') == ledger.get('timezone') == 'America/Chicago', 'Daily timezone mismatch'
    assert isinstance(index.get('editions'), list), 'Missing archive editions'
    assert isinstance(ledger.get('receipts'), list), 'Missing publisher receipts'
    receipts = [r.get('batch_id') for r in ledger['receipts']]
    assert len(receipts) == len(set(receipts)), 'Duplicate daily batch receipt'
    entries = set()
    for item in index['editions']:
        day = item['date']
        date.fromisoformat(day)
        assert isinstance(item.get('revision'), int) and item['revision'] >= 1, item
        path = item['path']
        assert re.fullmatch(r'data/daily/editions/\d{4}-\d{2}-\d{2}-v[1-9]\d*\.json', path), path
        assert path == f'data/daily/editions/{day}-v{item["revision"]}.json', path
        assert (day, item['revision']) not in entries, 'Duplicate daily edition'
        entries.add((day, item['revision']))
        blob = (ROOT / path).read_bytes()
        assert len(blob) == item['bytes'] and hashlib.sha256(blob).hexdigest() == item['sha256'], path
        edition = json.loads(blob)
        assert edition['schema'] == 1 and edition['timezone'] == 'America/Chicago'
        assert edition['edition_date'] == day
        assert edition['coverage']['status'] in ('complete', 'partial', 'failed'), path
        assert isinstance(edition['tldr'], list) and 1 <= len(edition['tldr']) <= 3, path
        for kind in ('news', 'technologies', 'terms', 'site_changes', 'corrections'):
            assert isinstance(edition[kind], list), path
            ids = [row['id'] for row in edition[kind]]
            assert len(ids) == len(set(ids)), f'Duplicate {kind} item in {path}'
            for row in edition[kind]:
                assert isinstance(row['title'], str) and row['title'], path
                assert isinstance(row['summary'], str) and row['summary'], path
                assert isinstance(row['review_status'], str) and row['review_status'], path
                if row.get('source_url'):
                    url = urllib.parse.urlparse(row['source_url'])
                    assert url.scheme == 'https' and url.netloc and not url.username, row['source_url']
                if row.get('catalog_path'):
                    target = urllib.parse.urlsplit(row['catalog_path'])
                    assert not target.scheme and not target.netloc, row['catalog_path']
                    assert (ROOT / target.path).is_file(), row['catalog_path']
        datetime.fromisoformat(item['published_at'].replace('Z', '+00:00'))
    for name in ('whats-new.html', 'whats-new.js', 'daily-core.js'):
        assert (ROOT / name).stat().st_size > 100, name
    assert 'data-static="daily" href="whats-new.html"' in (ROOT / 'index.html').read_text(encoding='utf-8'), 'Daily homepage link missing from first paint'
    return {'archive_editions': len(index['editions']), 'published_batch_receipts': len(receipts)}


def validate_catalog_additions(manifest, catalogs, counts):
    """Account for append-only additions without changing the legacy export."""
    additions = {}
    for kind, prefix in (('technologies', 'TECH'), ('terms', 'MLD')):
        entries = manifest.get('catalog_additions', {}).get(kind, [])
        added_ids = {entry['id'] for entry in entries}
        assert len(added_ids) == len(entries), f'Duplicate {kind} additions'
        original_count = manifest['prepared_counts'][kind]
        actual_ids = {row['id'] for row in catalogs[kind]}
        originals = {f'{prefix}-{n:04d}' for n in range(1, original_count + 1)}
        assert originals <= actual_ids, f'Original {kind} baseline lost'
        assert counts[kind] == len(actual_ids), f'Wrong {kind} count'
        assert actual_ids - originals == added_ids, f'Untracked or baseline {kind} additions'
        assert all(entry.get('source_proposal_id') and entry.get('source_checked_on') for entry in entries), f'Missing {kind} provenance'
        assert len({entry['source_proposal_id'] for entry in entries}) == len(entries), f'Duplicate {kind} proposals'
        additions[kind] = added_ids
    return additions


def validate() -> dict:
    manifest = json.loads((ROOT / 'publication.json').read_text(encoding='utf-8'))
    assert manifest['schema'] == 1, 'Unsupported schema'
    assert manifest['automatic_refresh_active'] is False, 'Do not claim a live collector'
    counts = collections.Counter()
    ids: set[str] = set()
    paths: set[str] = set()
    assert isinstance(manifest.get('files'), list), 'Missing research catalog'
    for item in manifest['files']:
        kind = item['kind']
        assert kind in BASE_KINDS, f'Unexpected kind in main catalog: {kind}'
        counts[kind] += len(read_batch(item, kind, ids, paths))
    for kind in BASE_KINDS:
        assert counts[kind] == manifest['published_counts'][kind], f'Wrong count: {kind}'
    extensions = manifest.get('extensions', {})
    assert isinstance(extensions, dict), 'Invalid extension catalog'
    playbook_files = extensions.get('playbooks', [])
    assert isinstance(playbook_files, list), 'Invalid playbook extension'
    for item in playbook_files:
        counts['playbooks'] += len(read_batch(item, 'playbooks', ids, paths))
    assert counts['playbooks'] == manifest['published_counts']['playbooks'], 'Wrong playbook count'
    catalogs = {}
    for kind in ('technologies', 'terms'):
        catalogs[kind] = [r for item in extensions.get(kind, []) for r in read_batch(item, kind, ids, paths)]
        counts[kind] = len(catalogs[kind])
        assert counts[kind] == manifest['published_counts'][kind], f'Wrong {kind} count'
    for file in manifest.get('support_files', []):
        assert re.fullmatch(r'(data|downloads)/[A-Za-z0-9_.-]+', file['path']), file['path']
        blob = (ROOT / file['path']).read_bytes()
        assert len(blob) == file['bytes'] and hashlib.sha256(blob).hexdigest() == file['sha256'], file['path']
    for item in manifest.get('legacy_imports', []):
        blob = (ROOT / item['path']).read_bytes()
        expanded = gzip.decompress(blob)
        assert len(expanded) == item['expanded_bytes'] and hashlib.sha256(expanded).hexdigest() == item['expanded_sha256']
        originals = {r['id']: r for r in catalogs['technologies']}
        assert all(originals[r['id']] == r for r in json.loads(expanded)), 'Concurrent import differs from original catalog'
    added_ids = validate_catalog_additions(manifest, catalogs, counts)
    if counts['terms']:
        term_ids = {r['id'] for r in catalogs['terms']}
        tech_ids = {r['id'] for r in catalogs['technologies']}
        for r in catalogs['terms']:
            assert set(r['related_ids']) <= term_ids, r['id']
        for r in catalogs['technologies']:
            assert set(r['concept_ids']) <= term_ids and set(r['alternative_ids']) <= tech_ids, r['id']
        for item in playbook_files:
            for r in json.loads((ROOT / item['path']).read_bytes()):
                assert set(r['technology_ids']) <= tech_ids, r['id']
        with sqlite3.connect('file:' + (ROOT / 'downloads/atlas_catalog.sqlite').as_posix() + '?mode=ro', uri=True) as db:
            assert db.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
            assert not db.execute('PRAGMA foreign_key_check').fetchall()
            assert db.execute('SELECT count(*) FROM records').fetchone()[0] == sum(counts.values()) - sum(len(ids) for ids in added_ids.values()), 'Original SQLite export must remain intact'
            for kind, rows in catalogs.items():
                for r in rows:
                    if r['id'] in added_ids[kind]:
                        continue  # New records use separate checksummed chunks; legacy SQLite stays unchanged.
                    assert json.loads(db.execute('SELECT record_json FROM records WHERE id=?', (r['id'],)).fetchone()[0]) == r, r['id']
    overlay_blob = (ROOT / 'content/technology-release-updates.json').read_bytes()
    assert len(overlay_blob) == 13339 and hashlib.sha256(overlay_blob).hexdigest() == '891947f359d0d9100b06718cfeb77ea058efcaf9082090bc3ba7d20d653e71d1', 'Technology release annotations failed byte integrity checks'
    overlay = json.loads(overlay_blob)
    assert overlay['schema'] == 1 and isinstance(overlay['updates'], dict)
    assert set(overlay['updates']) <= {r['id'] for r in catalogs['technologies']}, 'Release update links to nonexistent technology'
    for technology_id, updates in overlay['updates'].items():
        assert isinstance(updates, list), technology_id
        version_ids = set()
        for update in updates:
            for field in ('version', 'published_at', 'reviewed_on', 'summary', 'compatibility', 'status_note', 'caveat', 'source_url', 'evidence_level'):
                assert isinstance(update.get(field), str) and update[field], f'{technology_id}: missing {field}'
            assert update['version'] not in version_ids, f'{technology_id}: duplicate release'
            version_ids.add(update['version'])
            url = urllib.parse.urlsplit(update['source_url'])
            assert url.scheme == 'https' and url.netloc and not url.username and not url.password
            if update.get('upstream_source_url'):
                upstream = urllib.parse.urlsplit(update['upstream_source_url'])
                assert upstream.scheme == 'https' and upstream.netloc and not upstream.username and not upstream.password
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    assert 'app.css' in html and 'catalog-loader.js' in html and 'app.js' in html, 'Workspace entry point missing'
    for path in ('app.css', 'app.js', 'core.js', 'catalog-loader.js'):
        assert (ROOT / path).stat().st_size > 100, path
    if counts['playbooks']:
        page = (ROOT / 'playbooks.html').read_text(encoding='utf-8')
        assert 'playbooks.js' in page and 'checkpoint.css' in page, 'Missing playbook assets'
        assert (ROOT / 'playbooks.js').stat().st_size > 100, 'Missing playbook loader'
    report = {'catalog_checks': 'passed', 'counts': dict(counts), 'files': len(paths), 'automatic_refresh_active': False}
    if manifest.get('encyclopedia'):
        pages = json.loads((ROOT / 'terms/manifest.json').read_bytes())
        assert len(pages) == counts['terms'] == manifest['encyclopedia']['linked_term_count']
        assert set(pages) == {r['id'] for r in catalogs['terms']}
        for item in pages.values():
            assert re.fullmatch(r'terms/MLD-[0-9]{4}-[a-z0-9-]+\.html', item['path'])
            assert hashlib.sha256((ROOT / item['path']).read_bytes()).hexdigest() == item['sha256'], item['path']
        assert sum(p['expanded'] for p in pages.values()) == manifest['encyclopedia']['detailed_page_count']
        report['term_pages'] = len(pages)
        report['expanded_guides'] = sum(p['expanded'] for p in pages.values())
    report['daily'] = validate_daily_publication()
    report['internal_links_checked'] = validate_links()
    return report


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.ids = [], set()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'id' in values:
            assert values['id'] not in self.ids, 'Duplicate HTML ID: ' + values['id']
            self.ids.add(values['id'])
        for key in ('href', 'src'):
            if key in values:
                self.links.append(values[key])


def validate_links():
    parsed = {}
    for path in [*ROOT.glob('*.html'), *ROOT.glob('terms/*.html'), *ROOT.glob('technology/*.html')]:
        page = Links()
        page.feed(path.read_text(encoding='utf-8'))
        parsed[path.absolute()] = page
    checked = 0
    routes = {'papers', 'alerts', 'coverage', 'overview', 'technologies', 'dictionary', 'safety', 'playbooks', 'games', 'compare', 'saved', 'sources', 'search', 'queue', 'terms'}
    @lru_cache(maxsize=None)
    def local_target(parent, relative):
        target = Path(os.path.abspath(parent / urllib.parse.unquote(relative)))
        assert target.is_relative_to(ROOT), target
        assert target.is_file(), f'Missing local destination: {target}'
        return target
    for path, page in parsed.items():
        for link in page.links:
            u = urllib.parse.urlsplit(link)
            assert u.scheme in ('', 'http', 'https', 'data'), (path, link)
            if u.scheme or u.netloc:
                continue
            target = local_target(path.parent, u.path) if u.path else path
            if u.fragment and target in parsed:
                route = u.fragment.lstrip('/').split('?')[0]
                assert u.fragment in parsed[target].ids or route in routes, f'Broken anchor: {path.name}: {link}'
            checked += 1
    return checked


def read_remote_response(request, byte_limit, *, attempts=3, pause=time.sleep, opener=None):
    """Retry only transient GitHack transport failures, even during response reads.

    All bytes, MIME and status still undergo their original strict checks.
    HTTP errors and exhausted retries fail closed.
    """
    assert attempts >= 1 and byte_limit > 0
    opener = opener or urllib.request.urlopen
    for attempt in range(attempts):
        try:
            with opener(request, timeout=25) as response:
                return response.status, response.read(byte_limit), response.headers.get_content_type()
        except urllib.error.HTTPError:
            raise
        except (urllib.error.URLError, RemoteDisconnected, IncompleteRead, ConnectionError, TimeoutError) as error:
            if attempt + 1 == attempts:
                raise
            print(f'Transient remote read for {request.full_url}: {type(error).__name__}; '
                  f'retrying {attempt + 1}/{attempts}', flush=True)
            pause(0.5 * (attempt + 1))


def check_remote(base: str, manifest: dict) -> dict:
    parsed = urllib.parse.urlparse(base)
    assert parsed.scheme == 'https' and parsed.hostname in ('raw.githack.com', 'rawcdn.githack.com'), 'Unsupported host'
    assert parsed.path.startswith('/hazelfjeld/ai-atlas/'), 'Unexpected repository'
    base = base.rstrip('/') + '/'
    files = ['index.html', 'app.css', 'app.js', 'core.js', 'catalog-loader.js', 'checkpoint.css', 'checkpoint.js', 'research.html', 'demo.html', 'technologies.html', 'technologies.js', 'publication.json', 'downloads/Atlas_Demo_Offline.html'] + [f['path'] for f in manifest['files']]
    files += ['whats-new.html', 'whats-new.js', 'daily-core.js', 'data/daily/index.json', 'data/daily/published-batches.json']
    files += ['brand.css', 'discovery.js', 'about.html', 'favicon.svg', 'social-card.png', 'robots.txt', 'sitemap.xml', 'technology/index.html', 'technology/TECH-0216-pytorch.html']
    files += ['content/technology-release-updates.json', 'technology/TECH-0288-vllm.html', 'technology/TECH-0006-anthropic-claude-api.html']
    files += [item['path'] for item in json.loads((ROOT / 'data/daily/index.json').read_bytes())['editions']]
    if manifest.get('published_counts', {}).get('playbooks'):
        files += ['playbooks.html', 'playbooks.js'] + [f['path'] for f in manifest.get('extensions', {}).get('playbooks', [])]
    for kind in ('terms', 'technologies'):
        files += [f['path'] for f in manifest['extensions'].get(kind, [])]
    files += [f['path'] for f in manifest.get('support_files', [])]
    if manifest.get('encyclopedia'):
        files += ['terms/index.html', 'terms/manifest.json']
        pages = json.loads((ROOT / 'terms/manifest.json').read_bytes())
        files += [v['path'] for v in pages.values() if v['expanded']]
        files += [list(pages.values())[0]['path'], list(pages.values())[-1]['path']]
    def check(path):
        request = urllib.request.Request(base + path, headers={'User-Agent': 'Atlas-publication-integrity-check/1.1'})
        status, body, content_type = read_remote_response(
            request, (ROOT / path).stat().st_size + 1)
        assert status == 200, f'HTTP error: {path}'
        assert body == (ROOT / path).read_bytes(), f'Remote bytes differ or confirmation page returned: {path}'
        if path.endswith('.html'):
            assert content_type == 'text/html', f'Wrong HTML content type: {content_type}'
        if path.endswith('.js'):
            assert content_type in ('text/javascript', 'application/javascript'), f'Wrong JS content type: {content_type}'
        print(f'OK {base + path}', flush=True)
        return path
    with ThreadPoolExecutor(max_workers=6) as pool:
        checked = list(pool.map(check, dict.fromkeys(files)))
    return {'remote_http_checks': 'passed', 'base': base, 'verified_files': checked, 'browser_interaction_tested': False}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--remote-base')
    parser.add_argument('--report', type=Path, help='Save the completed verification report as JSON')
    args = parser.parse_args()
    report = validate()
    if args.remote_base:
        report.update(check_remote(args.remote_base, json.loads((ROOT / 'publication.json').read_text())))
    else:
        report['remote_http_checks'] = 'not run'
    if args.report:
        args.report.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
