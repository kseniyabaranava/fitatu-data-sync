const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/Nutrition.gs'), 'utf8');
const {dailyNutrition, nutritionReports} = vm.runInNewContext(src + '\n({dailyNutrition, nutritionReports})');

test('planned and eaten totals overlap and preserve unknown values', () => {
  const day = dailyNutrition('2026-12-28', {items: [
    {planned: true, eaten: true, energy: 100, fiber: null},
    {planned: true, eaten: false, energy: 40, fiber: 2},
  ]});
  assert.equal(day.planned.energy, 140);
  assert.equal(day.eaten.energy, 100);
  assert.equal(day.planned.fiber, null);
  const uncertain = dailyNutrition('2026-12-28', {items: [{planned: true, energy: 5}]});
  assert.equal(uncertain.eaten.energy, null);
});

test('recorded zero, missing dates and empty periods survive aggregation', () => {
  const records = new Map([
    ['2026-12-27', {items: [{planned: true, eaten: true, energy: 100, protein: 10}]}],
    ['2026-12-28', {items: [{planned: true, eaten: false, energy: 0}]}],
    ['2026-12-29', {items: []}],
  ]);
  const result = nutritionReports(records, '2026-12-27', '2027-01-11');
  assert.equal(result.daily[2].status, 'Empty diary');
  assert.equal(result.daily[3].status, 'No data');
  assert.equal(result.yearly[0].planned.energy.average, 50);
  assert.equal(result.yearly[0].planned.energy.observedDays, 2);
  assert.equal(result.yearly[0].planned.protein.observedDays, 1);
  assert.equal(result.monthly[1].planned.energy.average, null);
  assert.equal(result.weekly[1].period, '2026-12-28');
  assert.equal(result.quarterly[1].period, '2027 Q1');
  assert.equal(result.yearly[1].calendarDays, 11);
});

test('invalid calendar keys and reversed ranges fail before aggregation', () => {
  assert.throws(() => dailyNutrition('2026-02-29', null), /INVALID_DIARY_DATE/);
  assert.throws(() => nutritionReports(new Map(), '2026-12-31', '2026-12-30'), /INVALID_DATE_RANGE/);
});
