"""The original catalog remains immutable when reviewed entries are appended."""
import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from validate_checkpoint import validate_catalog_additions


class CatalogAdditionsTest(unittest.TestCase):
    def setUp(self):
        self.manifest = {'prepared_counts': {'terms': 2, 'technologies': 1},
                         'catalog_additions': {'terms': [
                             {'id': 'MLD-0003', 'source_proposal_id': 'term:example',
                              'source_checked_on': '2026-12-14'}]}}
        self.catalogs = {'terms': [{'id': f'MLD-{n:04d}'} for n in range(1, 4)],
                         'technologies': [{'id': 'TECH-0001'}]}
        self.counts = {'terms': 3, 'technologies': 1}

    def test_append_with_provenance(self):
        self.assertEqual(validate_catalog_additions(self.manifest, self.catalogs, self.counts),
                         {'terms': {'MLD-0003'}, 'technologies': set()})

    def test_reject_missing_original(self):
        self.catalogs['terms'][0]['id'] = 'MLD-0004'
        with self.assertRaises(AssertionError):
            validate_catalog_additions(self.manifest, self.catalogs, self.counts)

    def test_reject_untracked_addition(self):
        self.manifest['catalog_additions']['terms'] = []
        with self.assertRaises(AssertionError):
            validate_catalog_additions(self.manifest, self.catalogs, self.counts)

    def test_reject_baseline_as_addition(self):
        self.manifest['catalog_additions']['terms'][0]['id'] = 'MLD-0001'
        with self.assertRaises(AssertionError):
            validate_catalog_additions(self.manifest, self.catalogs, self.counts)

    def test_reject_duplicate_proposals(self):
        extra = copy.deepcopy(self.manifest['catalog_additions']['terms'][0])
        extra['id'] = 'MLD-0004'
        self.manifest['catalog_additions']['terms'].append(extra)
        self.catalogs['terms'].append({'id': 'MLD-0004'})
        self.counts['terms'] += 1
        with self.assertRaises(AssertionError):
            validate_catalog_additions(self.manifest, self.catalogs, self.counts)

    def test_reject_missing_provenance(self):
        self.manifest['catalog_additions']['terms'][0]['source_checked_on'] = ''
        with self.assertRaises(AssertionError):
            validate_catalog_additions(self.manifest, self.catalogs, self.counts)


if __name__ == '__main__':
    unittest.main()
