# AtlasX live dashboard

Public page for the AtlasX **paper** bot: live BTC/ETH prices from Coinbase, the 200-day averages the bot trades on, its paper holdings and trades. No keys, no real money.

- `index.html`: the page. It fetches prices in the browser straight from Coinbase's public API.
- `state.json`: the paper bot's saved state, pushed by the private AtlasX repo's workflow after each daily run.

The chart offers preset time intervals from one second to twelve months. The interval picker groups them by scale. Coinbase supplies the native candles and recent trades. Other intervals are grouped in UTC, and second intervals cover the recent trade window. Use the coin picker for race markets, the trade selector for a portfolio's markers, and **Reset view** to return to recent candles. Gold uses Coinbase's PAXG-USD book. The paper trade amounts remain in EUR.

TradingView Lightweight Charts 4.1.3 is served from `vendor/`. Its license and notice accompany the original distribution.

Run the interval tests with `node --test market-time.test.js`.

Open `app.html` in Telegram or a browser for the AtlasX paper-trading Mini App.
Run the Mini App helper tests with `node --test app.test.js`.
