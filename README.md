# Fitatu Data Sync

A Google Sheets project for tracking diary nutrition over time. The first release is planned to let an owner connect Fitatu in their own spreadsheet, run a daily import, and compare planned and eaten energy, protein, fat, carbohydrates and fibre. Public development and examples use synthetic data.

The repository currently contains the project workflow and CI. Setup instructions will be added after the connection works from a clean owner installation.

Run the repository checks locally:

```sh
python3 -B -m unittest discover -s tests
python3 scripts/check_publication.py
```
