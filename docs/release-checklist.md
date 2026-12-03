# v0.1 release checklist

Use GitHub Releases for accepted versions. Tag the reviewed commit and include links to the issues, pull requests and verification evidence. Keep the GitHub Projects `Release` field aligned with the corresponding release.

- **v0.1 · Setup and diary sync.** Synthetic snapshot, private owner setup, verified first import and repeat, daily scheduling and duplicate checks.
- **v0.2 · Goals and sync monitoring.** Report thresholds, missing-run checks and failure or recovery notifications. Confirm the scope against the accepted changes before cutting the tag.

- [x] Development workbook has separate example data and daily, weekly, monthly, quarterly and yearly reports.
- [x] Synthetic checks cover planned versus eaten values, missing data, a recorded zero, duplicate source identifiers, calendar boundaries and retry after failed writeback.
- [ ] Fitatu confirms the access route for an automated personal sync and the terms for distributing its setup. [Fitatu terms, VI.4(a)](https://www.fitatu.com/en/regulations)
- [ ] In a fresh private workbook, install the script and configure approved owner access. Verify a populated diary, an empty date and an explicit eaten marker against Fitatu.
- [ ] Repeat the import. Verify unique diary dates, unchanged adjacent dates and recomputed reports.
- [ ] Verify a scheduled run can refresh an expired session using supported owner access.
- [ ] Enable the daily trigger and check an actual scheduled success in Sync Runs.
- [ ] Link each implementation issue and PR to requirements and checks. Verify GitHub Actions on the proposed merge.
- [ ] Review the exact public content and destination, including Git diff, staged and untracked delivery files, reachable history, assets and metadata. Record only synthetic or redacted evidence.

## v0.2 upgrade acceptance

- [ ] In a private v0.1 copy, set a default calorie goal, add a dated override and record the displayed values before upgrading.
- [ ] Upgrade both scripts and run the first import. Check that the dated goal and thresholds are retained, the default still applies on other dates, and a known historical gap is recovered without duplicating dates.
- [ ] With synthetic test data, confirm that a failed historical read is logged separately and does not prevent the recent import from completing.
- [ ] Run **Enable daily import** twice. Verify one daily trigger and one six-hour health trigger remain.
- [ ] Confirm delivery of a test email. Verify warning, suppression of a repeat warning on the same diary day and a single recovery notice in a private test copy.

## Final template and cleanup

- [ ] Keep one canonical Google Sheets template with synthetic reports and both bound scripts from the accepted release. Inspect the template for owner credentials, live diary rows and active triggers before making it available.
- [ ] From the template, use **File → Make a copy**. Verify the copy opens on synthetic reports, includes the scripts and shows the Fitatu Sync menu. Verify owner setup and scheduling in the copy.
- [ ] Publish the template link in the release notes and keep the installation guide and redacted evidence in the repository.
- [ ] After acceptance, remove test triggers and credentials from disposable copies, move those Drive copies to the Trash and remove local test artifacts. Keep the canonical template and leave the MAIN workbook untouched.
