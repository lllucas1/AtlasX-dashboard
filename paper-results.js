(() => {
  const arms = ['M1', 'M2', 'M3'];
  const colors = ['#8fd9b6', '#eba36f', '#a8a6ef'];
  const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 6 });
  const utc = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
  const time = stamp => Math.floor(Date.parse(stamp) / 1000);

  function pnlSeries(closed, start, stake) {
    const ordered = [...closed].sort((a, b) => time(a.exit_utc) - time(b.exit_utc));
    return arms.map(arm => {
      let total = 0;
      const points = new Map([[time(start), 0]]);
      for (const trade of ordered) {
        if (trade.arm !== arm || !Number.isFinite(trade.net_return)) continue;
        total += trade.net_return * stake;
        points.set(time(trade.exit_utc), total);
      }
      return [...points].filter(([stamp]) => Number.isFinite(stamp)).map(([time, value]) => ({time, value}));
    });
  }

  function priceSeries(trade) {
    const points = new Map([[time(trade.entry_utc), trade.entry_price]]);
    for (const mark of trade.marks ?? []) {
      if (Number.isFinite(mark.price_usd)) points.set(time(mark.utc), mark.price_usd);
    }
    if (trade.exit_utc) points.set(time(trade.exit_utc), trade.exit_price);
    return [...points].filter(([stamp, value]) => Number.isFinite(stamp) && Number.isFinite(value))
      .sort(([a], [b]) => a - b).map(([time, value]) => ({time, value}));
  }

  const identity = trade => [trade.arm, trade.network, trade.token, trade.entry_utc].join('/');
  const tokenName = trade => (typeof trade.symbol === 'string' && trade.symbol.trim()) || trade.token;
  const screens = new WeakMap();

  function mount(container) {
    container.innerHTML = `
      <div class="paper-plot-head"><h3>Memecoin results</h3><button type="button" data-reset hidden>Back to all bots</button></div>
      <p data-legend></p>
      <div class="paper-plot" role="img"></div>
      <p class="paper-chart-status" data-chart-status></p>
      <div class="paper-filters">
        <label>Bot <select data-arm><option value="">All bots</option><option value="M1">M1 Scout</option><option value="M2">M2 Random</option><option value="M3">M3 Everything</option></select></label>
        <label>Result <select data-result><option value="">All picks</option><option value="loss">Losses</option><option value="closed">Closed</option><option value="open">Open</option></select></label>
        <a href="meme.json" download>Download results</a>
      </div>
      <p class="paper-count" data-count aria-live="polite"></p>
      <ul class="paper-picks"></ul>
      <button type="button" data-more hidden>Show more picks</button>`;
    const get = selector => container.querySelector(selector);
    const plot = get('.paper-plot');
    const status = get('[data-chart-status]');
    const reset = get('[data-reset]');
    const arm = get('[data-arm]'), result = get('[data-result]'), more = get('[data-more]');
    const list = get('.paper-picks');
    let study, picks, selected, limit = 50, chart, series = [];

    function paintChart(move) {
      const trade = picks.find(pick => identity(pick) === selected);
      const points = trade ? [priceSeries(trade)] : pnlSeries(study.closed, study.started_utc, study.stake_eur);
      const title = get('h3');
      title.textContent = trade ? tokenName(trade) + ' · observed price' : 'Realized P&L by bot';
      title.tabIndex = -1;
      reset.hidden = !trade;
      const legend = get('[data-legend]');
      legend.replaceChildren();
      if (!trade) {
        for (const [i, id] of arms.entries()) {
          const label = document.createElement('span');
          const row = study.rows.find(row => row.arm === id);
          label.style.color = colors[i];
          label.textContent = (row?.name ?? id) + ' ' + euro.format(points[i].at(-1)?.value ?? 0);
          legend.append(label);
        }
      }
      const hasData = trade ? points[0].length > 0 : study.closed.length > 0;
      plot.hidden = !hasData;
      plot.setAttribute('aria-label', trade ? 'Recorded token price in USD' : 'Cumulative realized profit and loss in euros');
      status.textContent = hasData ? (trade
        ? `${points[0].length} recorded price points · USD${trade.reason === 'rug' ? ' · paper exit valued at $0' : ''}`
        : 'Closed picks after fees · euros') : 'The chart appears after the first closed pick.';
      if (hasData && window.LightweightCharts) {
        chart ??= LightweightCharts.createChart(plot, {
          autoSize: true,
          layout: {background: {color: 'transparent'}, textColor: '#a5a09a'},
          grid: {vertLines: {visible: false}, horzLines: {color: '#ffffff12'}},
          timeScale: {timeVisible: true, borderVisible: false},
          rightPriceScale: {borderVisible: false},
          handleScroll: {mouseWheel: false, vertTouchDrag: false},
          handleScale: {mouseWheel: false},
        });
        for (const line of series) chart.removeSeries(line);
        const precision = trade ? Math.min(12, Math.max(2, 3 - Math.floor(Math.log10(trade.entry_price)))) : 2;
        series = points.map((values, i) => {
          const line = chart.addLineSeries({
            color: colors[i], lineWidth: 2, priceLineVisible: false, pointMarkersVisible: Boolean(trade),
            lineType: trade ? LightweightCharts.LineType.Simple : LightweightCharts.LineType.WithSteps,
            priceFormat: {type: 'custom', formatter: value => (trade ? usd : euro).format(value), minMove: 10 ** -precision},
          });
          line.setData(values);
          return line;
        });
        chart.timeScale().fitContent();
      } else if (hasData) {
        plot.hidden = true;
        status.textContent = 'Chart unavailable. Recorded picks are listed below.';
      }
      if (move) {
        title.focus({preventScroll: true});
        title.scrollIntoView({block: 'nearest'});
      }
    }

    function paintPicks() {
      const rows = picks.filter(pick => (!arm.value || arm.value === pick.arm) &&
        (result.value === '' || (result.value === 'closed' && pick.exit_utc) ||
          (result.value === 'open' && !pick.exit_utc) || (result.value === 'loss' && pick.net_return < 0)));
      const losses = rows.filter(pick => pick.net_return < 0).length;
      get('[data-count]').textContent = rows.length ? `${rows.length} picks · ${losses} losses · newest first` : 'No matching picks.';
      more.hidden = limit >= rows.length;
      const items = rows.slice(0, limit).map(pick => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        const outcome = document.createElement('span');
        const desc = document.createElement('small');
        button.type = 'button';
        button.textContent = tokenName(pick);
        button.title = pick.token;
        button.setAttribute('aria-label', 'Show price chart for ' + tokenName(pick) + ', ' + pick.arm);
        button.onclick = () => { selected = identity(pick); paintChart(true); };
        outcome.textContent = pick.exit_utc ? euro.format(pick.net_return * study.stake_eur) : 'Open';
        outcome.className = pick.net_return < 0 ? 'paper-loss' : pick.net_return > 0 ? 'paper-gain' : '';
        const reason = pick.reason ? ' · ' + pick.reason.replaceAll('_', ' ') : '';
        desc.textContent = pick.arm + ' · ' + pick.network + ' · ' +
          utc.format(Date.parse(pick.exit_utc ?? pick.entry_utc)) + ' UTC' + reason;
        li.append(button, outcome, desc);
        return li;
      });
      list.replaceChildren(...items);
    }

    arm.onchange = result.onchange = () => { limit = 50; paintPicks(); };
    more.onclick = () => {
      const firstNew = limit;
      limit += 50;
      paintPicks();
      list.children[firstNew]?.querySelector('button').focus();
    };
    reset.onclick = () => { selected = null; paintChart(true); };

    return next => {
      if (study === next || (study?.saved_at_utc && study.saved_at_utc === next.saved_at_utc)) return;
      study = next;
      picks = [...study.closed, ...study.open].sort((a, b) =>
        Date.parse(b.exit_utc ?? b.entry_utc) - Date.parse(a.exit_utc ?? a.entry_utc));
      paintChart(false);
      paintPicks();
    };
  }

  function renderMemecoins(container, study) {
    container.hidden = !Array.isArray(study?.closed) || !Array.isArray(study?.open);
    if (container.hidden) return;
    if (!screens.has(container)) screens.set(container, mount(container));
    screens.get(container)(study);
  }

  if (typeof module === 'object' && module.exports) module.exports = {pnlSeries, priceSeries};
  else window.AtlasPaperResults = {renderMemecoins};
})();
