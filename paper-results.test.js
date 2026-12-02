const assert = require('node:assert/strict');
const test = require('node:test');
const {pnlSeries, priceSeries} = require('./paper-results');

const start = '2026-12-01T10:00:00Z';
const first = '2026-12-01T11:00:00Z';
const next = '2026-12-01T12:00:00Z';
const stamp = date => Date.parse(date) / 1000;

test('all closed trades affect the right arm, including same-second losses', () => {
  const closed = [
    {arm: 'M1', exit_utc: next, net_return: .5},
    {arm: 'M1', exit_utc: first, net_return: -1},
    {arm: 'M2', exit_utc: first, net_return: -.25},
    {arm: 'M1', exit_utc: first, net_return: -.5},
  ];
  const expectedStart = {time: stamp(start), value: 0};
  assert.deepEqual(pnlSeries(closed, start, 10), [
    [expectedStart, {time: stamp(first), value: -15}, {time: stamp(next), value: -10}],
    [expectedStart, {time: stamp(first), value: -2.5}],
    [expectedStart],
  ]);
});

test('recorded price chart keeps a zero-value rug exit and leaves missing prices out', () => {
  const trade = {entry_utc: start, entry_price: .000001, exit_utc: next, exit_price: 0,
    marks: [{utc: first, price_usd: null}, {utc: next, price_usd: .0000002}]};
  assert.deepEqual(priceSeries(trade), [{time: stamp(start), value: .000001}, {time: stamp(next), value: 0}]);
});
