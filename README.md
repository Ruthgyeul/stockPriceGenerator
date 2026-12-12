# Stock Price Generator

Generates synthetic stock price series from stochastic price models. Use it to feed charts, tests, demos, backtests, and simulations with realistic-looking data, including OHLCV candles on a real trading calendar, without a market data source.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Core concepts](#core-concepts)
- [API reference](#api-reference)
- [Algorithms](#algorithms)
- [Recipes](#recipes)
- [Compatibility and policies](#compatibility-and-policies)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

- Generate a whole price series at once with `getStockPrices`, or OHLCV candles with `getCandles`
- Stream prices on a timer with `getContStockPrices`, as iterators with `iteratePrices` and `streamPrices`, or as a web `ReadableStream` with `createPriceStream`
- Four price models: Random Walk, Geometric Brownian Motion (GBM), Ornstein-Uhlenbeck (OU), and Merton jump-diffusion, plus ready-made market scenarios
- Trading calendar: timestamps, timeframes from 1 minute to 1 week, weekends, holidays, trading hours, and time zones
- Market rules: exchange tick sizes (with a Korea Exchange preset) and daily price limits
- Price bounds (`min` / `max`), delisting, a fixed end price, and precise output rounding
- Reproducible output with a `seed`, and typed option errors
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

### Options

Only `startPrice` is required.

#### Series

| Option       | Type                                                      | Default        | Description                                                      |
| ------------ | --------------------------------------------------------- | -------------- | ---------------------------------------------------------------- |
| `startPrice` | `number`                                                  | (required)     | First price of the series                                        |
| `length`     | `number`                                                  | `100`          | Number of prices (or candles); at most 10,000,000                |
| `scenario`   | `'bull' \| 'bear' \| 'sideways' \| 'crash' \| 'volatile'` | (none)         | Market regime preset, see [Scenarios](#scenarios-and-end-prices) |
| `algorithm`  | `'RandomWalk' \| 'GBM' \| 'OU' \| 'JumpDiffusion'`        | `'RandomWalk'` | Price model, see [Algorithms](#algorithms)                       |
| `volatility` | `number`                                                  | `0.1`          | Annualized volatility                                            |
| `drift`      | `number`                                                  | `0.05`         | Annualized drift                                                 |
| `seed`       | `number`                                                  | (none)         | Seed for reproducible output                                     |
| `endPrice`   | `number`                                                  | (none)         | Price the series ends at (finite series only)                    |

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

All option, result, and error types are exported, including `StockPriceOptions`, `CandleOptions`, `PriceStreamOptions`, `StockPriceResult`, `CandleResult`, `Candle`, `PriceTick`, `StockPriceGenerator`, `Algorithm`, `Scenario`, `Timeframe`, `TradingHours`, `TickSize`, and `StockPriceOptionsErrorCode`.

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

## Recipes

Runnable scripts live in [`examples/`](./examples): [`series.mjs`](./examples/series.mjs), [`commonjs.cjs`](./examples/commonjs.cjs), [`continuous.mjs`](./examples/continuous.mjs), [`constraints.mjs`](./examples/constraints.mjs), [`models.mjs`](./examples/models.mjs), [`candles.mjs`](./examples/candles.mjs), [`calendar.mjs`](./examples/calendar.mjs), and [`streams.mjs`](./examples/streams.mjs). Build the package with `npm run build`, then run one with `node examples/<name>`.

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
import { createPriceStream } from 'stockprice-generator';

// A fetch-style handler that streams one JSON line per second
export function handler() {
  const lines = createPriceStream({ startPrice: 10000, interval: 1000 })
    .pipeThrough(
      new TransformStream({
        transform: (tick, controller) => controller.enqueue(`${JSON.stringify(tick)}\n`)
      })
    )
    .pipeThrough(new TextEncoderStream());
  return new Response(lines, { headers: { 'content-type': 'application/x-ndjson' } });
}
```

## Compatibility and policies

- **Module formats**: the package ships CommonJS and ES module builds with matching type declarations.
- **Dependencies**: the package has no runtime dependencies; time zones use the built-in `Intl` API and streams use the built-in web streams.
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
