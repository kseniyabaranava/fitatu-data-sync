# Owner setup

**Release gate:** [Fitatu’s terms, section VI.4(a)](https://www.fitatu.com/en/regulations) prohibit automated service use. The live instructions below describe the intended flow once Fitatu has approved the integration or provided a supported access route. The workbook example uses fictional data and can be evaluated independently.

The workbook has a fictional diary and example reports. A connected import creates separate Live tabs and a Sync Runs journal. Keep the connected copy private. Planned totals reflect entries in the diary. Eaten totals include only entries explicitly marked eaten in Fitatu. A separate generated meal suggestion is outside the diary totals.

## Run the example

After adding the two script files and reloading the workbook, choose **Fitatu Sync → Load example data**. This option creates or refreshes the Example tabs. It uses no Fitatu account, no network requests and no changes to Live tabs or Sync Runs.

## Install

1. Make a private copy of the workbook. Open **Extensions → Apps Script** and add `Nutrition.gs` and `Sync.gs`.
2. In **Project Settings → Script properties**, set `FITATU_ACCESS_TOKEN` and `FITATU_USER_ID` for your own Fitatu session. Keep these out of cells, Git and screenshots. If your installation needs different Fitatu app parameters, set those in the same properties. Never reuse someone else's session.
3. Save and reload the workbook. Choose **Fitatu Sync → Check connection** and authorize the Google requests in your copy.
4. Choose **Import recent days**. Check **Sync Runs**, **Live Diary Items** and **Live Daily**, then run it again and verify the same diary dates are present once.
5. Choose **Enable daily import** after the manual check. It uses the diary calendar, refreshes the previous seven completed days and normally runs between 08:00 and 09:00 Europe/Warsaw. Inspect **Sync Runs** for a successful row with mode **Scheduled** and confirm the time-driven execution in Apps Script. An interactive run is recorded as **Manual Apps Script**.

To test scheduling without waiting for the normal window, select **Test scheduled import in 1 minute**. Google schedules the one-time trigger at least one minute later. A successful test is logged as **Scheduled probe**, and the existing daily trigger stays in place.

For a historical range, use **Import date range**, up to 31 inclusive days per run. Retries update the selected dates and retain other dates.

If the session expires, obtain a fresh owner session token and run the connection check again. A failed request and an unexpected empty diary do not replace saved dates. If writing the reports fails after the day ledger was written, resume with the same range to rebuild the reports. Do not edit the day ledger manually.

A publishable token setup and a scheduled run in a clean owner copy are release acceptance checks. See the [release checklist](release-checklist.md).
