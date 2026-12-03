# Requirements and verification

| Requirement | Expected behavior | Evidence |
| --- | --- | --- |
| FIT-R01 | The demo opens on synthetic reports and can be copied with formulas and targets. | [Demo verification](https://github.com/kseniyabaranava/fitatu-data-sync/issues/5) |
| FIT-R02 | Show eaten nutrients and daily averages across calendar periods. Treat missing values and recorded zeroes distinctly. | [Report checks](https://github.com/kseniyabaranava/fitatu-data-sync/issues/4) |
| FIT-R03–R06 | Import completed diary dates, update the same dates without duplicates, retain previously saved data on unexpected empty responses, and refresh the reports. | [Private import and CI checks](https://github.com/kseniyabaranava/fitatu-data-sync/issues/6) |
| FIT-R07 | Schedule the import, log outcomes and send warnings and recovery messages. | [Scheduling](https://github.com/kseniyabaranava/fitatu-data-sync/issues/7) · [Notifications](https://github.com/kseniyabaranava/fitatu-data-sync/issues/10) |
| FIT-R08–R09 | Keep personal data and credentials private, and link delivery to requirements and review evidence. | [Repository and publication checks](https://github.com/kseniyabaranava/fitatu-data-sync/issues/1) |
| FIT-R10 | Apply dated calorie goal overrides ahead of the default and preserve them when upgrading. | [Upgrade verification](https://github.com/kseniyabaranava/fitatu-data-sync/issues/12) |

The technical private run and the synthetic demo are separate acceptance results. The [live access ticket](https://github.com/kseniyabaranava/fitatu-data-sync/issues/3) records the remaining provider-access check.
