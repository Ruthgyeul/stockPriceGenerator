# Stock Price Generator

Generates synthetic stock price series from stochastic price models. Use it to feed charts, tests, demos, and simulations with realistic-looking data without a market data source.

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

- Generate a whole price series at once with `getStockPrices`
- Stream prices on a timer with `getContStockPrices`, with start, pause, continue, and stop controls
- Four price models: Random Walk, Geometric Brownian Motion (GBM), Ornstein-Uhlenbeck (OU), and Merton jump-diffusion
- Reproducible output with a `seed`
- Price bounds (`min` / `max`), delisting, step-size rounding, and integer output
- Access to both the current and the previous price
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
  algorithm: 'RandomWalk'
});

console.log(result.data); // all prices, starting with the start price
console.log(result.price); // the last price
console.log(result.previousPrice); // the price before the last one
```

With CommonJS, load the same functions with `require`:

```javascript
const { getStockPrices, getContStockPrices } = require('stockprice-generator');
```

### Stream prices on a timer

```javascript
import { getContStockPrices } from 'stockprice-generator';

const generator = getContStockPrices({
  startPrice: 10000,
  volatility: 0.1,
  drift: 0.05,
  algorithm: 'RandomWalk',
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

`volatility` and `drift` are annualized rates. Each generated step advances the model by one day of a 365-day year, so `drift: 0.05` means an expected 5% change over 365 steps, independent of the continuous generator's `interval`.

`volatility` is the standard deviation of log returns for `GBM`, `OU`, and the diffusion part of `JumpDiffusion`. `RandomWalk` draws uniform shocks, so its realized volatility is about `volatility / √3` (roughly 58% of the value given).

### Seeds

Without a `seed`, every call produces a different series. With a `seed`, the same options always produce the same series, in both `getStockPrices` and `getContStockPrices`: the continuous generator emits the same prices, tick for tick, as the array after its start price. Seeds must be integers.

### Bounds

`min` and `max` keep the price inside a range. A price that leaves the range is pulled back inside by a random fraction of the range rather than pinned to the edge. Leaving both at `0` disables bounds.

- An upper bound alone works: `{ max: 11000 }` with `min` left at `0`.
- A lower bound alone is not supported yet: `min` greater than the default `max: 0` is rejected as an invalid range. Set `max` to a realistic ceiling as well, because the pull-back distance is a fraction of the whole `max - min` range.
- When `step` is set, prices stay on the step grid inside the bounds.

### Delisting

With `delisting: true`, a price that falls to or below `0.01` becomes `0` and stays there for the rest of the series. `min` and `max` are ignored while `delisting` is enabled.

### Output formatting

`dataType: 'float'` rounds prices to two decimals and `dataType: 'int'` to whole numbers. `step` then rounds every price, including the start price, to a multiple of the step.

Because rounded prices feed the next step, a very low `float` price moves in whole cents and can stall when the model's moves are smaller than a cent.

### Errors

`getStockPrices` and `getContStockPrices` throw immediately for an invalid `startPrice`, `length`, or `min`/`max` range. A negative `volatility` makes `getStockPrices` throw; the continuous generator reports it on every tick through `onError`, or through `console.error` when no `onError` is set, and keeps running. Errors thrown inside `onPrice` are reported the same way.

## API reference

### Functions

| Function                      | Returns               | Description                                                          |
| ----------------------------- | --------------------- | -------------------------------------------------------------------- |
| `getStockPrices(options)`     | `StockPriceResult`    | Generates a series of `length` prices, starting with the start price |
| `getContStockPrices(options)` | `StockPriceGenerator` | Creates a generator that produces one price every `interval` ms      |

### Options

#### Series

| Option       | Type                                               | Default        | Description                                   |
| ------------ | -------------------------------------------------- | -------------- | --------------------------------------------- |
| `startPrice` | `number`                                           | (required)     | First price of the series                     |
| `length`     | `number`                                           | `100`          | Number of prices returned by `getStockPrices` |
| `algorithm`  | `'RandomWalk' \| 'GBM' \| 'OU' \| 'JumpDiffusion'` | `'RandomWalk'` | Price model, see [Algorithms](#algorithms)    |
| `volatility` | `number`                                           | `0.1`          | Annualized volatility                         |
| `drift`      | `number`                                           | `0.05`         | Annualized drift                              |
| `seed`       | `number`                                           | (none)         | Seed for reproducible output                  |

#### Model parameters

| Option           | Type     | Default      | Description                                             |
| ---------------- | -------- | ------------ | ------------------------------------------------------- |
| `longTermMean`   | `number` | `startPrice` | `OU` only: the level the price reverts toward           |
| `reversionSpeed` | `number` | `0.15`       | `OU` only: how strongly the price is pulled back        |
| `jumpIntensity`  | `number` | `1`          | `JumpDiffusion` only: expected number of jumps per year |
| `jumpMean`       | `number` | `0`          | `JumpDiffusion` only: mean log-size of a jump           |
| `jumpVolatility` | `number` | `0.1`        | `JumpDiffusion` only: volatility of the jump log-size   |

#### Constraints and formatting

| Option      | Type               | Default   | Description                                              |
| ----------- | ------------------ | --------- | -------------------------------------------------------- |
| `min`       | `number`           | `0`       | Lower price bound (`0` with `max: 0` means no bounds)    |
| `max`       | `number`           | `0`       | Upper price bound (`0` with `min: 0` means no bounds)    |
| `delisting` | `boolean`          | `false`   | Drop the price to `0` permanently once it reaches `0.01` |
| `dataType`  | `'float' \| 'int'` | `'float'` | Round to two decimals or to whole numbers                |
| `step`      | `number`           | (none)    | Round every price to a multiple of this value            |

#### Continuous generator

| Option       | Type                                                     | Default | Description                                                                       |
| ------------ | -------------------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `interval`   | `number`                                                 | `60000` | Milliseconds between prices                                                       |
| `onStart`    | `() => void`                                             | (none)  | Called by `start()`                                                               |
| `onPrice`    | `(price: number, previousPrice: number \| null) => void` | (none)  | Called with every new price; on the first tick `previousPrice` is the start price |
| `onStop`     | `() => void`                                             | (none)  | Called when a running or paused generator stops                                   |
| `onComplete` | `() => void`                                             | (none)  | Called after `onStop`                                                             |
| `onError`    | `(error: Error) => void`                                 | (none)  | Called when generating a price fails                                              |

### Generator methods

| Method               | Description                                                              |
| -------------------- | ------------------------------------------------------------------------ |
| `start()`            | Fires `onStart` and starts producing prices                              |
| `pause()`            | Stops producing prices until `continue()`                                |
| `continue()`         | Resumes a paused generator                                               |
| `stop()`             | Ends the run and fires `onStop` and `onComplete`                         |
| `getCurrentPrice()`  | Returns the latest price (the start price before the first tick)         |
| `getPreviousPrice()` | Returns the price before the latest one, or `null` before the first tick |

### Types

The package exports `StockPriceOptions`, `StockPriceResult`, `StockPriceGenerator`, `Algorithm`, and `DataType`.

```typescript
import type { StockPriceOptions, StockPriceResult } from 'stockprice-generator';
```

## Algorithms

| Algorithm       | Model                                         | Good for                            |
| --------------- | --------------------------------------------- | ----------------------------------- |
| `RandomWalk`    | Log-price random walk with uniform shocks     | Simple, bounded-looking noise       |
| `GBM`           | Geometric Brownian motion                     | The standard model for stock prices |
| `OU`            | Ornstein-Uhlenbeck on the log price           | Prices that revert toward a level   |
| `JumpDiffusion` | Merton jump-diffusion: GBM plus Poisson jumps | Sudden spikes and crashes           |

## Recipes

Runnable scripts live in [`examples/`](./examples): [`series.mjs`](./examples/series.mjs), [`commonjs.cjs`](./examples/commonjs.cjs), [`continuous.mjs`](./examples/continuous.mjs), [`constraints.mjs`](./examples/constraints.mjs), and [`models.mjs`](./examples/models.mjs). Build the package with `npm run build`, then run one with `node examples/<name>`.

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

### Integer prices on a tick grid

```javascript
import { getStockPrices } from 'stockprice-generator';

// Whole-number prices rounded to multiples of 50
const result = getStockPrices({
  startPrice: 10000,
  length: 100,
  step: 50,
  dataType: 'int'
});
```

## Compatibility and policies

- **Module formats**: the package ships CommonJS and ES module builds with matching type declarations.
- **Dependencies**: the package has no runtime dependencies.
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
