# Owner setup

**Release gate:** [Fitatu’s terms, section VI.4(a)](https://www.fitatu.com/en/regulations) prohibit automated service use. The live instructions below describe the intended flow once Fitatu has approved the integration or provided a supported access route. The workbook example uses fictional data and can be evaluated independently.

## View the demo

Open the workbook to see the ready-to-read synthetic snapshot. Daily, Weekly, Monthly, Quarterly and Yearly show eaten nutrients next to the calorie goal. Targets contains editable thresholds and optional goals by diary date. A blank nutrient means the value is unavailable. A recorded zero stays visible and contributes to averages.

## Permissions and credentials

Browsing the prefilled demo requires view access to the workbook only. A Google account with permission to make a copy is needed for an owner installation.

Google determines permissions from the installed project and may ask for them together under **Review permissions** on the first manual run. This can happen when running a synthetic test from the editor, because Google examines the whole Apps Script project. The installed v0.1 code uses these permissions. [Google Apps Script authorization](https://developers.google.com/apps-script/guides/services/authorization)

| Google permission | What Fitatu Data Sync uses it for |
| --- | --- |
| Google Sheets (`spreadsheets`) | Read and update the private copy, rebuild reports, and record sync results. Google may describe this as access to your spreadsheets because a time-driven job uses `openById`. The app uses that call for the ID saved during setup. [Spreadsheet access](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app#openbyidid) |
| External requests (`script.external_request`) | Read completed diary dates and refresh the owner's session via `en-gb.fitatu.com`. This is Google permission for the HTTP request. Fitatu authorizes the diary read separately. [External requests](https://developers.google.com/apps-script/reference/url-fetch/url-fetch-app) |
| Installable triggers (`script.scriptapp`) | Create or replace this project's daily sync and create and remove one-time test triggers. Triggers run under the Google account that installed them. [Trigger permissions](https://developers.google.com/apps-script/reference/script/script-app#newtriggerfunctionname) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) |

The v0.1 importer has no mail or Gmail scope and does not request broad Google Drive access. The v0.2 upgrade additionally asks for permission to see the installing account's email address and send a notification. Reading the inbox is outside that mail permission. [Account email](https://developers.google.com/apps-script/reference/base/session#geteffectiveuser) · [Mail sending](https://developers.google.com/apps-script/reference/mail/mail-app)

Fitatu does not share the Google consent screen. The owner adds the access token and account ID in **Project Settings → Script properties** for their private copy. The access token authenticates diary reads, the ID selects the diary, and the refresh token renews an expiring access token. Some approved setups also supply an API secret or app UUID. Keep the copy private and enter values only in Script Properties. To stop scheduled use, remove the triggers in the Apps Script **Triggers** screen. Remove the credentials from Script Properties when disconnecting the copy.

## Start with your own data

1. In the demo workbook, use **File → Make a copy**. Keep the copy private. The demo's bound `Nutrition.gs` and `Sync.gs` files come with the copy. Open **Extensions → Apps Script** to verify both are present. If you started from a blank workbook instead, add the two files from the same release.
2. In **Project Settings → Script properties**, set `FITATU_ACCESS_TOKEN` and `FITATU_USER_ID` for your own approved access. Set any additional properties supplied for that access there, such as `FITATU_API_SECRET` and `FITATU_APP_UUID`. For unattended daily runs with expiring access tokens, supply a supported `FITATU_REFRESH_TOKEN`. Keep credentials out of cells, Git and screenshots.
3. Save, reload the workbook and choose **Fitatu Sync → Start with my data**. Authorize the Google requests in your copy when prompted. The script fetches and validates the previous seven completed diary days, builds the live reports, then switches the dashboard to the live data and clears the bundled demo rows. Formulas, formatting and editable thresholds are retained. If the fetch or report verification fails, the demo stays available.
4. Replace the illustrative defaults in **Targets** with your own values. Open **View → Hidden sheets → Sync Runs** and check for `SUCCESS` with mode `First owner import`. Run **Import recent days** again to verify that the same diary dates appear once.
5. After the manual check, select **Enable daily import**. In **Apps Script → Triggers**, confirm one `syncFitatuDaily` trigger. It refreshes the previous seven completed diary days and normally runs between 08:00 and 09:00 Europe/Warsaw. Inspect **Sync Runs** for a successful row with mode **Scheduled** and confirm the time-driven execution in Apps Script.

**With an agent:** Use the [Fitatu Sheets setup skill](https://github.com/kseniyabaranava/fitatu-data-sync/tree/main/skills/fitatu-sheets-setup). The agent can prepare the copy, install the scripts and verify the import. The owner provides the approved Fitatu access, saves the credentials in the copy and handles any required Google authorization.

## Upgrade from v0.1 to v0.2

1. Update both Apps Script files in the existing private copy and reload it. Keep the existing Script Properties and **Targets** values. If Google asks for updated permissions, the owner approves seeing the installing account's email and sending mail.
2. Select **Enable daily import** again from the account that should receive alerts. Confirm one `syncFitatuDaily` trigger and one `checkFitatuScheduleHealth` trigger in **Apps Script → Triggers**. The second runs every six hours.
3. Use **Send test notification** to check delivery. A failed daily run or a health check after 36 hours without a scheduled success sends a warning, at most once per diary day. A later successful daily run sends one recovery email if a warning was sent. Messages tell the owner where to find the journal and omit diary contents and credentials.
4. Daily runs also recheck up to ten older missing or empty diary dates per run, starting no earlier than the oldest imported day. Only dates already covered by the history are in scope. A genuinely empty diary stays empty. A failed historical read leaves that date unchanged and records `HISTORY_RECHECK_DEFERRED` in Sync Runs. The recent import and other historical repairs can still complete.

In **Targets**, set a default calorie goal and add date-specific overrides in **Dated calorie goals**. A dated entry takes precedence over the default. These are workbook settings entered by the owner. Automated retrieval of the calorie goal and weight history are separate research items.

## Example notification emails

Version 0.2 sends mail to the Google account that installed the schedule. These examples show the script's email text.

| Subject | When it arrives | Example body |
| --- | --- | --- |
| Fitatu Data Sync: test notification | You select **Send test notification**. | This is a test of the email channel used to notify you about scheduled import failures. |
| Fitatu Data Sync: daily import needs attention | A scheduled import fails. | The scheduled Fitatu import failed. Open the private spreadsheet and check Sync Runs. If no run appears there, open Extensions → Apps Script → Executions. |
| Fitatu Data Sync: daily import needs attention | The six-hour health check finds at least 36 hours without a scheduled success. It counts from installation if the schedule has yet to succeed. | There has been no successful scheduled Fitatu import for at least 36 hours. Open the private spreadsheet and check Sync Runs. If no run appears there, open Extensions → Apps Script → Executions. |
| Fitatu Data Sync: daily import recovered | The first successful scheduled import after a warning. | A scheduled Fitatu import completed successfully. See Sync Runs in your private spreadsheet. |

The two warning conditions share a limit of one warning per diary day. A manual import does not send a recovery email.

To test scheduling without waiting for the normal window, select **Test scheduled import in 1 minute**. Google schedules the one-time trigger at least one minute later. A successful test is logged as **Scheduled probe**, and the existing daily trigger stays in place.

To verify refresh access before leaving a copy unattended, run `checkFitatuSessionRefresh` once from the Apps Script editor. It exchanges the saved refresh token and reads one diary day using the new access token.

For a historical range, use **Import date range**, up to 31 inclusive days per run. Retries update the selected dates and retain other dates.

If Fitatu rejects the saved session and it cannot be refreshed, obtain fresh owner credentials and run the connection check again. A failed request and an unexpected empty diary do not replace saved dates. If writing the reports fails after the day ledger was written, resume with the same range to rebuild the reports. Do not edit the day ledger manually.

A publishable token setup and a scheduled run in a clean owner copy are release acceptance checks. See the [release checklist](Release-checklist.md).
