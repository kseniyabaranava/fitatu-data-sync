import unittest

from scripts.check_publication import findings


class PublicationScanTests(unittest.TestCase):
    def test_synthetic_fixture(self):
        self.assertEqual(list(findings("tests/fixture.json", b'{"energy_kcal": 42}')), [])

    def test_credentials_and_identifiers(self):
        for value in [
            b"Bearer " + b"a" * 30,
            b"https://docs.google.com/spreadsheets/d/" + b"b" * 35,
            b"gh" + b"p_" + b"c" * 30,
        ]:
            with self.subTest(value_length=len(value)):
                self.assertEqual(len(list(findings("example.txt", value))), 1)

    def test_private_artifact(self):
        self.assertEqual(len(list(findings("exports/diary.csv", b""))), 1)
        self.assertEqual(list(findings(".env.example", b"FITATU_TOKEN=")), [])
