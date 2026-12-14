import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-14 회신16 답신 P5/09: 한기대 3개 모집행 2024~2025 칸의 출처 표시(새 누백 없음, '참고' 금지)
test("한기대 과거 입결 출처 표시", () => {
  const s = readFileSync(new URL("../src/lib/history-notes.ts", import.meta.url), "utf8");
  assert.ok(!s.slice(s.indexOf("export const")).includes("참고"), "'참고' 금지");
  assert.equal((s.match(/"2027:100000885[567]\|202[45]"/g) ?? []).length, 6);
  assert.match(s, /분리 전 공학계열\(가군\) 공통 입시결과/);
  assert.match(s, /명칭 변경 전 사회계열\(나군\) 입시결과/);
  const cell = readFileSync(new URL("../src/app/admissions/possibilities/p1-year-cell.tsx", import.meta.url), "utf8");
  assert.match(cell, /stats\.length === 0 && note/);
  assert.match(cell, /note \? <span className="m">\{note\.text\}<\/span>/, "1페이지 값이 있는 해에도 출처 문구");
});
