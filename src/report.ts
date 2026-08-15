import { CRITERIA } from "./matrix.ts";
import type { Row, Summary } from "./matrix.ts";

function fixed(value: number): string {
  return value.toFixed(2);
}

export function renderMarkdown(rows: Row[], summary: Summary): string {
  const lines: string[] = [];
  lines.push("# Eval Matrix Report", "");
  lines.push(`rows: ${rows.length}  overall mean: ${fixed(summary.overall)}`, "");

  const header = ["prompt", "fixture", "repeat", ...CRITERIA, "mean"];
  lines.push(`| ${header.join(" | ")} |`);
  lines.push(`| ${header.map(() => "---").join(" | ")} |`);
  for (const row of rows) {
    const cells = [row.prompt, row.fixture, String(row.repeat)];
    for (const criterion of CRITERIA) {
      cells.push(String(row.scores[criterion]));
    }
    cells.push(fixed(row.mean));
    lines.push(`| ${cells.join(" | ")} |`);
  }

  lines.push("", "## Prompt means", "");
  for (const entry of summary.promptMeans) {
    lines.push(`- ${entry.name}: ${fixed(entry.mean)}`);
  }
  lines.push("", "## Fixture means", "");
  for (const entry of summary.fixtureMeans) {
    lines.push(`- ${entry.name}: ${fixed(entry.mean)}`);
  }

  lines.push("", "## Best row", "");
  if (summary.best === null) {
    lines.push("no rows scored");
  } else {
    const best = summary.best;
    lines.push(`${best.prompt} on ${best.fixture} (repeat ${best.repeat}): ${fixed(best.mean)}`);
  }
  lines.push("");
  return lines.join("\n");
}

export function renderJson(rows: Row[], summary: Summary): string {
  return `${JSON.stringify({ rows, summary }, null, 2)}\n`;
}
