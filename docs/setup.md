# Owner setup

**Release gate:** [Fitatu’s terms, section VI.4(a)](https://www.fitatu.com/en/regulations) prohibit automated service use. The live instructions below describe the intended flow once Fitatu has approved the integration or provided a supported access route. The workbook example uses fictional data and can be evaluated independently.

## View the demo

Open the workbook to see the ready-to-read synthetic snapshot. Daily, Weekly, Monthly, Quarterly and Yearly show eaten nutrients next to the calorie goal. Targets contains editable thresholds and optional goals by diary date. A blank nutrient means the value is unavailable. A recorded zero stays visible and contributes to averages.

## Start with your own data

1. Make a private copy. Open **Extensions → Apps Script** and add `Nutrition.gs` and `Sync.gs`.
2. In **Project Settings → Script properties**, set `FITATU_ACCESS_TOKEN` and `FITATU_USER_ID` for your own approved access. Set any additional properties supplied for that access there, such as `FITATU_API_SECRET` and `FITATU_APP_UUID`. For unattended daily runs with expiring access tokens, supply a supported `FITATU_REFRESH_TOKEN`. Keep credentials out of cells, Git and screenshots.
3. Save, reload the workbook and choose **Fitatu Sync → Start with my data**. Authorize the Google requests in your copy when prompted. The script fetches and validates the previous seven completed diary days, builds the live reports, then switches the dashboard to the live data and clears the bundled demo rows. Formulas, formatting and editable thresholds are retained. If the fetch or report verification fails, the demo stays available.
4. Replace the illustrative defaults in **Targets** with your own values. Open **View → Hidden sheets → Sync Runs** and check for `SUCCESS` with mode `First owner import`. Run **Import recent days** again to verify that the same diary dates appear once.
5. After the manual check, select **Enable daily import**. In **Apps Script → Triggers**, confirm one `syncFitatuDaily` trigger. It refreshes the previous seven completed diary days and normally runs between 08:00 and 09:00 Europe/Warsaw. Inspect **Sync Runs** for a successful row with mode **Scheduled** and confirm the time-driven execution in Apps Script.

**With an agent:** Use the [Fitatu Sheets setup skill](../skills/fitatu-sheets-setup/SKILL.md). The agent can prepare the copy, install the scripts and verify the import. The owner provides the approved Fitatu access, saves the credentials in the copy and handles any required Google authorization.

To test scheduling without waiting for the normal window, select **Test scheduled import in 1 minute**. Google schedules the one-time trigger at least one minute later. A successful test is logged as **Scheduled probe**, and the existing daily trigger stays in place.

To verify refresh access before leaving a copy unattended, run `checkFitatuSessionRefresh` once from the Apps Script editor. It exchanges the saved refresh token and reads one diary day using the new access token.

For a historical range, use **Import date range**, up to 31 inclusive days per run. Retries update the selected dates and retain other dates.

If Fitatu rejects the saved session and it cannot be refreshed, obtain fresh owner credentials and run the connection check again. A failed request and an unexpected empty diary do not replace saved dates. If writing the reports fails after the day ledger was written, resume with the same range to rebuild the reports. Do not edit the day ledger manually.

A publishable token setup and a scheduled run in a clean owner copy are release acceptance checks. See the [release checklist](release-checklist.md).
