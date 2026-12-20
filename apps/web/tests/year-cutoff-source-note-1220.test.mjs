import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("연도별 근거 source_note(나사렛 2025 4칸)는 수치 옆에 붙이고, 칸이 없으면 아무것도 안 붙인다", () => {
  assert.match(read("src/lib/dto.ts"), /source_note\?: string \| null;/);
  const y = read("src/lib/year-cutoffs.ts");
  assert.match(y, /typeof c\.source_note === "string" && c\.source_note\.trim\(\)\) found\.sourceNote = /);
  const cell = read("src/app/admissions/possibilities/p1-year-cell.tsx");
  assert.equal((cell.match(/\{l\.sourceNote && <small className="cl-sn"> · \{l\.sourceNote\}<\/small>\}/g) ?? []).length, 2);
});
