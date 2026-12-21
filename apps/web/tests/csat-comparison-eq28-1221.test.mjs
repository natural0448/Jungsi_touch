import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("3페이지 수능 성분 비교: 개인 실채점만, 16칸·안양 1칸, 판·카탈로그 일치 때만(dep_r214)", () => {
  const c = src("app/admissions/favorable/csat-comparison.tsx");
  assert.match(c, /block\.kind !== "p3_component_v1"/);
  assert.match(c, /block\.revision !== report\.report_version/);
  assert.match(c, /block\.catalog !== report\.candidates\?\.catalog_version/);
  assert.match(c, /block\.items\.length !== 16/);
  assert.match(c, /kind === "best_three"\)\.length !== 1/);
  assert.match(c, /"우수 3영역 점수" : "수능 반영분"/);
  assert.ok(!/참고|입결|누백/.test(c));
  const page = src("app/admissions/favorable/page.tsx");
  assert.equal((page.match(/csatFinalOnly\(report\) && !provisionalOnly\(report\) && <CsatComparison report=\{report\} \/>/g) ?? []).length, 2);
});

test("재계산 실패·범위 밖 응답에는 비교 목록을 싣지 않는다", () => {
  const ops = src("lib/report-ops.ts");
  assert.match(ops, /if \(isFinal\) r = \{ \.\.\.r, personal_csat_comparison: null \};/);
  assert.match(ops, /isFinal \? \{ personal_csat_comparison: built\.personal_csat_comparison \?\? null \} : \{\}/);
});

test("한국교원대 지정 과목 독립 추정: 일반 참고 추정과 섞지 않고 발표 칸 옆에만", () => {
  const cell = src("app/admissions/possibilities/p1-year-cell.tsx");
  assert.match(cell, /r\.observation_id !== "estimate:lang-v1:" \+ year \+ ":" \+ cut \+ ":" \+ pk/);
  assert.match(cell, /r\.label !== "지정 과목 독립 추정" && !refUsed\.has\(k\)/);
  assert.match(src("lib/report-pure.ts"), /x\.label === "참고 모형 추정" \|\| x\.label === "지정 과목 독립 추정"/);
});

test("상위 % 반올림: 소수 6자리 → 소수 1자리(6.65→6.7)", () => {
  const pct = (s) => (Math.floor((Number(s.replace(".", "")) + 50000) / 100000) / 10).toFixed(1);
  assert.equal(pct("6.650000"), "6.7");
  assert.equal(pct("5.940000"), "5.9");
  assert.equal(pct("12.349999"), "12.3");
});
