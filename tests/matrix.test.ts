import test from "node:test";
import assert from "node:assert/strict";

import { listValue, parseIni } from "../src/ini.ts";
import { CRITERIA, expandMatrix, scoreFor, specFromIni, summarise } from "../src/matrix.ts";
import { renderJson, renderMarkdown } from "../src/report.ts";
import { parseArgs } from "../src/cli.ts";

const SAMPLE = [
  "[matrix]",
  "prompts = baseline, terse",
  "fixtures = login-form, checkout",
  "repeats = 2",
].join("\n");

test("parseIni reads sections and keys", () => {
  const ini = parseIni("[matrix]\nprompts = a, b\n\n[report]\ntitle = run one\n");
  assert.deepEqual(ini.matrix, { prompts: "a, b" });
  assert.equal(ini.report.title, "run one");
});

test("parseIni rejects malformed lines", () => {
  assert.throws(() => parseIni("[matrix]\nnot a pair\n"), /line 2/);
  assert.throws(() => parseIni("[matrix\n"), /unterminated/);
});

test("parseIni drops comments and blank lines", () => {
  const ini = parseIni("; note\n# note\n[matrix]\nrepeats = 3\n");
  assert.deepEqual(ini.matrix, { repeats: "3" });
});

test("listValue trims and drops empty entries", () => {
  assert.deepEqual(listValue(" a , b ,, c "), ["a", "b", "c"]);
  assert.deepEqual(listValue(undefined), []);
});

test("specFromIni applies the default repeat count", () => {
  const spec = specFromIni(parseIni(SAMPLE), null);
  assert.deepEqual(spec.prompts, ["baseline", "terse"]);
  assert.equal(spec.repeats, 2);
  assert.deepEqual(spec.criteria, CRITERIA);
});

test("specFromIni honours the repeats override", () => {
  const spec = specFromIni(parseIni(SAMPLE), 5);
  assert.equal(spec.repeats, 5);
});

test("specFromIni rejects missing sections and bad repeats", () => {
  assert.throws(() => specFromIni(parseIni("[other]\n"), null), /matrix/);
  assert.throws(() => specFromIni(parseIni(SAMPLE), 0), /repeats/);
});

test("expandMatrix multiplies prompts, fixtures and repeats", () => {
  const rows = expandMatrix(specFromIni(parseIni(SAMPLE), null));
  assert.equal(rows.length, 8);
  for (const criterion of CRITERIA) {
    assert.equal(typeof rows[0].scores[criterion], "number");
  }
  assert.ok(rows[0].mean >= 0 && rows[0].mean <= 5);
});

test("scoreFor is deterministic and bounded", () => {
  assert.equal(scoreFor("baseline", "checkout", 0, "accuracy"), scoreFor("baseline", "checkout", 0, "accuracy"));
  for (let repeat = 0; repeat < 20; repeat += 1) {
    const value = scoreFor("terse", "login-form", repeat, "format");
    assert.ok(value >= 0 && value <= 5);
  }
});

test("summarise reports means and a best row", () => {
  const rows = expandMatrix(specFromIni(parseIni(SAMPLE), null));
  const summary = summarise(rows);
  assert.equal(summary.promptMeans.length, 2);
  assert.equal(summary.fixtureMeans.length, 2);
  assert.ok(summary.best !== null);
  assert.equal(summary.best?.mean, Math.max(...rows.map((row) => row.mean)));
});

test("renderMarkdown emits a table and means", () => {
  const rows = expandMatrix(specFromIni(parseIni(SAMPLE), null));
  const markdown = renderMarkdown(rows, summarise(rows));
  assert.match(markdown, /^# Eval Matrix Report/);
  assert.match(markdown, /overall mean/);
  assert.match(markdown, /\| prompt \| fixture \| repeat \|/);
  assert.match(markdown, /## Prompt means/);
});

test("renderJson round-trips through JSON.parse", () => {
  const rows = expandMatrix(specFromIni(parseIni(SAMPLE), null));
  const payload = JSON.parse(renderJson(rows, summarise(rows))) as {
    rows: unknown[];
    summary: { overall: number };
  };
  assert.equal(payload.rows.length, rows.length);
  assert.equal(typeof payload.summary.overall, "number");
});

test("parseArgs accepts a matrix file and output flags", () => {
  const options = parseArgs(["matrix.ini", "--out", "report.md", "--repeats", "4"]);
  assert.equal(options.matrixPath, "matrix.ini");
  assert.equal(options.outPath, "report.md");
  assert.equal(options.format, "markdown");
  assert.equal(options.repeats, 4);
});

test("parseArgs switches to json output", () => {
  const options = parseArgs(["matrix.ini", "--json"]);
  assert.equal(options.format, "json");
  assert.equal(options.outPath, null);
});

test("parseArgs rejects unknown flags and missing values", () => {
  assert.throws(() => parseArgs(["matrix.ini", "--bogus"]), /unknown flag/);
  assert.throws(() => parseArgs(["matrix.ini", "--out"]), /--out requires a path/);
  assert.throws(() => parseArgs(["matrix.ini", "--repeats", "zero"]), /positive integer/);
  assert.throws(() => parseArgs([]), /exactly one matrix file/);
});
