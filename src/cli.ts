import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { parseIni } from "./ini.ts";
import { expandMatrix, specFromIni, summarise } from "./matrix.ts";
import { renderJson, renderMarkdown } from "./report.ts";

export type OutputFormat = "markdown" | "json";

export type CliOptions = {
  matrixPath: string;
  outPath: string | null;
  format: OutputFormat;
  repeats: number | null;
};

export const USAGE = "usage: evalmatrix <matrix.ini> [--out report.md] [--json] [--repeats N]";

export function parseArgs(argv: string[]): CliOptions {
  const positional: string[] = [];
  let outPath: string | null = null;
  let format: OutputFormat = "markdown";
  let repeats: number | null = null;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--out") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("--out requires a path");
      }
      outPath = value;
      index += 1;
    } else if (arg === "--json") {
      format = "json";
    } else if (arg === "--repeats") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("--repeats requires a number");
      }
      const parsed = Number.parseInt(value, 10);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`--repeats must be a positive integer, got ${value}`);
      }
      repeats = parsed;
      index += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length !== 1) {
    throw new Error("expected exactly one matrix file");
  }

  return { matrixPath: positional[0], outPath, format, repeats };
}

export function main(argv: string[]): number {
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n${USAGE}\n`);
    return 2;
  }

  try {
    const text = readFileSync(resolve(options.matrixPath), "utf8");
    const spec = specFromIni(parseIni(text), options.repeats);
    const rows = expandMatrix(spec);
    const summary = summarise(rows);
    const output = options.format === "json" ? renderJson(rows, summary) : renderMarkdown(rows, summary);
    if (options.outPath === null) {
      process.stdout.write(output);
    } else {
      writeFileSync(resolve(options.outPath), output, "utf8");
      const line = `wrote ${options.outPath} (${rows.length} rows, overall mean ${summary.overall.toFixed(2)})\n`;
      process.stdout.write(line);
    }
    return 0;
  } catch (error) {
    process.stderr.write(`evalmatrix: ${(error as Error).message}\n`);
    return 1;
  }
}

const entry = process.argv[1] === undefined ? "" : pathToFileURL(process.argv[1]).href;
if (entry === import.meta.url) {
  process.exitCode = main(process.argv.slice(2));
}
