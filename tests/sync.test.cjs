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
