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

function mockRuntime(fetchDay) {
  const sheets = new Map(), props = new Map(), triggers = [];
  let verifyFailure = false;
  let nextTrigger = 0;
  function sheet(name) {
    const cells = [];
    let frozen = 0;
    return {
      getLastRow: () => cells.length,
      getMaxRows: () => 1000,
      setFrozenRows: value => { frozen = value; },
      getFrozenRows: () => frozen,
      appendRow: values => cells.push([...values]),
      getRange(row, col, many, width) {
        const r = row - 1, c = col - 1;
        const range = {
          setNumberFormat: () => range,
          setFontWeight: () => range,
          setBackgrounds: () => range,
          setValues(values) {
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
          timeBased: () => builder, everyDays: () => builder, atHour: () => builder,
          inTimezone: () => builder,
          after: milliseconds => {delay = milliseconds; return builder;},
          create: () => triggers.push({getHandlerFunction: () => handler, getUniqueId: () => id, delay})
        };
        return builder;
      }
    },
    testFetch: fetchDay
  });
  const api = vm.runInContext(src + '\nfetchFitatuDay_=testFetch; ({runFitatuImport_, installFitatuTrigger, recentFitatuRange_, loadFitatuExample, syncFitatuDaily, scheduleFitatuProbe, runFitatuScheduledProbe})',ctx);
  return {api, sheets, triggers, failReportRead: flag => {verifyFailure=flag;}};
}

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

test('installing the daily trigger twice keeps only one and selects completed days', () => {
  const {api,triggers} = mockRuntime(() => day());
  api.installFitatuTrigger();
  api.installFitatuTrigger();
  assert.equal(triggers.length,1);
  assert.equal(triggers[0].getHandlerFunction(),'syncFitatuDaily');
  assert.equal(api.recentFitatuRange_().join(','),'2026-11-27,2026-12-03');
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


test('a trigger event is recorded as scheduled and a synchronous run as manual', () => {
  const {api,sheets} = mockRuntime(() => day());
  api.syncFitatuDaily();
  api.syncFitatuDaily({triggerUid:'fixture'});
  const runs = sheets.get('Sync Runs').cells;
  assert.equal(runs[0][4],'Mode');
  assert.equal(runs[1][4],'Manual Apps Script');
  assert.equal(runs[2][4],'Scheduled');
  assert.equal(runs[2][3],'SUCCESS');
});


test('the one-time probe logs its trigger execution and leaves the daily trigger intact', () => {
  const {api,sheets,triggers} = mockRuntime(() => day());
  api.installFitatuTrigger();
  api.scheduleFitatuProbe();
  api.scheduleFitatuProbe();
  assert.throws(() => api.runFitatuScheduledProbe(), /REQUIRES_TRIGGER/);
  const probe = triggers.find(t => t.getHandlerFunction() === 'runFitatuScheduledProbe');
  assert.equal(probe.delay,60000);
  assert.equal(triggers.length,2);
  api.runFitatuScheduledProbe({triggerUid:probe.getUniqueId()});
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[3],'SUCCESS');
  assert.equal(sheets.get('Sync Runs').cells.at(-1)[4],'Scheduled probe');
  assert.equal(triggers.length,1);
  assert.equal(triggers[0].getHandlerFunction(),'syncFitatuDaily');
});
