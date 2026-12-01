const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { euro, sortRace, initials, checkpoint, nextCheck, dailyAverage } = require('./app-helpers');

test('formats euro amounts, including signs, cents and thousands', () => {
  assert.equal(euro(500), '€500,00');
  assert.equal(euro(-1234.5), '−€1.234,50');
  assert.equal(euro(511.63, { signed: true }), '+€511,63');
  assert.equal(euro(0, { signed: true }), '€0,00');
  assert.equal(euro(54136.7, { cents: false }), '€54.137');
  assert.equal(euro(null), 'Unavailable');
});

test('ranks by profit, smallest drop or busts with profit as tie-breaker', () => {
  const rows = [
    { id: 'R1', lifetime_pnl_eur: 7, worst_drop_pct: 9, busts: 1 },
    { id: 'R2', lifetime_pnl_eur: 2, worst_drop_pct: 1, busts: 2 },
    { id: 'R3', lifetime_pnl_eur: 10, worst_drop_pct: 4, busts: 2 }
  ];
  const ids = rows => rows.map(row => row.id);
  assert.deepEqual(ids(sortRace(rows, 'profit')), ['R3', 'R1', 'R2']);
  assert.deepEqual(ids(sortRace(rows, 'safest')), ['R2', 'R3', 'R1']);
  assert.deepEqual(ids(sortRace(rows, 'busts')), ['R3', 'R2', 'R1']);
  assert.deepEqual(ids(rows), ['R1', 'R2', 'R3']);
});

test('derives initials from the first two words or a single name', () => {
  assert.equal(initials(' Main   bot '), 'MB');
  assert.equal(initials('Scout'), 'SC');
  assert.equal(initials('MACD trend follow'), 'MT');
});

test('tracks the active checkpoint through the judging dates in UTC', () => {
  const on = date => checkpoint(Date.parse(date));
  assert.deepEqual(on('2026-11-25'), {
    target: Date.parse('2026-12-23'), days: 28, progress: 0, complete: false
  });
  assert.equal(on('2026-11-24').progress, 0);
  assert.equal(on('2026-12-09').progress, 0.5);
  assert.equal(on('2026-12-23T23:59:59Z').days, 0);
  assert.equal(on('2026-12-24').target, Date.parse('2027-02-25'));
  assert.equal(on('2027-02-26').target, Date.parse('2027-05-25'));
  assert.deepEqual(on('2027-05-26'), {
    target: Date.parse('2027-05-25'), days: 0, progress: 1, complete: true
  });
});

test('counts down to minute 37 UTC and wraps after the check', () => {
  const at = time => nextCheck(Date.parse(`2026-12-01T${time}Z`));
  assert.equal(at('18:36:00'), '01:00');
  assert.equal(at('18:36:59.500'), '00:01');
  assert.equal(at('18:37:00'), '00:00');
  assert.equal(at('18:37:01'), '59:59');
  assert.equal(at('23:59:00'), '38:00');
});

test('averages only the most recent 200 completed UTC candles', () => {
  const daySeconds = 86_400;
  const today = Date.parse('2026-12-01') / 1000;
  const candles = Array.from({ length: 202 }, (_, age) => [
    today - age * daySeconds, 0, 0, 0, age === 0 ? 999 : age, 0
  ]).reverse();
  assert.equal(dailyAverage(candles, today * 1000 + 1000), 100.5);
  assert.throws(() => dailyAverage(candles.slice(-10), today * 1000), /Missing daily closes/);
});

test('keeps the inline helper fallback in sync with the tested module', () => {
  const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
  assert.ok(read('app.html').includes(`if (!window.AtlasXHelpers) {\n${read('app-helpers.js')}}`));
});
