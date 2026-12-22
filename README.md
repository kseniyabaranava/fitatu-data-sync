# Fitatu Data Sync

A personal experiment from **My Life in Data**. I built a Google Sheets workbook for reviewing nutrition by day, week, month, quarter and year, with a copyable demo filled with synthetic records.

[Quick start and demo copy instructions](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Getting-Started)

![Illustrative Daily Analysis report with synthetic records](assets/synthetic-daily-preview.png)

## Check the demo

1. Open the demo workbook from the quick start and choose **File → Make a copy**.
2. Open **Daily** and pick a sample date. Check the eaten calories, calorie goal, and totals for protein, fat, and carbohydrates.
3. Switch to **Weekly** and find the week that includes the sample date. Compare the same nutrition columns in the weekly report.
4. In your copy, change the calorie goal on **Targets**. Return to **Daily** and check that the displayed goal updates.

The demo shows eaten calories, protein, fat, carbohydrates and fibre alongside the calorie goal. Targets controls the ranges used for conditional formatting.

- [Wiki](https://github.com/kseniyabaranava/fitatu-data-sync/wiki) · [Portfolio Case](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Case-study) · [Product Brief](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Product-Brief)
- [Acceptance Record](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Acceptance-Record)
- [How it works and UML diagram](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/How-it-works)
- [Setup and notification examples](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Setup-and-notifications)
- [Requirements and verification](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Requirements-and-verification)

The personal import was verified in a private copy. The demo can be evaluated independently of a Fitatu connection.

## Recover live reports

After a report write fails, open the workbook with the saved diary and choose **Fitatu Sync → Rebuild live reports from saved days**. This recreates the live detail, daily and period tables without contacting Fitatu. It leaves demo selection, schedules and the saved days unchanged. If validation fails, check the ledger against a trusted backup before retrying.
