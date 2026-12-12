# Contributing

Thanks for considering a contribution! This document covers the conventions this repository follows, how the code is organized, and how changes reach npm.

## Contents

- [Workflow](#workflow)
- [Branches and commits](#branches-and-commits)
- [Development setup](#development-setup)
- [Project structure](#project-structure)
- [Adding a model](#adding-a-model)
- [Adding a constraint or formatter](#adding-a-constraint-or-formatter)
- [Testing](#testing)
- [Release flow](#release-flow)

## Workflow

1. Open (or find) an issue describing the change.
2. Branch off `main` using the [naming convention](#branches-and-commits).
3. Make small, focused commits using Conventional Commits.
4. Open a pull request against `main` and fill in the template. CI must pass: type check, lint, formatting, build, package checks, tests with coverage, examples, CodeQL, and commitlint.
5. Pull requests are merged with a merge commit.

## Branches and commits

Branch names follow:

```
<type>#<issue-number>/<short-description>
```

Examples: `fix#25/input-validation`, `feat#29/algorithm-expansion`, `docs#33/contributing`. `<type>` matches the commit type of the work the branch contains, and `<issue-number>` is the issue the branch resolves.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>: <description>

<why the change is needed>

Refs #<issue-number>
```

- Types used here: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `style`, `chore`, `ci`.
- Write the description in lowercase imperative mood, without a trailing period.
- Mark breaking changes with `!` after the type (`feat!: ...`) and a `BREAKING CHANGE:` footer.
- Commit messages are linted on every pull request with `@commitlint/config-conventional`. Check the latest commit locally with `npm run commitlint`.

## Development setup

Use Node.js 22 or 24, then install and verify:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

| Script                  | What it does                                           |
| ----------------------- | ------------------------------------------------------ |
| `npm run build`         | Builds CommonJS, ES module, and type outputs to `dist` |
| `npm run typecheck`     | Type-checks sources, tests, and the demo page          |
| `npm run lint`          | Runs ESLint                                            |
| `npm run format`        | Formats files with Prettier                            |
| `npm run format:check`  | Checks formatting without writing                      |
| `npm test`              | Runs the test suite once                               |
| `npm run test:watch`    | Runs tests in watch mode                               |
| `npm run test:coverage` | Runs tests with coverage thresholds                    |
| `npm run check:package` | Checks the packed package with attw and publint        |
| `npm run demo:build`    | Builds the demo page into `site`                       |
| `npm run demo:serve`    | Serves the demo page locally, rebuilding on reload     |

## Project structure

```
src/
  index.ts              main entry point: re-exports the API and types, no logic
  types/                public types: options, results, candles, ticks, generator
  core/
    constants.ts        fixed values (days per year, pull-back fraction, limits)
    defaults.ts         the single source of option defaults
    options.ts          resolveOptions: applies scenarios and defaults once
    validate.ts         option validation and StockPriceOptionsError checks
    errors.ts           StockPriceOptionsError and its codes
    engine.ts           each price and timestamp: model step, limits, constraints, formatters
    ticks.ts            the tick source shared by the generator, iterators, and streams
    ticker.ts           drift-free interval timer shared by the server feed and React hook
    series.ts           getStockPrices
    generator.ts        getContStockPrices and the timer-driven generator
  random/
    seed.ts             SplitMix64 hash of a seed
    rng.ts              RandomSource, per-tick and auxiliary sources
    gaussian.ts         standard normal draws
    innovations.ts      shock sources: normal or variance-scaled Student-t
  models/
    types.ts            PriceModel, ModelParams, ModelState, StepContext
    registry.ts         every built-in model; the Algorithm type comes from here
    custom.ts           wraps a user's model function as a PriceModel
    randomWalk.ts gbm.ts ou.ts jumpDiffusion.ts garch.ts
  constraints/          rules applied after each step (price limits, bounds, delisting)
  format/               output formatting (decimals, step and tick grids) and its pipeline
    presets/            exchange tick-size tables, one file per exchange
  calendar/             timeframes, time zones, holidays, sessions, and the engine clock
  candles/              getCandles and volume
  streams/              iteratePrices, streamPrices, and createPriceStream
  scenarios/            scenario presets and the endPrice bridge
  events/               scheduled shock and halt events and their validation
  stats/                returns, realized volatility, and max drawdown
  adapters/             chart library adapters (subpath /adapters)
  server/               mock price server, SSE, and WebSocket (subpath /server)
  react/                useStockPrice and its controller (subpath /react)
  cli/                  the stockprice-generator command (bin.ts is the executable)
test/                   unit tests, mirroring src/
  snapshots/            golden seeded outputs; must not change within a major version
  statistics/           statistical checks for model output
examples/               runnable scripts that import the built package
demo/                   the demo page; demo/build.mjs bundles it with esbuild
```

The public API is what `src/index.ts` and the subpath entries (`src/adapters/index.ts`, `src/server/index.ts`, `src/react/index.ts`) export, plus the command line. Anything else is internal and can change without a major release. Each subpath is an entry in `tsup.config.ts` and in the `exports` field of `package.json`; shared code goes into common chunks, so every entry uses the same classes. Subpaths that need a third-party package (`react`, `ws`) declare it as an optional peer dependency, and only that subpath imports it.

The engine runs every price through the same stages: the model's `step` function moves the price, a scheduled shock scales it (or a halt keeps the previous price), the daily price limit clamps it, the constraints enforce rules such as bounds and delisting, and the formatters round the result. Models never apply constraints or formatting themselves. The engine's clock decides each price's timestamp and trading day, and every API (series, candles, the generator, iterators, and streams) drives the same engine, so they agree for a seed.

## Adding a model

1. Add `src/models/<model>.ts` with a `ModelStep` function `(price, params, { dt, random, shock, state }) => nextPrice` and export a `PriceModel` with its `name`, the model-specific `parameters` it reads, and the `step`. Draw the main shock from `shock()` so the `innovations` option applies, and any other randomness from `random`, so seeded output stays reproducible. A model that carries values between steps (such as GARCH's variance) keeps them in `state` and sets their starting values in `createState`.
2. Add any new parameters to `ModelParams`, `StockPriceOptions`, `ResolvedOptions`, and `DEFAULTS`.
3. Register the model in `src/models/registry.ts`. The `Algorithm` type and name checks pick it up automatically.
4. Add `test/models/<model>.test.ts`, golden snapshots in `test/snapshots/`, and a statistical check under `test/statistics/` when the model has a measurable property (volatility, mean reversion, jump frequency).
5. Document the model and its parameters in the README.

## Adding a constraint or formatter

Constraints (`src/constraints`) and formatters (`src/format`) are small functions built from the resolved options by `buildConstraints` and `buildFormatters`. Add the rule in its own file, add it to the builder in the position where it applies, and cover it with unit tests and a golden snapshot. Formatters receive the bounds in effect for each price, so grid rounding never leaves them.

To add an exchange tick-size preset, add a `TickSizeTable` under `src/format/presets/`, register it in `TICK_SIZE_PRESETS`, and cite the exchange rule it follows in a comment.

## Testing

- Tests use [Vitest](https://vitest.dev/). Put tests in `test/`, mirroring the `src/` path, with a `.test.ts` suffix.
- Use a `seed` whenever a test depends on generated values, so it is deterministic.
- Drive the continuous generator, tickers, and the React hook with fake timers (`vi.useFakeTimers()` and `vi.advanceTimersByTime()`) instead of real delays. Server tests listen on port `0` and close the server after each test.
- React tests run in jsdom: start the file with `// @vitest-environment jsdom` and use React Testing Library's `renderHook`.
- Statistical tests run on large seeded samples and compare against theoretical values with a stated tolerance; explain the tolerance in a comment.
- Golden snapshots in `test/snapshots/` pin seeded output. A refactor must leave them unchanged; update them (`npx vitest run -u`) only for an intended output change, which is a breaking change.
- Coverage thresholds are enforced in CI (`vitest.config.mts`). Add tests with new code rather than lowering them.

## Release flow

Releases are automated with [release-please](.github/workflows/release-please.yaml):

1. Every push to `main` updates a release pull request that bumps the version and updates `CHANGELOG.md` from the commits since the last release. `feat` commits bump the minor version, `fix` and `perf` the patch version, and breaking changes the major version.
2. A maintainer merges the release pull request when it is ready to ship.
3. release-please tags the release and creates the GitHub release, and the same workflow then runs the tests and publishes the package to npm with provenance.

The package is published with [npm trusted publishing](https://docs.npmjs.com/trusted-publishers): the npm package trusts `release-please.yaml` in this repository, so no long-lived npm token is needed. If a publish fails, run the release-please workflow manually ("Run workflow") with the release tag, such as `v1.0.1`, to publish that release again.
