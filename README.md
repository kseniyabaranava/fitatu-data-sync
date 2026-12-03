# Fitatu Data Sync

A Google Sheets project for tracking diary nutrition over time. The first release is planned to let an owner connect Fitatu in their own spreadsheet, run a daily import, and compare planned and eaten energy, protein, fat, carbohydrates and fibre. Public development and examples use synthetic data.

The development build includes calendar reports and an Apps Script importer. The live connection and scheduled execution still require verification from a clean owner installation. See the [owner setup draft](docs/setup.md).

Run the repository checks locally:

```sh
python3 -B -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/check_publication.py --history
```

## How the project evolved

I started by checking the date displayed in the Fitatu web diary before collecting entries. A local importer then split the diary into daily totals, meals and food items.

Repairing gaps made a distinction important: a day with a confirmed empty diary and a day whose data could not be retrieved need different statuses. I kept calendar rows for both and made an unexpected empty response preserve previously saved data.

Repeated imports had to accept late edits without duplicating portions. I added readback checks after a missing source tab broke a scheduled run, and treated the report as a separate output after seeing it lag behind the source. Those incidents inform the tests for this version.

## Release status

The example workbook and synthetic tests are ready for review. A scheduled personal import depends on an access route approved by Fitatu and a successful run in a clean owner copy. See the [release checklist](docs/release-checklist.md).
