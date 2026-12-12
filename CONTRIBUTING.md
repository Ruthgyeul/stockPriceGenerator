# Contributing

Thanks for considering a contribution! This document covers the conventions this repository follows, how the code is organized, and how changes reach npm.

## Contents

- [Workflow](#workflow)
- [Branches and commits](#branches-and-commits)
- [Development setup](#development-setup)
- [Project structure](#project-structure)
- [Adding a model](#adding-a-model)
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
| `npm run typecheck`     | Type-checks sources and tests                          |
| `npm run lint`          | Runs ESLint                                            |
| `npm run format`        | Formats files with Prettier                            |
| `npm run format:check`  | Checks formatting without writing                      |
| `npm test`              | Runs the test suite once                               |
| `npm run test:watch`    | Runs tests in watch mode                               |
| `npm run test:coverage` | Runs tests with coverage thresholds                    |
| `npm run check:package` | Checks the packed package with attw and publint        |

## Project structure

```
src/
  index.ts                  public API: getStockPrices, getContStockPrices, and the generator
  types.ts                  public types
  utils/
    algorithm/
      algorithms.ts         model registry (name -> step function)
      algorithmParams.ts    parameters every model receives
      useRandomWalk.ts      one file per model
      useGBM.ts
      useOU.ts
      useJumpDiffusion.ts
    seed.ts                 seeded random numbers
    minMaxCheck.ts          min/max bounds
    killStock.ts            delisting threshold
    outputType.ts           float/int rounding
    applyStep.ts            step-size rounding
    validateOptions.ts      option validation
test/                       unit tests, mirroring src/
  statistics/               statistical checks for model output
examples/                   runnable scripts that import the built package
```

Only `src/index.ts` defines the public API. Anything not exported from it is internal and can change without a major release.

## Adding a model

1. Add `src/utils/algorithm/use<Model>.ts` exporting a function that takes `AlgorithmParams` and returns the next price. Draw randomness only through `seededRandom` so seeded output stays reproducible, and finish with the same delisting, bounds, and `outputType` steps as the existing models.
2. Add any new parameters to `AlgorithmParams`, `StockPriceOptions`, and `computeNextPrice` in `src/index.ts`.
3. Register the model in `src/utils/algorithm/algorithms.ts`. The `Algorithm` type picks it up automatically.
4. Add `test/use<Model>.test.ts`, and a statistical check under `test/statistics/` when the model has a property that can be measured (volatility, mean reversion, jump frequency).
5. Document the model and its parameters in the README.

## Testing

- Tests use [Vitest](https://vitest.dev/). Put tests in `test/` with a `.test.ts` suffix.
- Use a `seed` whenever a test depends on generated values, so it is deterministic.
- Drive the continuous generator with fake timers (`vi.useFakeTimers()` and `vi.advanceTimersByTime()`) instead of real delays.
- Statistical tests run on large seeded samples and compare against theoretical values with a stated tolerance; explain the tolerance in a comment.
- Coverage thresholds are enforced in CI (`vitest.config.mts`). Add tests with new code rather than lowering them.

## Release flow

Releases are automated with [release-please](.github/workflows/release-please.yaml):

1. Every push to `main` updates a release pull request that bumps the version and updates `CHANGELOG.md` from the commits since the last release. `feat` commits bump the minor version, `fix` and `perf` the patch version, and breaking changes the major version.
2. A maintainer merges the release pull request when it is ready to ship.
3. release-please tags the release and creates the GitHub release, and the same workflow then runs the tests and publishes the package to npm with provenance.

If the automated publish fails, run the [manual publish workflow](.github/workflows/publish.yaml) from the release tag (choose the tag under "Use workflow from").
