# Stock Price Generator

Generates synthetic stock price series from stochastic price models. Use it to feed charts, tests, demos, backtests, and simulations with realistic-looking data, including OHLCV candles on a real trading calendar, without a market data source.

Try it in the browser on the [demo page](https://ruthgyeul.github.io/stockPriceGenerator/).

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Core concepts](#core-concepts)
- [API reference](#api-reference)
- [Algorithms](#algorithms)
- [Integrations](#integrations)
- [Recipes](#recipes)
- [Compatibility and policies](#compatibility-and-policies)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

- Generate a whole price series at once with `getStockPrices`, or OHLCV candles with `getCandles`
- Stream prices on a timer with `getContStockPrices`, as iterators with `iteratePrices` and `streamPrices`, or as a web `ReadableStream` with `createPriceStream`
- Five price models: Random Walk, Geometric Brownian Motion (GBM), Ornstein-Uhlenbeck (OU), Merton jump-diffusion, and GARCH(1,1) volatility clustering, plus ready-made market scenarios and your own model functions
- Fat-tailed Student-t shocks, and scheduled events: one-off price shocks and trading halts
- Trading calendar: timestamps, timeframes from 1 minute to 1 week, weekends, holidays, trading hours, and time zones
- Market rules: exchange tick sizes (with a Korea Exchange preset) and daily price limits
- Price bounds (`min` / `max`), delisting, a fixed end price, and precise output rounding
- Reproducible output with a `seed`, and typed option errors
- Analysis helpers: simple and log returns, realized volatility, and maximum drawdown
- Integrations: lightweight-charts and ApexCharts adapters, a mock price server with server-sent events and WebSocket, a command-line tool, and a React hook
- ES modules, CommonJS, and bundled TypeScript types, with no runtime dependencies

## Requirements

- Node.js 22.x or 24.x (active and maintenance LTS releases)

## Installation

```bash
npm install stockprice-generator
```

## Quick start

### Generate a series

```javascript
import { getStockPrices } from 'stockprice-generator';

const result = getStockPrices({
  startPrice: 10000,
  length: 100,
  volatility: 0.1,
  drift: 0.05,
  algorithm: 'GBM'
});

console.log(result.data); // all prices, starting with the start price
console.log(result.price); // the last price
console.log(result.previousPrice); // the price before the last one
```

With CommonJS, load the same functions with `require`:

```javascript
const { getStockPrices, getContStockPrices } = require('stockprice-generator');
```

### Generate candles

```javascript
import { getCandles } from 'stockprice-generator';

const { candles } = getCandles({
  startPrice: 72000,
  length: 60, // 60 daily candles
  startDate: '2026-01-02',
  skipWeekends: true,
  tickSize: 'KRX',
  seed: 1
});

// [{ open, high, low, close, volume, timestamp }, ...]
```

### Stream prices

```javascript
import { streamPrices } from 'stockprice-generator';

for await (const tick of streamPrices({ startPrice: 10000, interval: 1000 })) {
  console.log(tick.price, `${tick.changePercent.toFixed(2)}%`);
  if (tick.tick === 10) break;
}
```

The callback-based generator is still available:

```javascript
import { getContStockPrices } from 'stockprice-generator';

const generator = getContStockPrices({
  startPrice: 10000,
  interval: 1000, // one price per second
  onPrice: (price, previousPrice) => {
    console.log(`New price: ${price} (was ${previousPrice})`);
  }
});

generator.start();

// Later
generator.stop();
```

## Core concepts

### Time and units

`volatility` and `drift` are annualized rates, so they keep their meaning whatever the size of a step. How long a step is comes from, in order:

1. `stepsPerYear`, when it is set;
2. otherwise the `timeframe` and calendar: `'1d'` gives 365 steps a year, `'1h'` gives 8760, and with `skipWeekends` or `tradingHours` only trading days and bars inside the session are counted (for example 261 weekday steps a year);
3. otherwise one day of a 365-day year.

The continuous generator's `interval` is wall-clock time between emitted prices and does not change the model's step.

`volatility` is the standard deviation of log returns for `GBM`, `OU`, and the diffusion part of `JumpDiffusion`. `RandomWalk` draws uniform shocks, so its realized volatility is about `volatility / √3` (roughly 58% of the value given).

### Trading calendar

Set `startDate` to get a timestamp (epoch milliseconds) for every price. Prices are spaced by `timeframe` (`'1m'`, `'5m'`, `'15m'`, `'30m'`, `'1h'`, `'4h'`, `'1d'`, or `'1w'`), and calendar options shape the timestamps:

- `skipWeekends` and `holidays` drop closed days. Holidays are `YYYY-MM-DD` dates, or Dates and epoch milliseconds that close the local day they fall on.
- `tradingHours: { open: '09:00', close: '15:30' }` keeps intraday bars inside the session and resumes at the next trading day's open; daily and weekly bars land on the open.
- `timeZone` (an IANA name such as `'Asia/Seoul'`, default `'UTC'`) is the zone weekends, holidays, and trading hours are read in. Daily steps keep their wall-clock time across daylight saving changes.

Without `startDate`, no timestamps are produced, but `timeframe` and the calendar options still set the length of a step.

### Seeds

Without a `seed`, every call produces a different series. With a `seed`, the same options always produce the same series in every API: the continuous generator, iterators, and streams emit the same prices, tick for tick, as `getStockPrices`. Seeds must be safe integers. Candle volume uses its own random stream, so it never changes the prices of a seed.

### Bounds

`min` and `max` keep the price inside a range. A price that leaves the range is pulled back inside by a random fraction of the range rather than pinned to the edge. A value of `0` means "not set":

- `{ min: 9000 }` sets a floor only, and the pull-back is a fraction of `min`.
- `{ max: 11000 }` sets a ceiling only.
- Leaving both at `0` disables bounds.

When `step` or `tickSize` is set, prices stay on the grid inside the bounds.

### Market rules

`tickSize` rounds every price to the exchange tick that applies at that price: a fixed number, a function of the price, or the `'KRX'` preset for Korea Exchange tiers (1 won below 2,000 up to 1,000 won from 500,000).

`dailyPriceLimit` caps how far a price can move in one trading day, as a fraction of the previous day's close (the start price on the first day). `0.3` models a ±30% limit. Days come from the timestamps when `startDate` is set and otherwise from the number of bars in a trading day. `min` and `max` take priority over the limit.

### Delisting

With `delisting: true`, a price that falls to or below `delistingThreshold` (default `0.01`) becomes `0` and stays there for the rest of the series. `min` and `max` are ignored while `delisting` is enabled.

### Shocks and fat tails

By default the models draw normally distributed shocks. Real returns have fatter tails: days that move several standard deviations happen far more often than a normal distribution allows. `innovations: 'studentT'` draws Student-t shocks scaled to the same variance, so `volatility` keeps its meaning while extreme moves become more likely. `degreesOfFreedom` (default `5`, must be above 2) sets how fat the tails are; lower is fatter. Student-t shocks apply to `GBM`, `OU`, `JumpDiffusion`, `GARCH`, and custom models; `RandomWalk` draws its own uniform shocks and rejects the option.

### Events

`events` schedules one-off market events. Each event fires once, at the index given by `at` (the index in `data`, or the candle index) or at the first period on or after `date` (which needs `startDate`):

```javascript
getStockPrices({
  startPrice: 10000,
  length: 100,
  events: [
    { type: 'shock', at: 30, change: -0.2 }, // earnings miss: -20% at index 30
    { type: 'halt', at: 60, duration: 3 } // trading halt: unchanged for 3 periods
  ]
});
```

A shock multiplies the model's next price by `1 + change` and still passes through price limits, bounds, delisting, and formatting. During a halt the price does not move, and halted candles have zero volume.

### Custom models

`algorithm` also accepts a function that returns the next price from the current one. It receives the step length `dt` in years, the `volatility` and `drift` options, seeded `random()` (uniform) and `shock()` (unit variance, normal or Student-t) draws, and a `state` object that persists between steps of one series:

```javascript
// GBM whose volatility doubles while the price is below 9,000
const regimeAware = (price, { dt, drift, volatility, shock }) => {
  const sigma = price < 9000 ? volatility * 2 : volatility;
  return price * Math.exp((drift - 0.5 * sigma ** 2) * dt + sigma * Math.sqrt(dt) * shock());
};

getStockPrices({ startPrice: 10000, length: 250, algorithm: regimeAware, seed: 1 });
```

Draw randomness only from `random` and `shock` so seeded series stay reproducible. Limits, bounds, delisting, events, and formatting are applied to the returned price as for built-in models, and a negative or non-finite result throws a `StockPriceOptionsError`.

### Scenarios and end prices

`scenario` picks a market regime that fills in the algorithm, drift, volatility, and model parameters:

| Scenario   | Behavior                                    |
| ---------- | ------------------------------------------- |
| `bull`     | Rises about 30% a year with moderate swings |
| `bear`     | Falls about 30% a year                      |
| `sideways` | Reverts around the start price              |
| `crash`    | Falls with frequent large downward jumps    |
| `volatile` | No trend, very large swings                 |

Options passed explicitly override the preset.

`endPrice` makes a finite series end at a given price. The simulated path is bent toward it evenly in log space (a Brownian bridge), so the start price stays, the end lands exactly, and each step keeps its randomness. It is supported by `getStockPrices` and `getCandles` and cannot be combined with `delisting` or `dailyPriceLimit`.

### Output formatting

`dataType: 'float'` rounds prices to two decimals and `dataType: 'int'` to whole numbers; `decimals` (0 to 12) sets the precision explicitly. `step` or `tickSize` then rounds every price, including the start price, to the grid.

Because rounded prices feed the next step, a very low price can stall when the model's moves are smaller than the precision. Raise `decimals` for low-priced series.

### Errors

Every API validates its options when it is called and throws a `StockPriceOptionsError` for the first invalid option. The error has a `code` (`INVALID_NUMBER`, `OUT_OF_RANGE`, `NOT_AN_INTEGER`, `INVALID_VALUE`, or `CONFLICTING_OPTIONS`) and the name of the `option`:

```javascript
import { getStockPrices, StockPriceOptionsError } from 'stockprice-generator';

try {
  getStockPrices({ startPrice: 100, volatility: -1 });
} catch (error) {
  if (error instanceof StockPriceOptionsError) {
    console.log(error.code, error.option); // OUT_OF_RANGE volatility
  }
}
```

The continuous generator reports errors that happen while it runs, such as an exception thrown inside `onPrice`, through `onError`, or through `console.error` when no `onError` is set, and keeps running.

## API reference

### Functions

| Function                      | Returns                     | Description                                                         |
| ----------------------------- | --------------------------- | ------------------------------------------------------------------- |
| `getStockPrices(options)`     | `StockPriceResult`          | Generates `length` prices, starting with the start price            |
| `getCandles(options)`         | `CandleResult`              | Generates `length` OHLCV candles                                    |
| `getContStockPrices(options)` | `StockPriceGenerator`       | Creates a generator that produces one price every `interval` ms     |
| `iteratePrices(options)`      | `Generator<PriceTick>`      | Iterates ticks synchronously; `length` ticks, or endless without it |
| `streamPrices(options)`       | `AsyncGenerator<PriceTick>` | Yields the start price, then one tick every `interval` ms           |
| `createPriceStream(options)`  | `ReadableStream<PriceTick>` | `streamPrices` as a web stream that generates ticks only when read  |

Analysis helpers take a price array, such as `result.data` or candle closes:

| Function                                    | Returns                                | Description                                                      |
| ------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------- |
| `simpleReturns(prices)`                     | `number[]`                             | `p[i] / p[i-1] - 1` for each step                                |
| `logReturns(prices)`                        | `number[]`                             | `ln(p[i] / p[i-1])` for each step                                |
| `realizedVolatility(prices, stepsPerYear?)` | `number`                               | Annualized standard deviation of log returns (default 365 steps) |
| `maxDrawdown(prices)`                       | `{ drawdown, peakIndex, troughIndex }` | Largest fall from a running peak, as a fraction of the peak      |

The return and volatility helpers throw a `RangeError` for prices that are not positive; `maxDrawdown` accepts zeros, so a delisted series has a drawdown of 1.

### Options

Only `startPrice` is required.

#### Series

| Option       | Type                                                      | Default        | Description                                                      |
| ------------ | --------------------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| `startPrice` | `number`                                                  | (required)     | First price of the series                                        |
| `length`     | `number`                                                  | `100`          | Number of prices (or candles); at most 10,000,000                |
| `scenario`   | `'bull' \| 'bear' \| 'sideways' \| 'crash' \| 'volatile'` | (none)         | Market regime preset, see [Scenarios](#scenarios-and-end-prices) |
| `algorithm`  | `Algorithm \| CustomModel`                                | `'RandomWalk'` | Price model, see [Algorithms](#algorithms)                       |
| `volatility` | `number`                                                  | `0.1`          | Annualized volatility                                            |
| `drift`      | `number`                                                  | `0.05`         | Annualized drift                                                 |
| `seed`       | `number`                                                  | (none)         | Seed for reproducible output                                     |
| `endPrice`   | `number`                                                  | (none)         | Price the series ends at (finite series only)                    |
| `events`     | `PriceEvent[]`                                            | `[]`           | Scheduled shocks and halts, see [Events](#events)                |

#### Time and calendar

| Option         | Type                                | Default            | Description                                                    |
| -------------- | ----------------------------------- | ------------------ | -------------------------------------------------------------- |
| `startDate`    | `Date \| number \| string`          | (none)             | Time of the start price; enables timestamps                    |
| `timeframe`    | `'1m' \| '5m' \| … \| '1d' \| '1w'` | `'1d'`             | Time between prices                                            |
| `stepsPerYear` | `number`                            | derived            | Steps in a year; overrides the value derived from the calendar |
| `skipWeekends` | `boolean`                           | `false`            | Skip Saturdays and Sundays                                     |
| `holidays`     | `(string \| Date \| number)[]`      | `[]`               | Closed dates                                                   |
| `tradingHours` | `{ open: string; close: string }`   | (around the clock) | Daily session in local `HH:mm`; `close` may be `'24:00'`       |
| `timeZone`     | `string`                            | `'UTC'`            | IANA time zone of the calendar                                 |

#### Model parameters

| Option           | Type     | Default      | Description                                             |
| ---------------- | -------- | ------------ | ------------------------------------------------------- |
| `longTermMean`   | `number` | `startPrice` | `OU` only: the level the price reverts toward           |
| `reversionSpeed` | `number` | `0.15`       | `OU` only: how strongly the price is pulled back        |
| `jumpIntensity`  | `number` | `1`          | `JumpDiffusion` only: expected number of jumps per year |
| `jumpMean`       | `number` | `0`          | `JumpDiffusion` only: mean log-size of a jump           |
| `jumpVolatility` | `number` | `0.1`        | `JumpDiffusion` only: volatility of the jump log-size   |
| `garchAlpha`     | `number` | `0.1`        | `GARCH` only: how strongly a big move raises volatility |
| `garchBeta`      | `number` | `0.85`       | `GARCH` only: how long volatility regimes persist       |

`garchAlpha` and `garchBeta` each lie in 0 to 1, and with `algorithm: 'GARCH'` their sum must be below 1.

#### Shocks

| Option             | Type                     | Default    | Description                                             |
| ------------------ | ------------------------ | ---------- | ------------------------------------------------------- |
| `innovations`      | `'normal' \| 'studentT'` | `'normal'` | Shock distribution, see [Shocks](#shocks-and-fat-tails) |
| `degreesOfFreedom` | `number`                 | `5`        | Student-t degrees of freedom, above 2                   |

#### Constraints and formatting

| Option               | Type                                           | Default         | Description                                           |
| -------------------- | ---------------------------------------------- | --------------- | ----------------------------------------------------- |
| `min`                | `number`                                       | `0`             | Lower price bound (`0` means none)                    |
| `max`                | `number`                                       | `0`             | Upper price bound (`0` means none)                    |
| `dailyPriceLimit`    | `number`                                       | (none)          | Largest daily move as a fraction, e.g. `0.3` for ±30% |
| `delisting`          | `boolean`                                      | `false`         | Drop the price to `0` permanently at the threshold    |
| `delistingThreshold` | `number`                                       | `0.01`          | Price at or below which a stock is delisted           |
| `dataType`           | `'float' \| 'int'`                             | `'float'`       | Round to two decimals or to whole numbers             |
| `decimals`           | `number`                                       | from `dataType` | Decimal places of the output, 0 to 12                 |
| `step`               | `number`                                       | (none)          | Round every price to a multiple of this value         |
| `tickSize`           | `number \| 'KRX' \| (price: number) => number` | (none)          | Round every price to the exchange tick at that price  |

#### Candles

`getCandles` also accepts these options. `length` is the number of candles.

| Option             | Type     | Default   | Description                                      |
| ------------------ | -------- | --------- | ------------------------------------------------ |
| `subSteps`         | `number` | `20`      | Prices simulated inside each candle, 1 to 1000   |
| `baseVolume`       | `number` | `1000000` | Average volume of a candle                       |
| `volumeVolatility` | `number` | `0.5`     | Random spread of volume; larger moves trade more |

#### Continuous generator

| Option       | Type                                                     | Default | Description                                                                       |
| ------------ | -------------------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `interval`   | `number`                                                 | `60000` | Milliseconds between prices (also used by `streamPrices`)                         |
| `onStart`    | `() => void`                                             | (none)  | Called by `start()`                                                               |
| `onPrice`    | `(price: number, previousPrice: number \| null) => void` | (none)  | Called with every new price; on the first tick `previousPrice` is the start price |
| `onTick`     | `(tick: PriceTick) => void`                              | (none)  | Called after `onPrice` with the change, change percent, and timestamp             |
| `onStop`     | `() => void`                                             | (none)  | Called when a running or paused generator stops                                   |
| `onComplete` | `() => void`                                             | (none)  | Called after `onStop`                                                             |
| `onError`    | `(error: Error) => void`                                 | (none)  | Called when generating a price or a callback fails                                |

### Generator methods

| Method               | Description                                                              |
| -------------------- | ------------------------------------------------------------------------ |
| `start()`            | Fires `onStart` and starts producing prices                              |
| `pause()`            | Stops producing prices until `resume()`                                  |
| `resume()`           | Resumes a paused generator                                               |
| `continue()`         | Same as `resume()`, kept for compatibility                               |
| `stop()`             | Ends the run and fires `onStop` and `onComplete`                         |
| `getCurrentPrice()`  | Returns the latest price (the start price before the first tick)         |
| `getPreviousPrice()` | Returns the price before the latest one, or `null` before the first tick |

### Results

- `StockPriceResult`: `data` (all prices), `price` (the last one), `previousPrice`, and `timestamps` when `startDate` is set.
- `Candle`: `open`, `high`, `low`, `close`, `volume`, and `timestamp` (the candle's start) when `startDate` is set.
- `PriceTick`: `price`, `previousPrice`, `change` (rounded to the output decimals), `changePercent`, `tick` (0 for the start price), and `timestamp`: calendar time with `startDate`, wall-clock time for real-time sources, and absent for `iteratePrices` without `startDate`.

### Types

All option, result, and error types are exported, including `StockPriceOptions`, `CandleOptions`, `PriceStreamOptions`, `StockPriceResult`, `CandleResult`, `Candle`, `PriceTick`, `StockPriceGenerator`, `Algorithm`, `CustomModel`, `CustomModelContext`, `Innovations`, `PriceEvent`, `ShockEvent`, `HaltEvent`, `MaxDrawdown`, `Scenario`, `Timeframe`, `TradingHours`, `TickSize`, and `StockPriceOptionsErrorCode`.

```typescript
import type { Candle, StockPriceOptions } from 'stockprice-generator';
```

## Algorithms

| Algorithm       | Model                                         | Good for                            |
| --------------- | --------------------------------------------- | ----------------------------------- |
| `RandomWalk`    | Log-price random walk with uniform shocks     | Simple, bounded-looking noise       |
| `GBM`           | Geometric Brownian motion                     | The standard model for stock prices |
| `OU`            | Ornstein-Uhlenbeck on the log price           | Prices that revert toward a level   |
| `JumpDiffusion` | Merton jump-diffusion: GBM plus Poisson jumps | Sudden spikes and crashes           |
| `GARCH`         | GBM with GARCH(1,1) variance                  | Calm and turbulent periods          |

`GARCH` updates the variance after every step as `σ²ₜ₊₁ = (1 − α − β)·volatility² + α·σ²ₜ·z²ₜ + β·σ²ₜ`, so a large move raises the volatility of the next steps and it decays back to `volatility` over time. A function passed as `algorithm` acts as a [custom model](#custom-models).

## Integrations

Each integration is a separate entry point, so code that does not import it never loads it.

| Import path                     | Contents                              | Needs                       |
| ------------------------------- | ------------------------------------- | --------------------------- |
| `stockprice-generator`          | Generators, streams, analysis helpers | nothing                     |
| `stockprice-generator/adapters` | Chart library adapters                | nothing                     |
| `stockprice-generator/server`   | Mock price server and SSE responses   | Node.js; `ws` for WebSocket |
| `stockprice-generator/react`    | `useStockPrice` hook                  | `react` 18 or later         |
| `stockprice-generator` (CLI)    | `generate` and `serve` commands       | Node.js                     |

### Chart adapters

The adapters turn results, candles, and ticks into the shapes chart libraries expect, without depending on them:

| Function                                    | Output                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| `toLightweightLineData(result)`             | lightweight-charts line data `{ time, value }[]`                             |
| `toLightweightLinePoint(tick)`              | one line point for `series.update` while streaming                           |
| `toLightweightCandleData(candles)`          | lightweight-charts candlestick data `{ time, open, high, low, close }[]`     |
| `toLightweightVolumeData(candles, colors?)` | lightweight-charts histogram data, colored by direction when `colors` is set |
| `toApexLineSeries(result, name?)`           | ApexCharts series `{ name, data: { x, y }[] }`                               |
| `toApexCandleSeries(candles, name?)`        | ApexCharts candlestick series `{ name, data: { x, y: [o, h, l, c] }[] }`     |

lightweight-charts `time` is in UTC seconds and ApexCharts `x` in epoch milliseconds when the data has timestamps (set `startDate`); without timestamps both use the index. In TypeScript, pass lightweight-charts' `UTCTimestamp` type so its series accept the data without casts:

```typescript
import { createChart, CandlestickSeries, type UTCTimestamp } from 'lightweight-charts';
import { getCandles } from 'stockprice-generator';
import { toLightweightCandleData } from 'stockprice-generator/adapters';

const { candles } = getCandles({ startPrice: 100, length: 200, startDate: '2026-01-05' });
createChart(container)
  .addSeries(CandlestickSeries)
  .setData(toLightweightCandleData<UTCTimestamp>(candles));
```

### Mock price server

`createMockPriceServer` serves simulated symbols over HTTP, for front-end development and end-to-end tests without a market data feed. Every client of a symbol sees the same ticks.

```javascript
import { createMockPriceServer } from 'stockprice-generator/server';

const server = createMockPriceServer({
  symbols: {
    ACME: { startPrice: 100, interval: 1000, algorithm: 'GBM' },
    BETA: { startPrice: 50, interval: 500, scenario: 'volatile' }
  },
  cors: 'http://localhost:5173'
});
const url = await server.listen(); // http://127.0.0.1:3030

// Later
await server.close();
```

| Endpoint                                 | Response                                                                   |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| `GET /symbols`                           | Every symbol's latest tick                                                 |
| `GET /symbols/:symbol`                   | The symbol's latest tick                                                   |
| `GET /symbols/:symbol/history?limit=100` | Recent ticks, oldest first                                                 |
| `GET /symbols/:symbol/stream`            | Server-sent `tick` events, starting with the latest tick                   |
| `/symbols/:symbol/ws`                    | WebSocket messages `{ "type": "tick", "data": … }`, with `websocket: true` |

JSON responses are `{ "success": true, "data": … }` or `{ "success": false, "error": "…" }`, and every tick carries its `symbol`. In the browser, ``new EventSource(`${url}/symbols/ACME/stream`)`` receives the events.

| Option              | Default         | Description                                                             |
| ------------------- | --------------- | ----------------------------------------------------------------------- |
| `symbols`           | (required)      | Stream options per symbol; names use letters, digits, `.`, `_`, and `-` |
| `host`              | `'127.0.0.1'`   | Interface to listen on; local connections only by default               |
| `port`              | `3030`          | Port to listen on; `0` picks a free port                                |
| `cors`              | `false`         | `true` allows any origin, a string allows that origin                   |
| `maxClients`        | `100`           | Streaming clients (SSE and WebSocket) at once; more get 503             |
| `historyLength`     | `1000`          | Ticks kept per symbol                                                   |
| `heartbeatInterval` | `15000`         | Milliseconds between keep-alive comments on SSE streams                 |
| `websocket`         | `false`         | Also serve WebSocket; install the optional `ws` package first           |
| `onError`           | `console.error` | Called when producing a tick fails                                      |

For runtimes with the Fetch API, such as Next.js route handlers, Bun, Deno, or Cloudflare Workers, `createSseResponse(options)` returns a `Response` that streams one price series as server-sent events and stops when the client disconnects:

```typescript
// app/api/price/route.ts
import { createSseResponse } from 'stockprice-generator/server';

export function GET() {
  return createSseResponse({ startPrice: 100, interval: 1000 });
}
```

### Command line

The package installs a `stockprice-generator` command:

```bash
# 30 daily KRX candles as CSV
npx stockprice-generator generate --start-price 72000 --length 30 --candles \
  --start-date 2026-01-05 --tick-size KRX --seed 1 --format csv > candles.csv

# A mock server with two symbols, stopped with Ctrl+C
npx stockprice-generator serve --symbol ACME=100 --symbol BETA=50 --interval 500 --cors
```

`generate` prints a series, or candles with `--candles`, as `json` (the same shape as `getStockPrices` and `getCandles`), `ndjson` (one price or candle per line), or `csv` (with ISO dates when `--start-date` is set). `serve` runs the mock price server; with `--seed`, each symbol gets its own seed. Both take the model and market options as kebab-case flags (`--algorithm`, `--volatility`, `--drift`, `--seed`, `--scenario`, `--tick-size`, `--timeframe`, and more); run `stockprice-generator <command> --help` for the full list. Invalid options exit with code 2 and a message.

### React hook

`useStockPrice` streams prices into a component, and stops its timer when the component unmounts:

```tsx
import { useStockPrice } from 'stockprice-generator/react';

function Ticker() {
  const { price, tick, history, status, pause, resume } = useStockPrice({
    startPrice: 100,
    interval: 1000,
    historyLength: 60
  });

  return (
    <button onClick={status === 'running' ? pause : resume}>
      {price.toFixed(2)} ({tick.changePercent.toFixed(2)}%)
    </button>
  );
}
```

It returns `price`, `previousPrice`, the latest `tick`, the recent `history` (up to `historyLength`, default 100), `status` (`'idle'`, `'running'`, `'paused'`, or `'stopped'`), and `start`, `pause`, `resume`, `stop`, and `reset`. Options are read on mount; call `reset` to start over with the current options, or change the component's `key`. With `autoStart: false` the series waits for `start`. The entry is marked `'use client'` for frameworks with server components.

### Demo page

The [demo page](https://ruthgyeul.github.io/stockPriceGenerator/) generates candles and live ticks with any model, shows return, realized volatility, and drawdown, and prints the call that reproduces the chart. Its source is in [`demo/`](./demo); run it locally with `npm run demo:serve`.

## Recipes

Runnable scripts live in [`examples/`](./examples): [`series.mjs`](./examples/series.mjs), [`commonjs.cjs`](./examples/commonjs.cjs), [`continuous.mjs`](./examples/continuous.mjs), [`constraints.mjs`](./examples/constraints.mjs), [`models.mjs`](./examples/models.mjs), [`candles.mjs`](./examples/candles.mjs), [`calendar.mjs`](./examples/calendar.mjs), [`streams.mjs`](./examples/streams.mjs), [`analysis.mjs`](./examples/analysis.mjs), and [`server.mjs`](./examples/server.mjs). Build the package with `npm run build`, then run one with `node examples/<name>`.

### Korean stock on a trading calendar

```javascript
import { getCandles } from 'stockprice-generator';

// Hourly KRX candles: 09:00-15:30 Seoul time, ±30% daily limit, KRX tick sizes
const { candles } = getCandles({
  startPrice: 72000,
  length: 7 * 20, // 20 trading days of 7 hourly bars
  timeframe: '1h',
  startDate: '2026-01-02T09:00:00+09:00',
  timeZone: 'Asia/Seoul',
  tradingHours: { open: '09:00', close: '15:30' },
  skipWeekends: true,
  holidays: ['2026-02-16', '2026-02-17', '2026-02-18'],
  tickSize: 'KRX',
  dailyPriceLimit: 0.3
});
```

### Bounded price walk

```javascript
import { getStockPrices } from 'stockprice-generator';

// The price stays within [9000, 11000] for the whole series
const result = getStockPrices({
  startPrice: 10000,
  length: 100,
  min: 9000,
  max: 11000
});
```

### Ending at a target price

```javascript
import { getStockPrices } from 'stockprice-generator';

// A bull market that ends exactly at 15,000
const result = getStockPrices({
  startPrice: 10000,
  length: 250,
  scenario: 'bull',
  endPrice: 15000
});
```

### Delisting

```javascript
import { getStockPrices } from 'stockprice-generator';

// Once the price falls to a near-zero threshold it is set to 0 and stays there
const result = getStockPrices({
  startPrice: 100,
  length: 365,
  algorithm: 'GBM',
  drift: -20, // a strongly negative drift so the price collapses within a year
  volatility: 2,
  delisting: true
});
```

### Reproducible series

```javascript
import { getStockPrices } from 'stockprice-generator';

const a = getStockPrices({ startPrice: 10000, length: 50, seed: 42 });
const b = getStockPrices({ startPrice: 10000, length: 50, seed: 42 });
// a.data and b.data are identical
```

### Checking a generated series

```javascript
import { getStockPrices, maxDrawdown, realizedVolatility } from 'stockprice-generator';

const { data } = getStockPrices({
  startPrice: 100,
  length: 1000,
  algorithm: 'GBM',
  volatility: 0.3,
  seed: 7
});
realizedVolatility(data); // 0.309, close to the volatility option
maxDrawdown(data); // { drawdown: 0.313, peakIndex: 176, troughIndex: 310 } (rounded)
```

### Mean-reverting series

```javascript
import { getStockPrices } from 'stockprice-generator';

const result = getStockPrices({
  startPrice: 10000,
  length: 250,
  algorithm: 'OU',
  longTermMean: 9500,
  reversionSpeed: 0.5,
  volatility: 0.2
});
```

### Spikes and crashes

```javascript
import { getStockPrices } from 'stockprice-generator';

const result = getStockPrices({
  startPrice: 10000,
  length: 250,
  algorithm: 'JumpDiffusion',
  jumpIntensity: 5,
  jumpMean: 0,
  jumpVolatility: 0.3
});
```

### Serving a price stream

```javascript
import { createSseResponse } from 'stockprice-generator/server';

// A fetch-style handler that streams server-sent events, one tick per second
export function handler() {
  return createSseResponse({ startPrice: 10000, interval: 1000 });
}
```

For other formats, pipe `createPriceStream` through your own `TransformStream`.

## Compatibility and policies

- **Module formats**: the package ships CommonJS and ES module builds with matching type declarations.
- **Dependencies**: the package has no runtime dependencies; time zones use the built-in `Intl` API and streams use the built-in web streams. `react` (for `/react`) and `ws` (for the server's WebSocket transport) are optional peer dependencies, needed only by those features.
- **Environments**: the main entry, `/adapters`, and `/react` run in browsers and other JavaScript runtimes; `/server` and the command line need Node.js.
- **Node.js support**: active and maintenance LTS releases are supported; support for a release ends with its end of life.
- **Seed stability**: within a major version, the same seed and options produce the same series. A major release may change seeded output, and the change is listed in the release notes.
- **Versioning**: the package follows semantic versioning. Releases and the changelog are generated from conventional commit messages.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the workflow, commit conventions, and release process.

## Security

Please do not report security vulnerabilities in public issues. Report them privately through [GitHub private vulnerability reporting](https://github.com/Ruthgyeul/stockPriceGenerator/security/advisories/new) instead, with steps to reproduce and the affected versions.

The package has no runtime dependencies. Development dependencies are updated weekly by Dependabot and audited with `npm audit`, and releases are published from CI with npm provenance.

## License

MIT
