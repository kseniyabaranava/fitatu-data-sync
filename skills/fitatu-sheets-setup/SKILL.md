---
name: fitatu-sheets-setup
description: Set up a private copy of the Fitatu Data Sync Google Sheets template, install its Apps Script, and verify the first and repeated owner imports. Use when someone wants an agent to move from the synthetic demo to their own Fitatu diary.
---

# Fitatu Sheets setup

Use the Fitatu Data Sync repository that accompanies this skill. Read the [setup guide](https://github.com/kseniyabaranava/fitatu-data-sync/wiki/Setup-and-notifications) for current setup steps and the provider-access prerequisite. The synthetic workbook is ready to browse independently of live setup.

## Prepare the private copy

1. Locate the synthetic Google Sheets template from the user's link or the release materials. When the source is ambiguous, ask for the template link. Copy the full workbook with **File → Make a copy**. Verify that the copy has a different spreadsheet ID, belongs to the intended account, and has private sharing before it receives diary data.
2. Verify that the copy contains the visible reports, editable **Targets**, and hidden **Report data**. Open **Extensions → Apps Script** and confirm that the bound `Nutrition.gs` and `Sync.gs` files were copied from the same release. Install them if the owner started from a blank workbook. If another script would conflict, preserve it and resolve the conflict before running. Reload the copy, verify the **Fitatu Sync** menu and keep the synthetic rows intact.
3. If the owner has approved Fitatu access, open **Project Settings → Script properties** in the verified private copy. If the owner explicitly authorizes you to save existing credentials in that exact copy and a secure transfer is available, set `FITATU_ACCESS_TOKEN`, `FITATU_USER_ID`, and the required extras such as `FITATU_REFRESH_TOKEN`, `FITATU_API_SECRET` and `FITATU_APP_UUID` yourself. Otherwise, hand off at that screen for the owner to enter the values. Explain the Google permissions and hand off required consent. Keep values out of the conversation, screenshots, logs and cells. Resume all remaining setup and verification yourself after the required approval.
4. If the owner still needs Fitatu access, finish preparing the copy and point them to the access prerequisite in the setup guide. Resume when they confirm they have saved approved credentials.

## Import and verify

1. Run **Fitatu Sync → Start with my data**. The first run covers the seven completed diary days. Let the command switch the dashboards and clear demo rows after verifying the live reports. If the command fails, keep the example in place and inspect the error before retrying.
2. Inspect **Sync Runs** through a bounded Sheets read or via **View → Hidden sheets → Sync Runs**. Confirm `SUCCESS` with mode `First owner import`. Check **Daily** for the expected date range, retained calorie goal and eaten totals. Use **Targets** for owner-approved values and leave the demo defaults identifiable until the owner supplies replacements.
3. Run **Import recent days** again. Check that the selected dates are unique in **Live Day Records** and that the second run is recorded as `SUCCESS`. Report date coverage, row count and status without quoting diary contents.
4. After the manual checks pass, enable daily import under the owner's Google account unless they asked for a manual-only setup. Confirm one `syncFitatuDaily` trigger. Use the one-time scheduled test to verify an actual time-driven execution. Confirm the journal row `Scheduled probe` and report separately whether the recurring trigger is installed and whether any scheduled run succeeded.

If properties are missing or rejected, reopen the copy's settings for the owner. For an HTTP 500, inspect the Apps Script execution status, retry once if appropriate, then report a persistent provider or network failure. The known cloud failure is not proof of a successful import. Report the last completed step and the remaining blocker.

## Upgrade an existing copy to v0.2

Follow the upgrade section in the setup guide. Preserve the owner's Script Properties, Targets values and stored diary. After the owner approves the additional Google permissions, reinstall the schedule and verify both recurring triggers. Treat a successful test email and a verified failure/recovery cycle as separate checks.

## Finish acceptance

When asked to verify the whole flow, run the manual import, repeat it, wait for the test trigger and confirm delivery of authorized test messages. Use a disposable private copy for controlled failure and recovery, then disable its triggers, remove credentials and move it to the Trash when authorized. Run verification in the disposable private copy and preserve the original demo. Retain redacted evidence in the release or PR.
