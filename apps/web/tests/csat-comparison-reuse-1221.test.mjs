// 2026-12-21: 3페이지를 다시 열어 재사용 묶음으로 그릴 때도 수능 성분 비교(build 응답에만 있음)가 남아야 한다
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ops = readFileSync(new URL("../src/lib/report-ops.ts", import.meta.url), "utf8");

test("재사용 묶음 타입에 personal_csat_comparison 이 있다", () => {
  assert.match(ops, /personal_csat_comparison\?: ReportDto\["personal_csat_comparison"\];\n\};/);
});

test("build 응답의 비교 목록을 재사용 묶음에 같이 저장한다(실채점만)", () => {
  assert.match(ops, /isFinal && built\.personal_csat_comparison \? \{ \.\.\.lists, personal_csat_comparison: built\.personal_csat_comparison \} : lists/);
});

test("재사용으로 그릴 때 실채점 리포트에 비교 목록을 되돌린다", () => {
  assert.match(ops, /personal_csat_comparison: comparison, \.\.\.exclusions \} = lists;/);
  assert.match(ops, /isCsatFinalOverall\(base\.overall\) && comparison \? \{ personal_csat_comparison: comparison \} : \{\}/);
});

test("옛 캐시(비교 목록 없음)를 쓰지 않게 열쇠 판을 올렸다", () => {
  assert.match(ops, /"final-v4-member-w1-501-r6-whole050"/);
  assert.doesNotMatch(ops, /"final-v4-member-w1-501-r5-whole"/);
});
