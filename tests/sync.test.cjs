const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const src = ['Nutrition.gs','Sync.gs']
  .map(name => fs.readFileSync(path.join(__dirname, '../apps-script', name), 'utf8')).join('\n');
const model = vm.runInNewContext(src + '\n({parseFitatuDay_, prepareFitatuImport_, safeSheetText_})');
const day = (...items) => ({dietPlan: {breakfast: {items}}});
const food = (id, eaten) => ({name:'Oats', planDayDietItemId:id, energy:100, eaten});

test('maps diary items, retains explicit eaten flags and missing nutrients', () => {
  const x = model.parseFitatuDay_(day(food('a', true), food('b', false), food('c')), '2026-12-03');
  assert.equal(x.items.length, 3);
  assert.equal(x.items[0].planned, true);
  assert.equal(x.items[0].eaten, true);
  assert.equal(x.items[1].eaten, false);
  assert.equal(x.items[2].eaten, null);
  assert.equal(x.items[0].fiber, null);
  assert.equal(model.safeSheetText_('=Example'), "'=Example");
});

test('rejects duplicate IDs, wrong dates and a malformed nutrient', () => {
  assert.throws(() => model.parseFitatuDay_(day(food('a'),food('a')), '2026-12-03'), /DUPLICATE/);
  assert.throws(() => model.parseFitatuDay_({...day(),date:'2026-12-02'}, '2026-12-03'), /DATE_MISMATCH/);
  assert.throws(() => model.parseFitatuDay_(day({...food('a'),energy:true}), '2026-12-03'), /INVALID_NUTRIENT/);
});

test('manual import accepts 31 inclusive days across New Year and rejects invalid ranges before fetching', () => {
  const from = '2026-12-15';
  const fetched = [];
  model.prepareFitatuImport_(new Map(), from, '2027-01-14', key => {
    fetched.push(key);
    return day();
  });
  assert.deepEqual(fetched, [
    ...Array.from({length: 17}, (_, i) => `2026-12-${15 + i}`),
    ...Array.from({length: 14}, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`),
  ]);

  for (const through of ['2027-01-15', '2026-12-14']) {
    assert.throws(() => model.prepareFitatuImport_(new Map(), from, through,
      () => assert.fail('Invalid range reached the diary fetcher')), /FITATU_RANGE_LIMIT_31_DAYS/);
  }
});

test('repeating a range is stable and failed inputs leave the snapshot intact', () => {
  const first = model.prepareFitatuImport_(new Map(), '2026-12-03', '2026-12-04',
    key => key.endsWith('03') ? day(food('a', true)) : day());
  const again = model.prepareFitatuImport_(first, '2026-12-03', '2026-12-04',
    key => key.endsWith('03') ? day(food('a', true)) : day());
  assert.equal(JSON.stringify([...again]), JSON.stringify([...first]));
  assert.throws(() => model.prepareFitatuImport_(first,'2026-12-02','2026-12-03', () => day()), /EMPTY_OVERWRITE/);
  assert.equal(first.has('2026-12-02'), false);
  assert.equal(first.get('2026-12-03').items.length, 1);
});

test('an expired session rotates both tokens and uses the new access token', () => {
  const props = new Map([
    ['FITATU_ACCESS_TOKEN', 'old.expired.signature'],
    ['FITATU_REFRESH_TOKEN', 'old-refresh'],
    ['FITATU_USER_ID', '123']
  ]);
  const requests = [];
  const context = {
    PropertiesService: {getScriptProperties: () => ({
      getProperty: key => props.get(key),
      setProperties: values => Object.entries(values).forEach(([key, value]) => props.set(key, value))
    })},
    Utilities: {
      getUuid: () => 'synthetic-app-id',
      base64DecodeWebSafe: () => [],
      newBlob: () => ({getDataAsString: () => '{"exp":1}'})
    },
    UrlFetchApp: {fetch(url, options) {
      requests.push([url, options]);
      return {
        getResponseCode: () => 200,
        getContentText: () => url.endsWith('/token/refresh')
          ? '{"token":"new-access","refresh_token":"new-refresh"}'
          : '{"dietPlan":{}}'
      };
    }}
  };
  vm.runInNewContext(src + "\nfetchFitatuDay_('2026-12-03')", context);
  assert.equal(requests.length, 2);
  assert.match(requests[0][0], /token\/refresh$/);
  assert.deepEqual(JSON.parse(requests[0][1].payload), {refresh_token:'old-refresh'});
  assert.equal(requests[1][1].headers.Authorization, 'Bearer new-access');
  assert.equal(props.get('FITATU_REFRESH_TOKEN'), 'new-refresh');
});

function mockRuntime(fetchDay) {
  const sheets = new Map(), props = new Map(), triggers = [], notifications = [];
  let verifyFailure = false;
  let failWeeklyWrite = false;
  let nextTrigger = 0;
  function sheet(name) {
    const cells = [];
    let frozen = 0;
    return {
      getLastRow: () => cells.length,
      getLastColumn: () => Math.max(0, ...cells.map(row => row.length)),
      widths: new Map(),
      setColumnWidth(i, width) { this.widths.set(i, width); },
      setColumnWidths(i, count, width) {
        for (let j = 0; j < count; j++) this.setColumnWidth(i+j, width);
      },
      autoResizeRows(first, count) {
        assert.equal(first, 1);
        assert.equal(count, 1);
        this.headerResized = true;
      },
      getMaxRows: () => 1000,
      hideSheet: () => {},
      setFrozenRows: value => { frozen = value; },
      getFrozenRows: () => frozen,
      appendRow: values => cells.push([...values]),
      getRange(row, col, many, width) {
        if (row === 'A2:G2') return {
          getFormulas: () => [[cells[1][0], cells[1][1]]],
          setFormulas: values => { cells[1] = values[0]; }
        };
        const r = row - 1, c = col - 1;
        const range = {
          setWrap: enabled => { if (row === 1) this.headerWrapped = enabled; return range; },
          setNumberFormat: () => range,
          setFontWeight: () => range,
          setBackgrounds: () => range,
          setValues(values) {
            if (failWeeklyWrite && name === 'Live Weekly') {
              throw new Error('test weekly write failure');
            }
            for (let i = 0; i < many; i++) {
              if (!cells[r+i]) cells[r+i] = [];
              for (let j = 0; j < width; j++) {
                const value = values[i][j];
                cells[r+i][c+j] = typeof value === 'string' && value.startsWith("'")
                  ? value.slice(1) : value ?? '';
              }
            }
          },
          clearContent() {
            for (let i = 0; i < many; i++) if (cells[r+i]) cells[r+i].splice(c,width);
          },
          getValues() {
            if (verifyFailure && name === 'Live Weekly') throw new Error('test readback failure');
            return Array.from({length:many},(_,i) =>
              Array.from({length:width},(_,j) => cells[r+i]?.[c+j] ?? ''));
          }
        };
        return range;
      },
      cells
    };
  }
  const book = {
    getId: () => 'copy',
    getSheetByName: name => sheets.get(name),
    toast: () => {},
    insertSheet(name) {
      const next = sheet(name);
      sheets.set(name,next);
      return next;
    }
  };
  const ctx = vm.createContext({
    Session: {getEffectiveUser: () => ({getEmail: () => 'owner@example.invalid'})},
    MailApp: {getRemainingDailyQuota: () => 1, sendEmail: (...email) => notifications.push(email)},
    SpreadsheetApp: {getActiveSpreadsheet: () => book, flush: () => {}},
    PropertiesService: {getScriptProperties: () => ({
      getProperty: key => props.get(key), setProperty: (key,value) => props.set(key,value)
    })},
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock: () => {}})},
    Utilities: {formatDate: () => '2026-12-04'},
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: trigger => triggers.splice(triggers.indexOf(trigger),1),
      newTrigger(handler) {
        let delay;
        const id = String(++nextTrigger);
        const builder = {
          timeBased: () => builder, everyDays: () => builder, everyHours: () => builder, atHour: () => builder,
          inTimezone: () => builder,
          after: milliseconds => {delay = milliseconds; return builder;},
          create() {
            const trigger = {getHandlerFunction: () => handler, getUniqueId: () => id, delay};
            triggers.push(trigger);
            return trigger;
          }
        };
        return builder;
      }
    },
    testFetch: fetchDay
  });
  const api = vm.runInContext(src + '\nfetchFitatuDay_=testFetch; ({runFitatuImport_, installFitatuTrigger, recentFitatuRange_, loadFitatuExample, syncFitatuDaily, scheduleFitatuProbe, runFitatuScheduledProbe, startFitatuWithMyData, checkFitatuScheduleHealth, fitatuHistoryBatch_})',ctx);
  return {
    api, book, sheets, triggers, notifications, props,
    failReportRead: flag => { verifyFailure = flag; },
    failReportWrite: flag => { failWeeklyWrite = flag; },
  };
}

test('first owner import switches from demo to eaten totals only after report verification', () => {
  const state = mockRuntime(() => day(food('eaten', true), food('planned', false)));
  const demo = state.book.insertSheet('Source Daily');
  demo.appendRow(['Synthetic snapshot']);
  demo.appendRow([987]);
  state.book.insertSheet('Targets').appendRow([2000]);
  const compact = state.book.insertSheet('Report data');
  compact.appendRow(['Calories', 'Protein']);
  compact.appendRow(["='Source Daily'!C2:C1000", "='Live Daily'!D2:D1000"]);
  state.failReportRead(true);
  assert.throws(() => state.api.startFitatuWithMyData(), /CHECK_SYNC_RUNS/);
  assert.equal(demo.cells[1][0], 987);
  assert.equal(compact.cells[1][0], "='Source Daily'!C2:C1000");
  state.failReportRead(false);
  state.api.startFitatuWithMyData();
  assert.equal(compact.cells[1].join(','), "='Live Daily'!H2:H1000,='Live Daily'!I2:I1000");
  assert.equal(demo.cells[1].length, 0);
  assert.equal(state.sheets.get('Targets').cells[0][0], 2000);
  assert.equal(state.sheets.get('Sync Runs').cells.at(-1)[4], 'First owner import');
});

test('live workflow keeps example sheets separate and verifies a repeatable import', () => {
  const state = mockRuntime(key => key === '2026-12-03' ? day(food('a', true),food('b', false)) : day());
  const {sheets, api} = state;
  api.runFitatuImport_('2026-12-02','2026-12-03');
  const snapshot = JSON.stringify(sheets.get('Live Daily').cells);
  api.runFitatuImport_('2026-12-02','2026-12-03');
  assert.equal(JSON.stringify(sheets.get('Live Daily').cells),snapshot);
  assert.equal(sheets.get('Live Day Records').cells.length,3);
  assert.equal(sheets.get('Live Diary Items').cells.length,3);
  assert.equal(sheets.get('Live Daily').cells[2][2],200);
  assert.equal(sheets.get('Live Daily').cells[2][7],100);
  assert.equal(sheets.has('Diary Items'),false);
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3],'SUCCESS');
});

function rebuildOffline(state) {
  // This fresh runtime has no source, scheduler or property service.
  vm.runInNewContext(src + '\nrebuildFitatuReports()', {
    LockService: {getScriptLock: () => ({tryLock: () => true, releaseLock() {}})},
    SpreadsheetApp: {getActiveSpreadsheet: () => state.book, flush() {}}
  });
}

test('rebuilds live reports twice offline after an interrupted weekly report', () => {
  const load = () => day(food('a', true));
  const clean = mockRuntime(load);
  let requests = 0;
  const state = mockRuntime(() => { requests++; return load(); });
  const run = s => s.api.runFitatuImport_('2026-12-02', '2026-12-03');
  const snapshot = s => JSON.stringify([...s.sheets].filter(([key]) =>
    key.startsWith('Live ')).map(([key, sheet]) => [key, sheet.cells]));
  run(clean);
  state.failReportRead(true);
  assert.throws(() => run(state), /CHECK_SYNC_RUNS/);
  state.failReportRead(false);
  const before = [...state.props];
  for (let i = 0; i < 2; i++) {
    rebuildOffline(state);
    assert.equal(snapshot(state), snapshot(clean));
    assert.deepEqual([...state.props], before);
    assert.equal(requests, 2);
    assert.equal(state.triggers.length, 0);
  }
});

test('missing or malformed saved data cannot replace a live report', () => {
  const state = mockRuntime(() => day(food('a', true)));
  assert.throws(() => rebuildOffline(state), /LEDGER_MISSING/);
  state.api.runFitatuImport_('2026-12-03', '2026-12-03');
  const daily = state.sheets.get('Live Daily').cells;
  daily[1][1] = 'keep';
  const row = state.sheets.get('Live Day Records').cells[1];
  for (const raw of ['{', JSON.stringify({date: row[0], items: [{}]})]) {
    row[1] = raw;
    assert.throws(() => rebuildOffline(state), /LEDGER/);
    assert.equal(daily[1][1], 'keep');
  }
});

test('readback failure is recorded and retry rebuilds reports from saved dates', () => {
  const state = mockRuntime(() => day(food('a',true)));
  state.failReportRead(true);
  assert.throws(() => state.api.runFitatuImport_('2026-12-03','2026-12-03'),/CHECK_SYNC_RUNS/);
  assert.equal(state.sheets.get('Sync Runs').cells.at(-1)[3],'IMPORT_FAILED');
  state.failReportRead(false);
  state.api.runFitatuImport_('2026-12-03','2026-12-03');
  assert.equal(state.sheets.get('Live Day Records').cells.length,2);
  assert.equal(state.sheets.get('Sync Runs').cells.at(-1)[3],'SUCCESS');
});

test('retry repairs a partial report write and keeps both ledger dates unique', () => {
  const {api, sheets, failReportWrite} = mockRuntime(date => date === '2026-12-03'
    ? day(food('a', true), food('b', true))
    : day(food('c', true)));

  api.runFitatuImport_('2026-12-02', '2026-12-02');
  failReportWrite(true);
  assert.throws(() => api.runFitatuImport_('2026-12-03', '2026-12-03'), /CHECK_SYNC_RUNS/);
  assert.equal(sheets.get('Live Daily').cells[2][7], 200);
  assert.equal(sheets.get('Live Weekly').cells[1][7], 100);
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3], 'IMPORT_FAILED');

  failReportWrite(false);
  api.runFitatuImport_('2026-12-03', '2026-12-03');
  assert.deepEqual(sheets.get('Live Day Records').cells.slice(1).map(row => row[0]),
    ['2026-12-02', '2026-12-03']);
  assert.equal(sheets.get('Live Weekly').cells[1][7], 150);
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3], 'SUCCESS');
});

test('a scheduled run recreates a missing derived report from the saved day ledger', () => {
  const {api, sheets} = mockRuntime(() => day(food('a', true)));
  api.runFitatuImport_('2026-11-20', '2026-11-20');
  sheets.delete('Live Daily');

  api.syncFitatuDaily({triggerUid: 'daily'});

  assert.equal(sheets.get('Live Daily').cells[1][0], '2026-11-20');
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3], 'SUCCESS');
});

test('a missing live ledger stops the scheduled run before replacing reports', () => {
  const {api, sheets, props, notifications} = mockRuntime(() => day(food('a', true)));
  api.runFitatuImport_('2026-11-20', '2026-11-20');
  const previous = JSON.stringify(sheets.get('Live Daily').cells);
  sheets.delete('Live Day Records');
  props.delete('FITATU_LEDGER_INITIALIZED');

  assert.throws(() => api.syncFitatuDaily({triggerUid: 'daily'}), /CHECK_SYNC_RUNS/);
  assert.equal(sheets.has('Live Day Records'), false);
  assert.equal(JSON.stringify(sheets.get('Live Daily').cells), previous);
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3], 'FITATU_LIVE_LEDGER_MISSING');
  assert.equal(notifications.length, 1);
});

test('installing twice keeps one daily trigger and one health check and selects completed days', () => {
  const {api,triggers} = mockRuntime(() => day());
  api.installFitatuTrigger();
  api.installFitatuTrigger();
  assert.deepEqual(triggers.map(t => t.getHandlerFunction()), ['syncFitatuDaily', 'checkFitatuScheduleHealth']);
  assert.equal(api.recentFitatuRange_().join(','),'2026-11-27,2026-12-03');
});

test('upgrading the schedule keeps the default and dated calorie goals intact', () => {
  const {api, book, triggers} = mockRuntime(() => day(food('eaten', true)));
  triggers.push({getHandlerFunction: () => 'syncFitatuDaily'});
  const targets = book.insertSheet('Targets');
  targets.getRange(3, 1, 1, 4).setValues([['Calories (kcal)', 2300, 1950, 2500]]);
  targets.getRange(16, 1, 1, 2).setValues([['2026-12-03', 2450]]);
  const priorTargets = JSON.stringify(targets.cells);

  api.installFitatuTrigger();
  api.syncFitatuDaily({triggerUid:'daily'});

  assert.equal(JSON.stringify(targets.cells), priorTargets);
  assert.deepEqual(triggers.map(t => t.getHandlerFunction()), ['syncFitatuDaily', 'checkFitatuScheduleHealth']);
});


test('the example is repeatable and leaves live reports and sync history unchanged', () => {
  const state = mockRuntime(() => day(food('a', true)));
  state.api.runFitatuImport_('2026-12-03','2026-12-03');
  const liveSnapshot = JSON.stringify(state.sheets.get('Live Daily').cells);
  const runsSnapshot = JSON.stringify(state.sheets.get('Sync Runs').cells);
  state.api.loadFitatuExample();
  const examples = JSON.stringify(state.sheets.get('Example Daily').cells);
  state.api.loadFitatuExample();
  assert.equal(JSON.stringify(state.sheets.get('Example Daily').cells),examples);
  assert.equal(JSON.stringify(state.sheets.get('Live Daily').cells),liveSnapshot);
  assert.equal(JSON.stringify(state.sheets.get('Sync Runs').cells),runsSnapshot);
  assert.equal(state.sheets.get('Example Daily').cells[1][2],550);
  assert.equal(state.sheets.get('Example Daily').cells[1][7],260);
  assert.equal(state.sheets.get('Example Yearly').cells.length,3);
  assert.equal(state.sheets.get('Example Diary Items').cells.length,8);
});


test('report headers wrap and a refresh preserves custom column widths', () => {
  const {api,sheets} = mockRuntime(() => day(food('a', true)));
  const run = () => api.runFitatuImport_('2026-12-03','2026-12-03');
  run();
  assert.equal(sheets.get('Live Diary Items').widths.get(3), 240);
  const yearly = sheets.get('Live Yearly');
  assert.equal(yearly.widths.get(22), 145);
  yearly.setColumnWidth(3, 200);
  yearly.headerWrapped = yearly.headerResized = false;
  run();
  assert.equal(yearly.widths.get(3), 200);
  assert.ok(yearly.headerWrapped && yearly.headerResized);
});

test('a trigger event is recorded as scheduled and a synchronous run as manual', () => {
  const {api,sheets,notifications} = mockRuntime(() => day());
  api.syncFitatuDaily();
  api.syncFitatuDaily({triggerUid:'fixture'});
  const runs = sheets.get('Sync Runs').cells;
  assert.equal(runs[0][4],'Mode');
  assert.equal(runs[1][4],'Manual Apps Script');
  assert.equal(runs[0][5], 'Deferred history checks');
  assert.equal(runs[2][5], 0);
  assert.equal(runs[2][4],'Scheduled');
  assert.equal(runs[2][3],'SUCCESS');
  assert.equal(notifications.length, 0);
});

test('only a failed daily trigger sends a safe message and keeps the failed execution', () => {
  const {api, sheets, notifications} = mockRuntime(() => { throw new Error('private response body'); });
  assert.throws(() => api.syncFitatuDaily(), /CHECK_SYNC_RUNS/);
  assert.equal(notifications.length, 0);
  assert.throws(() => api.syncFitatuDaily({triggerUid:'daily'}), /CHECK_SYNC_RUNS/);
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3], 'IMPORT_FAILED');
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0][0], 'owner@example.invalid');
  assert.match(notifications[0][2], /Sync Runs/);
  assert.doesNotMatch(notifications[0][2], /private response body/);
  assert.throws(() => api.syncFitatuDaily({triggerUid:'daily'}), /CHECK_SYNC_RUNS/);
  assert.equal(notifications.length, 1);
});

test('health check warns once after 36 hours and emails once on scheduled recovery', () => {
  const {api, notifications, props} = mockRuntime(() => day());
  const event = {triggerUid:'health'};
  props.set('FITATU_SCHEDULE_INSTALLED_MS', String(Date.now() - 35 * 3600000));
  api.checkFitatuScheduleHealth(event);
  assert.equal(notifications.length, 0);
  props.set('FITATU_SCHEDULE_INSTALLED_MS', String(Date.now() - 37 * 3600000));
  api.checkFitatuScheduleHealth(event);
  api.checkFitatuScheduleHealth(event);
  assert.equal(notifications.length, 1);
  assert.match(notifications[0][2], /36 hours/);
  api.syncFitatuDaily();
  assert.equal(notifications.length, 1);
  api.syncFitatuDaily({triggerUid:'daily'});
  api.syncFitatuDaily({triggerUid:'daily'});
  assert.equal(notifications.length, 2);
  assert.match(notifications[1][1], /recovered/);
});

test('historical checks rotate rather than fetching the same ten dates', () => {
  const {api} = mockRuntime(() => day());
  const records = new Map([
    ['2026-11-01', {items:[food('present', true)]}],
    ['2026-11-03', {items:[]}]
  ]);
  const first = api.fitatuHistoryBatch_(records, '2026-11-16', null);
  const second = api.fitatuHistoryBatch_(records, '2026-11-16', first.at(-1));
  assert.equal(first.length, 10);
  assert.equal(first[0], '2026-11-02');
  assert.equal(first[1], '2026-11-03');
  assert.equal(second[0], '2026-11-12');
  assert.equal(second[4], '2026-11-02');
  assert.equal(second.includes('2026-11-01'), false);
  assert.equal(second.includes('2026-11-16'), false);
});

test('daily import fills a historical hole without deleting observed days', () => {
  const {api, sheets} = mockRuntime(key => day(food(key, true)));
  api.runFitatuImport_('2026-11-24','2026-11-24');
  api.runFitatuImport_('2026-11-26','2026-11-26');
  api.syncFitatuDaily({triggerUid:'daily'});
  const dates = sheets.get('Live Day Records').cells.slice(1).map(row => row[0]);
  assert.equal(dates.slice(0, 3).join(','), '2026-11-24,2026-11-25,2026-11-26');
  assert.equal(new Set(dates).size, dates.length);
});

test('a failed historical read leaves the current daily import and other repairs intact', () => {
  const {api, sheets, notifications} = mockRuntime(key => {
    if (key === '2026-11-24') throw new Error('private response body');
    return day(food(key, true));
  });
  api.runFitatuImport_('2026-11-23','2026-11-23');
  api.runFitatuImport_('2026-11-26','2026-11-26');
  api.syncFitatuDaily({triggerUid:'daily'});

  const dates = sheets.get('Live Day Records').cells.slice(1).map(row => row[0]);
  assert.equal(dates.includes('2026-11-24'), false);
  assert.equal(dates.includes('2026-11-25'), true);
  assert.equal(dates.at(-1), '2026-12-03');
  const runs = sheets.get('Sync Runs').cells;
  assert.equal(runs.at(-2).slice(1).join(','), '2026-11-24,2026-11-24,HISTORY_RECHECK_DEFERRED,Historical recheck');
  assert.equal(runs.at(-1)[3], 'SUCCESS');
  assert.equal(runs.at(-1)[5], 1);
  assert.equal(notifications.length, 0);
});

test('log formatting does not turn a successful import into an alert', () => {
  const {api, book, notifications} = mockRuntime(() => day());
  const log = book.insertSheet('Sync Runs');
  log.autoResizeRows = () => { throw Error('Layout unavailable'); };
  api.syncFitatuDaily({triggerUid:'daily'});
  assert.equal(log.widths.get(4), 245);
  assert.equal(log.cells.at(-1)[3], 'SUCCESS');
  assert.equal(notifications.length, 0);
});

test('an upgraded log counts all deferred dates and resets on recovery', () => {
  let offline = true;
  const {api, book, sheets, notifications} = mockRuntime(key => {
    if (offline && key === '2026-11-24') throw new Error('unavailable');
    return day(food(key, true));
  });
  const log = book.insertSheet('Sync Runs');
  log.setColumnWidth(4, 280);
  log.appendRow(['Timestamp', 'From', 'Through', 'Status', 'Mode']);
  api.runFitatuImport_('2026-11-23','2026-11-23');
  api.runFitatuImport_('2026-11-25','2026-11-29');
  api.syncFitatuDaily({triggerUid:'daily'});
  assert.equal(log.cells[0][5], 'Deferred history checks');
  assert.equal(log.widths.get(4), 280);
  assert.ok(log.headerWrapped && log.headerResized);
  assert.equal(log.cells.at(-1)[5], 1);
  offline = false;
  api.syncFitatuDaily({triggerUid:'daily'});
  assert.equal(log.cells.at(-1)[5], 0);
  assert.ok(sheets.get('Live Day Records').cells.some(row => row[0] === '2026-11-24'));
  assert.equal(notifications.length, 0);
});

test('the one-time probe logs its trigger execution and leaves the daily trigger intact', () => {
  const {api,sheets,triggers} = mockRuntime(() => day());
  api.installFitatuTrigger();
  api.scheduleFitatuProbe();
  api.scheduleFitatuProbe();
  assert.throws(() => api.runFitatuScheduledProbe(), /REQUIRES_TRIGGER/);
  const probe = triggers.find(t => t.getHandlerFunction() === 'runFitatuScheduledProbe');
  assert.equal(probe.delay,60000);
  assert.equal(triggers.length,3);
  api.runFitatuScheduledProbe({triggerUid:probe.getUniqueId()});
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3],'SUCCESS');
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[4],'Scheduled probe');
  assert.deepEqual(triggers.map(t => t.getHandlerFunction()), ['syncFitatuDaily', 'checkFitatuScheduleHealth']);
});

test('whitespace is missing and explicit zero survives every reporting period', () => {
  const {nutritionReports} = vm.runInNewContext(src + '\n({nutritionReports})');
  const date = '2026-12-03';
  const record = model.parseFitatuDay_(day({
    ...food('a', true), energy: '  ', protein: '', fat: 0,
    carbohydrate: '0', weight: '\t', fiber: ' 2.5 '
  }), date);
  assert.equal(record.items[0].weight, null);
  const reports = nutritionReports(new Map([[date, record]]), date, date);
  for (const group of ['planned', 'eaten']) {
    for (const [metric, expected] of Object.entries({
      energy: null, protein: null, fat: 0, carbohydrate: 0, fiber: 2.5
    })) {
      assert.equal(reports.daily[0][group][metric], expected);
      for (const period of ['weekly', 'monthly', 'quarterly', 'yearly']) {
        const summary = reports[period][0][group][metric];
        assert.equal(summary.average, expected);
        assert.equal(summary.observedDays, expected === null ? 0 : 1);
      }
    }
  }
  assert.throws(() => model.parseFitatuDay_(day({...food('b'), energy: 'oops'}), date),
    /INVALID_NUTRIENT/);
});

test('the offline plan wraps once, skips populated days and is repeatable', () => {
  const plan = vm.runInNewContext(src + '\nfitatuPlan_');
  const saved = new Map([['2024-02-27', {items:[{energy:0}]}]]);
  const args = [saved, '2024-03-01', '2024-03-02', true, '2024-02-28'];
  const first = plan(...args);
  assert.deepEqual([...first.recent], ['2024-03-01','2024-03-02']);
  assert.deepEqual([...first.history], ['2024-02-29','2024-02-28']);
  assert.equal(first.nextCursor, '2024-02-28');
  assert.deepEqual(plan(...args), first);
  assert.equal(plan(saved, args[1], args[2], false).nextCursor, undefined);
  assert.equal(saved.size, 1);
});
