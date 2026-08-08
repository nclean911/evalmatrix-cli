import { createHash } from "node:crypto";

import type { IniFile, IniSection } from "./ini.ts";
import { listValue, required } from "./ini.ts";

export const CRITERIA = ["accuracy", "format", "brevity", "safety"] as const;

export type Criterion = (typeof CRITERIA)[number];

export type MatrixSpec = {
  prompts: string[];
  fixtures: string[];
  repeats: number;
  criteria: readonly Criterion[];
};

export type Row = {
  prompt: string;
  fixture: string;
  repeat: number;
  scores: Record<Criterion, number>;
  mean: number;
};

export type Mean = { name: string; mean: number };

export type Summary = {
  overall: number;
  promptMeans: Mean[];
  fixtureMeans: Mean[];
  best: Row | null;
};

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total / values.length;
}

function groupMeans(rows: Row[], pick: (row: Row) => string): Mean[] {
  const buckets = new Map<string, number[]>();
  for (const row of rows) {
    const key = pick(row);
    const bucket = buckets.get(key);
    if (bucket === undefined) {
      buckets.set(key, [row.mean]);
    } else {
      bucket.push(row.mean);
    }
  }
  const result: Mean[] = [];
  for (const [name, values] of buckets) {
    result.push({ name, mean: mean(values) });
  }
  return result.sort((left, right) => right.mean - left.mean || left.name.localeCompare(right.name));
}

export function specFromIni(ini: IniFile, repeatsOverride: number | null): MatrixSpec {
  const matrix: IniSection | undefined = ini.matrix;
  if (matrix === undefined) {
    throw new Error("missing [matrix] section");
  }
  const prompts = listValue(required(matrix, "prompts"));
  const fixtures = listValue(required(matrix, "fixtures"));
  if (prompts.length === 0) {
    throw new Error("matrix has no prompts");
  }
  if (fixtures.length === 0) {
    throw new Error("matrix has no fixtures");
  }
  const raw = repeatsOverride === null ? matrix.repeats ?? "1" : String(repeatsOverride);
  const repeats = Number.parseInt(raw, 10);
  if (!Number.isInteger(repeats) || repeats < 1) {
    throw new Error(`invalid repeats value: ${raw}`);
  }
  return { prompts, fixtures, repeats, criteria: CRITERIA };
}

export function scoreFor(prompt: string, fixture: string, repeat: number, criterion: Criterion): number {
  const key = [prompt, fixture, String(repeat), criterion].join("\u0000");
  const digest = createHash("sha256").update(key).digest();
  return digest[0] % 6;
}

export function expandMatrix(spec: MatrixSpec): Row[] {
  const rows: Row[] = [];
  for (const prompt of spec.prompts) {
    for (const fixture of spec.fixtures) {
      for (let repeat = 0; repeat < spec.repeats; repeat += 1) {
        const scores = {} as Record<Criterion, number>;
        for (const criterion of spec.criteria) {
          scores[criterion] = scoreFor(prompt, fixture, repeat, criterion);
        }
        const values = spec.criteria.map((criterion) => scores[criterion]);
        rows.push({ prompt, fixture, repeat, scores, mean: mean(values) });
      }
    }
  }
  return rows;
}

export function summarise(rows: Row[]): Summary {
  let best: Row | null = null;
  for (const row of rows) {
    if (best === null || row.mean > best.mean) {
      best = row;
    }
  }
  return {
    overall: mean(rows.map((row) => row.mean)),
    promptMeans: groupMeans(rows, (row) => row.prompt),
    fixtureMeans: groupMeans(rows, (row) => row.fixture),
    best,
  };
}
