# Fitatu Data Sync

Fitatu Data Sync is a Google Sheets portfolio project. The demo opens on a synthetic post-sync snapshot. It shows eaten calories, protein, fat, carbohydrates and fibre alongside the calorie goal, with daily and period reports and editable colour thresholds.

Fitatu Data Sync supports **My Nutrition**, the nutrition module of **My Life in Data**.

Viewing the snapshot requires no Fitatu account, script setup or scheduled trigger. A connected copy asks Google for spreadsheet access, external requests and trigger management. Fitatu credentials are entered separately by the owner. See [Permissions and credentials](docs/setup.md#permissions-and-credentials). The optional [owner setup](docs/setup.md) describes how to start with personal data in a separate private copy once a supported Fitatu access route is available.

Run the repository checks locally:

```sh
python3 -B -m unittest discover -s tests
node --test tests/*.test.cjs
python3 scripts/check_publication.py --history
```

Version 0.2 includes [example notification emails](docs/setup.md#example-notification-emails) for a failed import, an overdue import, and recovery.

## How the project evolved

I started by checking the date displayed in the Fitatu web diary before collecting entries. A local importer then split the diary into daily totals, meals and food items.

Repairing gaps made a distinction important: a day with a confirmed empty diary and a day whose data could not be retrieved need different statuses. I kept calendar rows for both and made an unexpected empty response preserve previously saved data.

Repeated imports had to accept late edits without duplicating portions. I added readback checks after a missing source tab broke a scheduled run, and treated the report as a separate output after seeing it lag behind the source. Those incidents inform the tests for this version.

## Release status

The example workbook and synthetic tests are ready for review. A scheduled personal import depends on an access route approved by Fitatu and a successful run in a clean owner copy. See the [release checklist](docs/release-checklist.md).
