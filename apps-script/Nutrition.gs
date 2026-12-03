const NUTRIENTS = ['energy', 'protein', 'fat', 'carbohydrate', 'fiber'];
const PLAN_GROUPS = ['planned', 'eaten'];

function diaryDate(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    throw new Error('INVALID_DIARY_DATE');
  }
  const date = new Date(key + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== key) {
    throw new Error('INVALID_DIARY_DATE');
  }
  return date;
}

function dailyNutrition(key, observation) {
  diaryDate(key);
  const items = observation?.items;
  if (observation && !Array.isArray(items)) throw new Error('INVALID_DAY_SCHEMA');
  const status = !observation ? 'No data' : items.length ? 'Has data' : 'Empty diary';
  const values = {};
  for (const group of PLAN_GROUPS) {
    const knownGroup = items?.length && items.every(item => typeof item[group] === 'boolean');
    const included = knownGroup ? items.filter(item => item[group]) : [];
    values[group] = Object.fromEntries(NUTRIENTS.map(metric => {
      const knownMetric = knownGroup && included.every(item => Number.isFinite(item[metric]));
      const amount = knownMetric ? included.reduce((sum, item) => sum + item[metric], 0) : null;
      return [metric, amount];
    }));
  }
  return {date: key, status, ...values};
}

function periodKeys(date) {
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const iso = date.toISOString();
  const quarter = 1 + Math.floor(date.getUTCMonth() / 3);
  return [monday.toISOString().slice(0, 10), iso.slice(0, 7), iso.slice(0, 4) + ' Q' + quarter, iso.slice(0, 4)];
}

function nutritionReports(observations, from, through) {
  const first = diaryDate(from), last = diaryDate(through);
  if (first > last) throw new Error('INVALID_DATE_RANGE');
  const buckets = Array.from({length: 4}, () => new Map());
  const daily = [];
  for (let date = new Date(first); date <= last; date.setUTCDate(date.getUTCDate() + 1)) {
    const key = date.toISOString().slice(0, 10);
    const day = dailyNutrition(key, observations.get(key));
    daily.push(day);
    periodKeys(date).forEach((period, index) => {
      const map = buckets[index];
      if (!map.has(period)) map.set(period, []);
      map.get(period).push(day);
    });
  }
  const reports = buckets.map(map => Array.from(map, ([period, days]) => {
    const result = {period, calendarDays: days.length};
    for (const group of PLAN_GROUPS) {
      result[group] = Object.fromEntries(NUTRIENTS.map(metric => {
        const numbers = days.map(day => day[group][metric]).filter(Number.isFinite);
        const average = numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null;
        return [metric, {average, observedDays: numbers.length}];
      }));
    }
    return result;
  }));
  const [weekly, monthly, quarterly, yearly] = reports;
  return {daily, weekly, monthly, quarterly, yearly};
}
