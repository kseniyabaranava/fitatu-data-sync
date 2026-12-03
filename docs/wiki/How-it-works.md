# How it works

The workbook starts with synthetic records. In a private copy, the first personal import validates the diary response before switching the reports to personal data. Later imports update the selected dates and refresh the reports.

![UML activity diagram showing the demo and personal import](https://raw.githubusercontent.com/kseniyabaranava/fitatu-data-sync/main/assets/fitatu-uml-activity.png)

## Example reports

![Illustrative Daily Analysis report with synthetic records](https://raw.githubusercontent.com/kseniyabaranava/fitatu-data-sync/main/assets/synthetic-daily-preview.png)

The reports show eaten calories, protein, fat, carbohydrates and fibre. A separate calorie goal provides context, and Targets controls the colour ranges. Period views show daily averages. A missing value stays blank and a recorded zero counts toward the average.

See [notification examples](Setup-and-notifications#example-notification-emails) for the subjects, message bodies and conditions.
