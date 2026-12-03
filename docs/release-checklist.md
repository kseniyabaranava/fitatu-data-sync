# v0.1 release checklist

- [x] Development workbook has separate example data and daily, weekly, monthly, quarterly and yearly reports.
- [x] Synthetic checks cover planned versus eaten values, missing data, a recorded zero, duplicate source identifiers, calendar boundaries and retry after failed writeback.
- [ ] Fitatu confirms the access route for an automated personal sync and the terms for distributing its setup. [Fitatu terms, VI.4(a)](https://www.fitatu.com/en/regulations)
- [ ] In a fresh private workbook, install the script and configure approved owner access. Verify a populated diary, an empty date and an explicit eaten marker against Fitatu.
- [ ] Repeat the import. Verify unique diary dates, unchanged adjacent dates and recomputed reports.
- [ ] Enable the daily trigger and check an actual scheduled success in Sync Runs.
- [ ] Link each implementation issue and PR to requirements and checks. Verify GitHub Actions on the proposed merge.
- [ ] Review the exact public content and destination, including Git diff, staged and untracked delivery files, reachable history, assets and metadata. Record only synthetic or redacted evidence.
