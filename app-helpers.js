(() => {
  const decimal = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const whole = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
  const day = 86_400_000;
  const hour = 3_600_000;
  const raceStart = Date.parse('2026-11-25');
  const checkpoints = ['2026-12-23', '2027-02-25', '2027-05-25'].map(Date.parse);

  function euro(value, { signed = false, cents = true } = {}) {
    if (value == null || !Number.isFinite(Number(value))) return 'Unavailable';
    const amount = Number(value);
    const sign = amount < 0 ? '−' : signed && amount > 0 ? '+' : '';
    const format = cents ? decimal : whole;
    return sign + '€' + format.format(Math.abs(amount));
  }

  function sortRace(rows, mode) {
    const profit = (a, b) => b.lifetime_pnl_eur - a.lifetime_pnl_eur;
    const safest = (a, b) => a.worst_drop_pct - b.worst_drop_pct;
    const busts = (a, b) => b.busts - a.busts || profit(a, b);
    return [...rows].sort({ profit, safest, busts }[mode] || profit);
  }

  function initials(name) {
    const words = name.trim().split(/\s+/);
    return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2))
      .toUpperCase();
  }

  function checkpoint(now = Date.now()) {
    const index = checkpoints.findIndex(date => date + day > now);
    const target = index < 0 ? checkpoints.at(-1) : checkpoints[index];
    const start = index === 0 ? raceStart : checkpoints[index < 0 ? 1 : index - 1];
    return {
      target,
      days: Math.max(0, Math.ceil((target - now) / day)),
      progress: Math.max(0, Math.min(1, (now - start) / (target - start))),
      complete: index < 0
    };
  }

  function nextCheck(now = Date.now()) {
    const minute37 = 37 * 60_000;
    const remaining = (minute37 - (now % hour) + hour) % hour;
    const seconds = Math.ceil(remaining / 1000);
    return [Math.floor(seconds / 60), seconds % 60]
      .map(part => String(part).padStart(2, '0')).join(':');
  }

  function dailyAverage(candles, now = Date.now()) {
    const today = Math.floor(now / day) * day / 1000;
    const completed = candles.filter(candle => candle[0] < today)
      .sort((a, b) => b[0] - a[0]).slice(0, 200);
    if (completed.length < 200 || completed.some(candle => !Number.isFinite(candle[4]))) {
      throw new Error('Missing daily closes');
    }
    return completed.reduce((sum, candle) => sum + candle[4], 0) / completed.length;
  }

  const helpers = { euro, sortRace, initials, checkpoint, nextCheck, dailyAverage };
  if (typeof module === 'object' && module.exports) module.exports = helpers;
  else window.AtlasXHelpers = helpers;
})();
