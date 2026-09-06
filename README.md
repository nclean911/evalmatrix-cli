# evalmatrix-cli

Score prompt variants over a fixed fixture set and get one table you can diff between runs.

```sh
git clone https://github.com/nclean911/evalmatrix-cli
cd evalmatrix-cli
node --experimental-strip-types src/cli.ts matrix.ini --out report.md
```

Every prompt is paired with every fixture, `repeats` times. A matrix file is plain ini:

```ini
[matrix]
prompts = baseline, terse, structured
fixtures = login-form, checkout, empty-cart
repeats = 2
```

The run prints one line and writes the report:

```text
$ node --experimental-strip-types src/cli.ts matrix.ini --out report.md
wrote report.md (18 rows, overall mean 2.61)
```

## Options

| flag | argument | default | notes |
| --- | --- | --- | --- |
| `--out` | path | stdout | destination for the report |
| `--json` | none | markdown | emit rows as JSON instead of a table |
| `--repeats` | integer | `[matrix] repeats` | overrides the value from the file |
| `--help` | none | none | print usage |

Exit codes: `0` success, `1` unreadable matrix or write failure, `2` unknown or incomplete flags.

## Output format

The Markdown report opens with a header block (`rows`, `overall mean`), then one table row per
(prompt, fixture, repeat) with a score per criterion in `0..5`, followed by prompt means, fixture
means and the best single row. JSON output is `{ "rows": [...], "summary": {...} }` with the same
numbers.

## Scoring

Every cell is derived from a SHA-256 digest of the prompt, fixture, repeat index and criterion
name, mapped into `0..5`. Nothing is sampled at runtime, so re-running a matrix produces
byte-identical output and the report can act as a regression baseline while the scorer is a stub.

## Project layout

```text
src/ini.ts      ini parsing and list helpers
src/matrix.ts   spec expansion, scoring, summary
src/report.ts   markdown and json renderers
src/cli.ts      flag parsing and entry point
tests/          node:test suites
```

## Development and tests

```sh
node --experimental-strip-types --test tests/
node --experimental-strip-types --check src/cli.ts
```

No npm dependencies. Only `node:fs`, `node:path`, `node:crypto`, `node:url` and `node:test`.

## Limitations

The scorer is a placeholder, not a model call. Reports are never cached, so a large matrix
re-scores every row. Ini values cannot span multiple lines.

## License

MIT. See `LICENSE`.
