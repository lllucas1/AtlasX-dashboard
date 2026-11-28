const test = require('node:test');
const assert = require('node:assert/strict');
const {DAY, groups, bucket, source, aggregate} = require('./market-time.js');

const utc = value => Date.parse(value) / 1000;
const bar = (time, open, high, low, close) => ({time, open, high, low, close});

test('the picker has unique intervals with an exact Coinbase source', () => {
  const definitions = groups.flatMap(([, options]) => options);
  assert.equal(definitions.length, 31);
  assert.equal(new Set(definitions).size, definitions.length);
  for (const interval of definitions) {
    if (typeof interval === 'string') assert.equal(source(interval), DAY);
    else if (interval >= 60) assert.equal(interval % source(interval), 0);
  }
});

test('aggregation uses traded opens and closes and leaves empty buckets absent', () => {
  const bars = [bar(61, 5, 7, 4, 6), bar(64, 6, 9, 5, 8), bar(72, 3, 4, 2, 3)];
  assert.deepEqual(aggregate(bars, 5), [bar(60, 5, 9, 4, 8), bar(70, 3, 4, 2, 3)]);
  assert.equal(bars[0].time, 61);
});

test('weekly and calendar buckets use UTC Mondays and true month boundaries', () => {
  assert.equal(bucket(utc('2028-02-29T23:59:59Z'), '1M'), utc('2028-02-01T00:00:00Z'));
  assert.equal(bucket(utc('2028-12-31T14:00:00Z'), '3M'), utc('2028-10-01T00:00:00Z'));
  assert.equal(bucket(utc('2028-12-31T14:00:00Z'), '6M'), utc('2028-07-01T00:00:00Z'));
  assert.equal(bucket(utc('2027-03-28T23:59:59Z'), '1W'), utc('2027-03-22T00:00:00Z'));
  assert.equal(bucket(utc('2027-03-29T00:00:00Z'), '1W'), utc('2027-03-29T00:00:00Z'));
});
