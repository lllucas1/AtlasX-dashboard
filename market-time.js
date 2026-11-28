/* UTC interval definitions and aggregation of exchange candles. */
const AtlasTime = (() => {
  const DAY = 86400;
  const groups = [
    ['Seconds', [1, 5, 10, 15, 30, 45]],
    ['Minutes', [1, 2, 3, 5, 10, 15, 20, 30, 45].map(n => n * 60)],
    ['Hours', [1, 2, 3, 4, 6, 8, 12].map(n => n * 3600)],
    ['Days and longer', [DAY, 2 * DAY, 3 * DAY, '1W', '2W', '1M', '3M', '6M', '12M']],
  ];
  const native = [DAY, 21600, 3600, 900, 300, 60];

  function label(interval) {
    if (typeof interval === 'string') return interval;
    if (interval % DAY === 0) return interval / DAY + 'D';
    if (interval % 3600 === 0) return interval / 3600 + 'h';
    if (interval >= 60) return interval / 60 + 'm';
    return interval + 's';
  }
  function bucket(time, interval) {
    if (typeof interval === 'number') return Math.floor(time / interval) * interval;
    const period = Number(interval.slice(0, -1));
    if (interval.endsWith('W')) {
      const monday = 4 * DAY; // Monday, 5 January 1970 UTC
      return Math.floor((time - monday) / (period * 7 * DAY)) * period * 7 * DAY + monday;
    }
    const date = new Date(time * 1000);
    const month = (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth();
    const start = Math.floor(month / period) * period;
    return Date.UTC(1970, start, 1) / 1000;
  }
  function source(interval) {
    return typeof interval === 'string' ? DAY : native.find(value => interval % value === 0);
  }
  function aggregate(bars, interval) {
    const result = [];
    for (const bar of bars) {
      const time = bucket(bar.time, interval);
      const last = result.at(-1);
      if (last?.time === time) {
        last.high = Math.max(last.high, bar.high);
        last.low = Math.min(last.low, bar.low);
        last.close = bar.close;
      } else {
        result.push({...bar, time});
      }
    }
    return result;
  }
  return {DAY, groups, label, bucket, source, aggregate};
})();

if (typeof module !== 'undefined') module.exports = AtlasTime;
