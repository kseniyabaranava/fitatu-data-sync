# Fitatu Data Sync

A Google Sheets project for tracking diary nutrition over time. The first release is planned to let an owner connect Fitatu in their own spreadsheet, run a daily import, and compare planned and eaten energy, protein, fat, carbohydrates and fibre. Public development and examples use synthetic data.

The development build includes calendar reports and an Apps Script importer. The live connection and scheduled execution still require verification from a clean owner installation. See the [owner setup draft](docs/setup.md).

Run the repository checks locally:

```sh
python3 -B -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/check_publication.py --history
```
