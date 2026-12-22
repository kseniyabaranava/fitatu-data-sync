const FITATU_SOURCE_TZ = 'Europe/Warsaw';
const LIVE_DAY_TAB = 'Live Day Records';
const FITATU_SYNC_HANDLER = 'syncFitatuDaily';
const FITATU_PROBE_HANDLER = 'runFitatuScheduledProbe';
const FITATU_HEALTH_HANDLER = 'checkFitatuScheduleHealth';
const FITATU_STALE_MS = 36 * 60 * 60 * 1000;
const FITATU_HISTORY_BATCH_SIZE = 10;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Fitatu Sync')
    .addItem('Start with my data', 'startFitatuWithMyData')
    .addSeparator()
    .addItem('Check connection', 'checkFitatuConnection')
    .addItem('Import recent days', FITATU_SYNC_HANDLER)
    .addItem('Import date range', 'promptFitatuRange')
    .addItem('Rebuild live reports from saved days', 'rebuildFitatuReports')
    .addSeparator()
    .addItem('Test scheduled import in 1 minute', 'scheduleFitatuProbe')
    .addItem('Enable daily import', 'installFitatuTrigger')
    .addItem('Send test notification', 'sendFitatuTestNotification')
    .addToUi();
}

function loadFitatuExample() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('FITATU_SPREADSHEET_REQUIRED');
  const data = [
    ['2026-12-27', 'Breakfast', 'Oats', 70, true, 260, 9, 5, 43, 7],
    ['2026-12-27', 'Lunch', 'Chickpeas', 180, false, 290, 15, 5, 48, 13],
    ['2026-12-28', 'Dinner', 'Lentil soup', 320, true, 310, 18, 6, 46, 12],
    ['2026-12-29', 'Breakfast', 'Plain tea', 200, true, 0, 0, 0, 0, 0],
    ['2027-01-01', 'Lunch', 'Rice bowl', 275, true, 440, 14, 12, 66, null],
    ['2027-01-01', 'Snack', 'Apple', 160, false, 85, 0, 0, 23, 4],
    ['2027-01-02', 'Dinner', 'Bean stew', 280, true, 360, 20, 8, 51, 15]
  ];
  const observations = new Map();
  for (const [date, meal, name, weight, eaten, energy, protein, fat, carbohydrate, fiber] of data) {
    if (!observations.has(date)) observations.set(date, {date, items: []});
    observations.get(date).items.push({
      meal, name, weight, planned: true, eaten, energy, protein, fat, carbohydrate, fiber
    });
  }
  writeNutritionTables_(book, observations, '2026-12-27', '2027-01-02', 'Example ');
  book.toast('Example reports updated');
}

function recentFitatuRange_() {
  const today = Utilities.formatDate(new Date(), FITATU_SOURCE_TZ, 'yyyy-MM-dd');
  const end = diaryDate(today);
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  return [start, end].map(date => date.toISOString().slice(0, 10));
}

function checkFitatuConnection() {
  const [, date] = recentFitatuRange_();
  parseFitatuDay_(fetchFitatuDay_(date), date);
  SpreadsheetApp.getActiveSpreadsheet().toast('Fitatu connection verified');
}

function checkFitatuSessionRefresh() {
  const [, date] = recentFitatuRange_();
  parseFitatuDay_(fetchFitatuDay_(date, true), date);
  SpreadsheetApp.getActiveSpreadsheet().toast('Fitatu session refresh verified');
}

function syncFitatuDaily(event) {
  const scheduled = event?.triggerUid != null;
  try {
    runFitatuImport_(...recentFitatuRange_(), scheduled ? 'Scheduled' : 'Manual Apps Script');
  } catch (error) {
    if (scheduled && error?.message !== 'FITATU_IMPORT_ALREADY_RUNNING') updateFitatuHealth_('failed');
    throw error;
  }
  if (scheduled) updateFitatuHealth_('success');
}

function checkFitatuScheduleHealth(event) {
  if (event?.triggerUid == null) throw new Error('FITATU_HEALTH_REQUIRES_TRIGGER');
  updateFitatuHealth_('check');
}

function updateFitatuHealth_(event) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const now = new Date();
    const today = Utilities.formatDate(now, FITATU_SOURCE_TZ, 'yyyy-MM-dd');
    const priorAlert = props.getProperty('FITATU_LAST_ALERT_DATE');
    const incidentOpen = props.getProperty('FITATU_OPEN_INCIDENT') === 'true';
    const lastSuccess = Number(props.getProperty('FITATU_LAST_SCHEDULED_SUCCESS_MS'));
    const installedAt = Number(props.getProperty('FITATU_SCHEDULE_INSTALLED_MS'));
    const reference = lastSuccess || installedAt;
    if (event === 'success') {
      props.setProperty('FITATU_LAST_SCHEDULED_SUCCESS_MS', String(now.getTime()));
      if (incidentOpen) {
        MailApp.sendEmail(fitatuNotificationRecipient_(), 'Fitatu Data Sync: daily import recovered',
          'A scheduled Fitatu import completed successfully. See Sync Runs in your private spreadsheet.');
        props.setProperty('FITATU_OPEN_INCIDENT', 'false');
      }
      return;
    }
    const stale = reference > 0 && now.getTime() - reference >= FITATU_STALE_MS;
    if ((event !== 'failed' && !stale) || priorAlert === today) return;
    const reason = event === 'failed' ? 'The scheduled Fitatu import failed.' :
      'There has been no successful scheduled Fitatu import for at least 36 hours.';
    MailApp.sendEmail(fitatuNotificationRecipient_(), 'Fitatu Data Sync: daily import needs attention',
      reason + ' Open the private spreadsheet and check Sync Runs. ' +
      'If no run appears there, open Extensions → Apps Script → Executions.');
    props.setProperty('FITATU_LAST_ALERT_DATE', today);
    props.setProperty('FITATU_OPEN_INCIDENT', 'true');
  } catch (_) {
    console.warn('FITATU_NOTIFICATION_FAILED');
  } finally {
    lock.releaseLock();
  }
}

function fitatuNotificationRecipient_() {
  const email = Session.getEffectiveUser().getEmail();
  if (!email) throw new Error('FITATU_NOTIFICATION_RECIPIENT_REQUIRED');
  return email;
}

function sendFitatuTestNotification() {
  MailApp.sendEmail(fitatuNotificationRecipient_(), 'Fitatu Data Sync: test notification',
    'This is a test of the email channel used to notify you about scheduled import failures.');
}

function startFitatuWithMyData() {
  runFitatuImport_(...recentFitatuRange_(), 'First owner import');
}

function promptFitatuRange() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt('Import a date range', 'Enter two diary dates: YYYY-MM-DD YYYY-MM-DD', ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return;
  const dates = response.getResponseText().trim().split(/\s+/);
  if (dates.length !== 2) throw new Error('ENTER_TWO_DIARY_DATES');
  runFitatuImport_(...dates);
}

function installFitatuTrigger() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  fitatuNotificationRecipient_();
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('FITATU_NOTIFICATION_QUOTA_EXHAUSTED');
  checkFitatuConnection();
  const handlers = [FITATU_SYNC_HANDLER, FITATU_HEALTH_HANDLER];
  const prior = ScriptApp.getProjectTriggers().filter(t => handlers.includes(t.getHandlerFunction()));
  const props = PropertiesService.getScriptProperties();
  props.setProperty('FITATU_SHEET_ID', book.getId());
  if (!props.getProperty('FITATU_SCHEDULE_INSTALLED_MS')) {
    props.setProperty('FITATU_SCHEDULE_INSTALLED_MS', String(Date.now()));
  }
  const daily = ScriptApp.newTrigger(FITATU_SYNC_HANDLER).timeBased().everyDays(1)
    .atHour(8).inTimezone(FITATU_SOURCE_TZ).create();
  try {
    ScriptApp.newTrigger(FITATU_HEALTH_HANDLER).timeBased().everyHours(6).create();
  } catch (error) {
    ScriptApp.deleteTrigger(daily);
    throw error;
  }
  prior.forEach(trigger => ScriptApp.deleteTrigger(trigger));
}

function scheduleFitatuProbe() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  checkFitatuConnection();
  const prior = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === FITATU_PROBE_HANDLER);
  PropertiesService.getScriptProperties().setProperty('FITATU_SHEET_ID', book.getId());
  ScriptApp.newTrigger(FITATU_PROBE_HANDLER).timeBased().after(60 * 1000).create();
  prior.forEach(trigger => ScriptApp.deleteTrigger(trigger));
  book.toast('One-time scheduled test queued. Check Sync Runs.');
}

function runFitatuScheduledProbe(event) {
  if (event?.triggerUid == null) throw new Error('FITATU_PROBE_REQUIRES_TRIGGER');
  try {
    runFitatuImport_(...recentFitatuRange_(), 'Scheduled probe');
  } finally {
    const trigger = ScriptApp.getProjectTriggers().find(t =>
      t.getHandlerFunction() === FITATU_PROBE_HANDLER &&
      t.getUniqueId() === String(event.triggerUid));
    if (trigger) ScriptApp.deleteTrigger(trigger);
  }
}

function fetchFitatuDay_(date, forceRefresh = false) {
  diaryDate(date);
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('FITATU_ACCESS_TOKEN');
  const user = props.getProperty('FITATU_USER_ID');
  if (!token || !/^\d+$/.test(user || '')) throw new Error('FITATU_CONNECTION_REQUIRED');
  const headers = {
    accept: 'application/json; version=v3',
    'API-Cluster': 'en-gb' + user,
    'api-key': props.getProperty('FITATU_API_KEY') || 'FITATU-MOBILE-APP',
    'app-locale': 'en_GB',
    'app-location-country': 'UNKNOWN',
    'app-os': 'FITATU-WEB',
    'app-searchlocale': '',
    'app-storagelocale': 'en_GB',
    'app-timezone': FITATU_SOURCE_TZ,
    'app-version': props.getProperty('FITATU_APP_VERSION') || '4.7.3',
    'app-uuid': props.getProperty('FITATU_APP_UUID') || Utilities.getUuid()
  };
  const secret = props.getProperty('FITATU_API_SECRET');
  if (secret) headers['api-secret'] = secret;
  const refresh = props.getProperty('FITATU_REFRESH_TOKEN');
  if (forceRefresh && !refresh) throw new Error('FITATU_REFRESH_TOKEN_REQUIRED');
  const refreshed = refresh && (forceRefresh || fitatuTokenExpiresSoon_(token));
  if (refreshed) token = refreshFitatuSession_(props, headers, refresh);
  const route = '/diet-and-activity-plan/' + user + '/day/' + date;
  const fetchWithToken = () => fitatuRequest_(route, 'get', {...headers, Authorization: 'Bearer ' + token});
  let response = fetchWithToken();
  if (response.getResponseCode() === 401 && refresh && !refreshed) {
    token = refreshFitatuSession_(props, headers, refresh);
    response = fetchWithToken();
  }
  const status = response.getResponseCode();
  if (status === 401 || status === 403) throw new Error('FITATU_RECONNECT_REQUIRED');
  if (status !== 200) throw new Error('FITATU_HTTP_' + status);
  return fitatuResponseJson_(response);
}

function fitatuTokenExpiresSoon_(token) {
  const payload = token.split('.')[1];
  if (!payload) return false;
  try {
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const decoded = Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString();
    const {exp} = JSON.parse(decoded);
    return Number.isFinite(exp) && exp * 1000 <= Date.now() + 60000;
  } catch (_) {
    return false;
  }
}

function refreshFitatuSession_(props, headers, refreshToken) {
  const response = fitatuRequest_('/token/refresh', 'post', headers, {refresh_token: refreshToken});
  const status = response.getResponseCode();
  if (status === 400 || status === 401 || status === 403) throw new Error('FITATU_RECONNECT_REQUIRED');
  if (status !== 200) throw new Error('FITATU_HTTP_' + status);
  const data = fitatuResponseJson_(response);
  const access = data?.token || data?.access_token;
  const nextRefresh = data?.refresh_token || data?.refreshToken || refreshToken;
  if (typeof access !== 'string' || !access || typeof nextRefresh !== 'string') {
    throw new Error('FITATU_INVALID_REFRESH_RESPONSE');
  }
  props.setProperties({FITATU_ACCESS_TOKEN: access, FITATU_REFRESH_TOKEN: nextRefresh});
  return access;
}

function fitatuRequest_(route, method, headers, body) {
  const options = {method, headers, contentType: 'application/json',
    muteHttpExceptions: true, followRedirects: false};
  if (body) options.payload = JSON.stringify(body);
  try {
    return UrlFetchApp.fetch('https://en-gb.fitatu.com/api' + route, options);
  } catch (_) {
    throw new Error('FITATU_NETWORK_ERROR');
  }
}

function fitatuResponseJson_(response) {
  try {
    return JSON.parse(response.getContentText());
  } catch (_) {
    throw new Error('FITATU_INVALID_JSON');
  }
}

function parseFitatuDay_(payload, date) {
  if (payload?.date && payload.date !== date) throw new Error('FITATU_DATE_MISMATCH');
  const diary = payload?.dietPlan;
  if (!diary || typeof diary !== 'object' || Array.isArray(diary)) throw new Error('FITATU_INVALID_DIARY');
  const seen = new Set();
  const items = [];
  for (const [meal, detail] of Object.entries(diary)) {
    if (!Array.isArray(detail?.items)) throw new Error('FITATU_INVALID_MEAL');
    for (const raw of detail.items) {
      if (typeof raw?.name !== 'string') throw new Error('FITATU_INVALID_ITEM');
      const id = raw.planDayDietItemId == null ? null : String(raw.planDayDietItemId);
      if (id && seen.has(id)) throw new Error('FITATU_DUPLICATE_SOURCE_ID');
      if (id) seen.add(id);
      const item = {id, meal, name: raw.name, planned: true,
        eaten: typeof raw.eaten === 'boolean' ? raw.eaten : null};
      for (const metric of [...NUTRIENTS, 'weight']) {
        const value = raw[metric];
        if (value == null || (typeof value === 'string' && value.trim() === '')) {
          item[metric] = null;
        } else {
          const number = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
          if (!Number.isFinite(number) || number < 0) throw new Error('FITATU_INVALID_NUTRIENT');
          item[metric] = number;
        }
      }
      items.push(item);
    }
  }
  return {date, items};
}

function fitatuPlan_(current, from, through, scheduled, cursorKey) {
  const start = diaryDate(from), end = diaryDate(through);
  if (end < start || (end - start) / 86400000 >= 31) throw new Error('FITATU_RANGE_LIMIT_31_DAYS');
  const recent = [];
  for (let cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    recent.push(cursor.toISOString().slice(0, 10));
  }
  const history = scheduled ? fitatuHistoryBatch_(current, from, cursorKey) : [];
  return {recent, history, nextCursor: history.at(-1)};
}

function prepareFitatuImport_(current, from, through, fetchDay) {
  return reconcileFitatuDays_(current, fitatuPlan_(current, from, through, false).recent, fetchDay);
}

function reconcileFitatuDays_(current, recent, fetchDay) {
  const updated = new Map(current);
  for (const key of recent) {
    const day = parseFitatuDay_(fetchDay(key), key);
    if (!day.items.length && updated.get(key)?.items.length) throw new Error('FITATU_EMPTY_OVERWRITE_CONFLICT');
    updated.set(key, day);
  }
  return updated;
}

function fitatuHistoryBatch_(records, before, previous) {
  if (!records.size) return [];
  const first = [...records.keys()].sort()[0];
  const next = day => {
    const date = diaryDate(day);
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  };
  const start = previous >= first && previous < before ? next(previous) : first;
  const batch = [];
  for (const [from, until] of [[start, before], [first, start]]) {
    for (let day = from; day < until; day = next(day)) {
      if (records.get(day)?.items.length) continue;
      batch.push(day);
      if (batch.length === FITATU_HISTORY_BATCH_SIZE) return batch;
    }
  }
  return batch;
}

function runFitatuImport_(from, through, mode = 'Manual Apps Script') {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('FITATU_IMPORT_ALREADY_RUNNING');
  try {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty('FITATU_SHEET_ID');
    const book = SpreadsheetApp.getActiveSpreadsheet() || (id ? SpreadsheetApp.openById(id) : null);
    if (!book) throw new Error('FITATU_SPREADSHEET_REQUIRED');
    const log = book.getSheetByName('Sync Runs') || book.insertSheet('Sync Runs');
    const previousRows = log.getLastRow();
    if (!previousRows) {
      log.appendRow(['Timestamp', 'From', 'Through', 'Status', 'Mode', 'Deferred history checks']);
    } else {
      const deferredHeader = log.getRange(1, 6, 1, 1);
      if (!deferredHeader.getValues()[0][0]) deferredHeader.setValues([['Deferred history checks']]);
      const modeHeader = log.getRange(1, 5, 1, 1);
      if (!modeHeader.getValues()[0][0]) modeHeader.setValues([['Mode']]);
    }
    try {
      const existingLedger = book.getSheetByName(LIVE_DAY_TAB);
      const hasLiveHistory = props.getProperty('FITATU_LEDGER_INITIALIZED') === 'true'
        || ['Live Daily', 'Live Diary Items'].some(name => book.getSheetByName(name)?.getLastRow() > 1);
      if (hasLiveHistory && (!existingLedger || existingLedger.getLastRow() < 2)) {
        throw new Error('FITATU_LIVE_LEDGER_MISSING');
      }
      const ledger = existingLedger || book.insertSheet(LIVE_DAY_TAB);
      if (!ledger.getLastRow()) ledger.appendRow(['Diary date', 'Normalized day JSON']);
      const current = readDayLedger_(ledger);
      const scheduled = mode === 'Scheduled';
      const plan = fitatuPlan_(current, from, through, scheduled,
        scheduled ? props.getProperty('FITATU_HISTORY_CURSOR') : null);
      const updated = reconcileFitatuDays_(current, plan.recent, fetchFitatuDay_);
      const deferred = [];
      for (const date of plan.history) {
        try {
          const day = parseFitatuDay_(fetchFitatuDay_(date), date);
          if (JSON.stringify(day).length > 45000) throw new Error('FITATU_DAY_TOO_LARGE');
          updated.set(date, day);
        } catch (_) {
          deferred.push(date);
        }
      }
      const records = [...updated.entries()].sort(([a],[b]) => a.localeCompare(b));
      const rows = records.map(([date, day]) => [date, JSON.stringify(day)]);
      if (rows.some(([, json]) => json.length > 45000)) throw new Error('FITATU_DAY_TOO_LARGE');
      ensureRows_(ledger, rows.length + 1);
      ledger.getRange(2, 1, rows.length, 1).setNumberFormat('@');
      ledger.getRange(2, 1, rows.length, 2).setValues(rows);
      SpreadsheetApp.flush();
      if (JSON.stringify([...readDayLedger_(ledger)]) !== JSON.stringify(records)) {
        throw new Error('FITATU_LEDGER_VERIFY_FAILED');
      }
      props.setProperty('FITATU_LEDGER_INITIALIZED', 'true');
      writeNutritionTables_(book, updated, records[0][0], records[records.length - 1][0], 'Live ');
      const compact = book.getSheetByName('Report data');
      if (compact && book.getSheetByName('Targets')) {
        const sources = compact.getRange('A2:G2');
        const formulas = sources.getFormulas();
        const liveFormulas = formulas.map(row => row.map(useLiveNutritionSource_));
        if (JSON.stringify(formulas) !== JSON.stringify(liveFormulas)) sources.setFormulas(liveFormulas);
        ledger.hideSheet();
        log.hideSheet();
        if (mode === 'First owner import') clearFitatuDemoRows_(book);
      }
      for (const date of deferred) {
        log.appendRow([new Date(), date, date, 'HISTORY_RECHECK_DEFERRED', 'Historical recheck']);
      }
      if (plan.nextCursor) props.setProperty('FITATU_HISTORY_CURSOR', plan.nextCursor);
      const summary = [new Date(), from, through, 'SUCCESS', mode];
      if (mode === 'Scheduled') summary.push(deferred.length);
      log.appendRow(summary);
    } catch (error) {
      const code = String(error?.message);
      log.appendRow([new Date(), from, through, /^FITATU_[A-Z0-9_]+$/.test(code) ? code : 'IMPORT_FAILED', mode]);
      throw new Error('FITATU_IMPORT_FAILED_CHECK_SYNC_RUNS');
    } finally {
      // A layout failure must not change the recorded import result or raise a sync alert.
      try {
        if (!previousRows) [180, 115, 115, 245, 165, 185].forEach((width, i) => log.setColumnWidth(i+1, width));
        log.getRange(1, 1, 1, 6).setWrap(true);
        log.autoResizeRows(1, 1);
        const start = Math.max(1, previousRows) + 1;
        const count = log.getLastRow() - start + 1;
        if (count > 0) log.getRange(start, 1, count, 6).setWrap(true);
      } catch (_) {
        console.warn('Sync log formatting deferred');
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function useLiveNutritionSource_(formula) {
  const legacyColumns = {C: 'H', D: 'I', E: 'J', F: 'K', G: 'L'};
  return formula.replace(/'(?:Source|Live) Daily'!([AC-L])(\d+):\1(\d+)/g,
    (_, column, first, last) => {
      const liveColumn = legacyColumns[column] || column;
      return `'Live Daily'!${liveColumn}${first}:${liveColumn}${last}`;
    });
}

function clearFitatuDemoRows_(book) {
  // These tabs are reserved for bundled fixtures. Keep their headers and formatting.
  for (const name of ['Diary Items', 'Source Daily', 'Source Weekly', 'Source Monthly',
    'Source Quarterly', 'Source Yearly', 'Example Diary Items', 'Example Daily',
    'Example Weekly', 'Example Monthly', 'Example Quarterly', 'Example Yearly']) {
    const sheet = book.getSheetByName(name);
    if (sheet && sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
    }
  }
  const title = book.getSheetByName('Daily')?.getRange(1, 1, 1, 1);
  if (title?.getValue() === 'DAILY ANALYSIS · DEMO') title.setValue('DAILY ANALYSIS').clearNote();
}

function readDayLedger_(sheet) {
  const map = new Map();
  if (sheet.getLastRow() < 2) return map;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (const [date, raw] of rows) {
    if (date === '' && raw === '') continue;
    diaryDate(date);
    const value = JSON.parse(raw);
    if (map.has(date) || value.date !== date || !Array.isArray(value.items)) throw new Error('FITATU_INVALID_LEDGER');
    map.set(date, value);
  }
  return map;
}

function rebuildFitatuReports() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('FITATU_IMPORT_ALREADY_RUNNING');
  try {
    const book = SpreadsheetApp.getActiveSpreadsheet();
    const ledger = book && book.getSheetByName(LIVE_DAY_TAB);
    if (!ledger) throw new Error('FITATU_LIVE_LEDGER_MISSING');
    let records;
    try {
      records = readDayLedger_(ledger);
    } catch (_) {
      throw new Error('FITATU_LEDGER_UNREADABLE');
    }
    if (!records.size || records.size !== ledger.getLastRow() - 1) {
      throw new Error('FITATU_INVALID_LEDGER');
    }
    for (const {items} of records.values()) {
      const ids = new Set();
      for (const item of items) {
        if (!item || typeof item.name !== 'string' || typeof item.meal !== 'string' ||
            item.planned !== true || ![true, false, null].includes(item.eaten) ||
            (item.id !== null && (typeof item.id !== 'string' || ids.has(item.id))) ||
            [...NUTRIENTS, 'weight'].some(key => item[key] !== null &&
              (!Number.isFinite(item[key]) || item[key] < 0))) {
          throw new Error('FITATU_INVALID_LEDGER');
        }
        if (item.id !== null) ids.add(item.id);
      }
    }
    const dates = [...records.keys()].sort();
    writeNutritionTables_(book, records, dates[0], dates.at(-1), 'Live ');
    book.toast('Live reports rebuilt from saved diary days.');
  } finally {
    lock.releaseLock();
  }
}

function ensureRows_(sheet, count) {
  const missing = count - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
}

function writeNutritionTables_(book, observations, from, through, prefix) {
  const reports = nutritionReports(observations, from, through);
  const metrics = PLAN_GROUPS.flatMap(group => NUTRIENTS.map(metric => [group, metric]));
  const labels = metrics.map(([group, metric]) => group + ' ' + metric);
  const liveDetail = [...observations.values()].sort((a,b) => a.date.localeCompare(b.date))
    .flatMap(day => day.items.map(item => [
      day.date, safeSheetText_(item.meal), safeSheetText_(item.name), item.weight,
      item.planned, item.eaten, ...NUTRIENTS.map(metric => item[metric])
    ]));
  writeReportTable_(book, prefix + 'Diary Items', ['Diary date', 'Meal', 'Item', 'Portion g', 'Planned', 'Eaten',
    'kcal', 'protein g', 'fat g', 'carbs g', 'fibre g'], liveDetail);
  writeReportTable_(book, prefix + 'Daily', ['Diary date', 'Status', ...labels],
    reports.daily.map(row => [row.date, row.status, ...metrics.map(([g,m]) => row[g][m])]));
  for (const name of ['Weekly', 'Monthly', 'Quarterly', 'Yearly']) {
    writeReportTable_(book, prefix + name,
      ['Period', 'Calendar days', ...labels.map(s => s + ' average'), ...labels.map(s => s + ' days')],
      reports[name.toLowerCase()].map(row => [row.period, row.calendarDays,
        ...metrics.map(([g,m]) => row[g][m].average), ...metrics.map(([g,m]) => row[g][m].observedDays)]));
  }
}

function safeSheetText_(value) {
  return typeof value === 'string' && /^[=+@-]/.test(value.trimStart()) ? "'" + value : value;
}

function writeReportTable_(book, name, headers, rows) {
  const existing = book.getSheetByName(name);
  const sheet = existing || book.insertSheet(name);
  if (!existing) {
    if (name.endsWith('Diary Items')) {
      sheet.setColumnWidth(3, 240);
    } else {
      sheet.setColumnWidths(3, headers.length - 2, 145);
    }
  }
  const values = [headers, ...rows];
  const oldCount = sheet.getLastRow();
  ensureRows_(sheet, values.length);
  sheet.getRange(1, 1, values.length, 1).setNumberFormat('@');
  const range = sheet.getRange(1, 1, values.length, headers.length);
  range.setValues(values);
  if (oldCount > values.length) sheet.getRange(values.length + 1, 1, oldCount - values.length, headers.length).clearContent();
  sheet.setFrozenRows(1);
  if (book.getSheetByName('Targets') && book.getSheetByName('Report data')) sheet.hideSheet();
  if (!name.endsWith('Diary Items') && rows.length) {
    sheet.getRange(2, 3, rows.length, NUTRIENTS.length * PLAN_GROUPS.length).setNumberFormat('0.00');
  }
  range.setBackgrounds(values.map((row, i) => row.map(() =>
    i === 0 ? '#dceaf7' : i % 2 === 0 ? '#f2f8fd' : '#ffffff')));
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setWrap(true);
  sheet.autoResizeRows(1, 1);
  SpreadsheetApp.flush();
  if (JSON.stringify(range.getValues()) !== JSON.stringify(values.map(row => row.map(v => typeof v === 'string' && /^'[=+@-]/.test(v.trimStart()) ? v.slice(1) : v ?? '')))) {
    throw new Error('FITATU_REPORT_VERIFY_FAILED');
  }
}
