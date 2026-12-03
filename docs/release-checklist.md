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
