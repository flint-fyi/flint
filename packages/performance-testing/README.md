<h1 align="center"><code>@flint.fyi/performance-testing</code></h1>

<p align="center">
	Runs performance measurements for Flint and other linters.
	❤️‍🔥
</p>

> Requires [Hyperfine 2](https://github.com/sharkdp/hyperfine/releases/tag/v2.0.0) to be installed globally.
> Memory measurements, typescript-eslint's `tsgo` and `tsrs` backends, and Oxlint require a `ps` command that can list every process, as on Linux and macOS.
> Elsewhere, such as on Windows, memory shows as unavailable, and those backends, Oxlint, and the scenarios that start from a cache show as failed.

## Running Performance Testing

From the repository root, create Flint's publishable artifacts with:

```shell
pnpm build
pnpm --filter-prod flint... --filter-prod @flint.fyi/astro... --filter-prod @flint.fyi/svelte... --filter-prod @flint.fyi/vue... pack
```

Generate the fixtures and run every comparison and native scenario from the repository root with:

```shell
pnpm --filter=performance-testing generate
pnpm --filter=performance-testing measure
```

`generate` replaces `packages/performance-testing/cases`, which gets one workspace for ESLint, one for Oxlint, and one for each Flint checkout, with identical fixtures in each.

`measure` runs each size-and-rule comparison, then Flint's scenarios: cold project startup, a warm unchanged lint, one changed file after a cached lint, type-aware rules, Astro, Svelte, and Vue.
Run one `measure` at a time, as sessions would share each scenario's cache as well as the machine.
It prints Markdown tables, and saves them along with the raw time and memory of every run under `packages/performance-testing/results`.

## Variants

One session can compare any of these variants:

| Variant         | What it runs                                                            | Measured by default |
| --------------- | ----------------------------------------------------------------------- | ------------------- |
| `tseslint`      | ESLint and typescript-eslint with its classic TypeScript backend        | Yes                 |
| `tseslint-tsgo` | The same, with typescript-eslint's experimental `tsgo` backend          | No                  |
| `tseslint-tsrs` | The same, with typescript-eslint's experimental `tsrs` backend          | No                  |
| `oxlint`        | Oxlint, with its type-aware rules run by tsgolint                       | No                  |
| `flint`         | The Flint checkout that this package is in                              | Yes                 |
| `flint@<label>` | Another Flint checkout, given to `generate` as `--flint <label>=<path>` | Yes                 |

Build and pack each other checkout the same way as this one, then name as many as you'd like:

```shell
pnpm --filter=performance-testing generate --flint main=$(realpath ../flint-main)
pnpm --filter=performance-testing measure --variants tseslint,tseslint-tsgo,flint@main,flint
```

Every checkout runs the rules that this one implements, so cases with a rule that another checkout doesn't have yet show as `failed` for it.

### Comparing Oxlint

Oxlint doesn't have every rule in `common` and `many`, so it's only measured in cases where it has all of them.
`common-oxlint` and `many-oxlint` keep the rules that all three linters have:

```shell
pnpm --filter=performance-testing generate --rules 1,common-oxlint,many-oxlint
pnpm --filter=performance-testing measure --variants tseslint,oxlint,flint --scenarios none
```

Changes in those rows can't be compared with the ones for `common` and `many`, which run more rules.
Each rule is compared with the Oxlint rule of the same name as ESLint's, unless the rules check different things by default, or Oxlint only runs its rule on JavaScript files.

## Options

Lists are separated by commas, and `none` is an empty list.

| Option                   | Scripts               | What it sets                                                                                                                                           |
| ------------------------ | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--files`                | `generate`, `measure` | File counts, rounded to a power of two                                                                                                                 |
| `--rules`                | `generate`, `measure` | Rule sets: `1`, `common`, `many`, `extra` (`many` without `common`), `common-oxlint`, `many-oxlint`, or any single `ts` rule with an ESLint equivalent |
| `--flint <label>=<path>` | `generate`            | Another Flint checkout, as many times as needed                                                                                                        |
| `--variants`             | `measure`             | Variants to measure                                                                                                                                    |
| `--scenarios`            | `measure`             | Scenarios to measure                                                                                                                                   |
| `--runs`                 | `measure`             | Timed runs, instead of 10, or 3 for commands that take at least 10 seconds                                                                             |
| `--memory-runs`          | `measure`             | Memory runs, instead of 3, or 2 for commands that take at least 10 seconds                                                                             |
| `--references`           | `measure`, `report`   | Variants to compare against, instead of every other measured one                                                                                       |

`measure` can only select what `generate` was told to create.
Changes are given for `flint`, or for the last measured variant when `flint` isn't measured.

To find which rules make a large rule set slow, measure parts of it on their own:

```shell
pnpm --filter=performance-testing generate --files 1024 --rules common,extra,deprecated
pnpm --filter=performance-testing measure --files 1024 --scenarios none
```

To compare the same results against other references, pass the saved JSON to `report`:

```shell
pnpm --filter=performance-testing report results/2026-01-01T00-00-00.000Z.json --references flint@main
```

## How Measurements Work

Each variant first runs once to fill caches, such as Node.js's compile cache.
It then runs while its memory is sampled.
Hyperfine then times separate runs with nothing sampling them, so sampling can't slow down the reported times.

Memory is the highest total resident memory across every process the linter started, sampled with `ps`.
Hyperfine's own peak memory only covers the single largest process, which leaves out TypeScript's native process.
Resident memory counts pages that processes share once for each of them.

A variant shows as `failed` instead of getting a time when any of its runs crashes, lints a different number of files, or changes what it reports.
Flint and Oxlint also fail when they run a different number of rules than the case has, and typescript-eslint and Oxlint when the wrong native process starts, or none does.
Changes are marked with an asterisk, and the rules are listed, when a rule didn't report the same number of problems in both variants.
Rules that report nothing in the fixtures aren't checked, which is most of `many`: they count as run even if they stopped working.
Flint's number of files is how many it found, so reports in some of the nested files check that those were linted.
The Astro, Svelte, and Vue scenarios run each checkout's own `logical` preset, so their changes are also marked when the numbers of rules differ.

The warm and changed-file scenarios prepare the cache again before every run so runs do not share cache state.
The changed-file scenario adds a report to its file, so measure it beside another checkout to see whether a stale cache hid that report.
Linters only get the environment variables that programs need to start, so variables such as `NODE_OPTIONS` can't change what is measured.

Results include a warning when:

- Other programs kept more than 1.5 cores busy on average during timing
- Memory sampling missed a native process, or more than 5% of what Hyperfine saw a single process use
- Memory was sampled fewer than 8 times in a run
- No variant reported anything in a case
- A checkout's source files were newer than its built or packed packages, or changed after `generate`

Rules aren't timed individually, because Flint doesn't expose timings within a run and the first rule to ask for a type pays for every later rule that reuses it.
