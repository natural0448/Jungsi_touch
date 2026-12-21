// 2026-12-21 서버 dep_r215: 을지대 일반Ⅰ 이수단위 구분(lt80·ge80·unknown) + 3P 사유 구분(06)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkEulji, EULJI_RULE } from "../src/lib/eulji-units.ts";
import { fieldOf } from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("구분별 범위(양 끝 포함, 소수 둘째 자리까지)", () => {
  assert.equal(checkEulji("9.40", "lt80").ok, true);
  assert.equal(checkEulji("9.39", "lt80").ok, false);
  assert.equal(checkEulji("94", "lt80").ok, true);
  assert.equal(checkEulji("94.01", "lt80").ok, false);
  assert.equal(checkEulji("10", "ge80").ok, true);
  assert.equal(checkEulji("100.00", "ge80").ok, true);
  assert.equal(checkEulji("100.01", "ge80").ok, false);
  assert.equal(checkEulji("9.99", "unknown").ok, false);
  assert.equal(checkEulji("94.00", "unknown").ok, true);
  assert.equal(checkEulji("95", "unknown").ok, false);
  assert.equal(checkEulji("50.123", "ge80").ok, false);
  assert.equal(checkEulji("50", "x").ok, false);
});

test("서버 field.eulji 객체를 평면 칸으로 읽는다", () => {
  const f = fieldOf({ school_id: "126", school: "을지대", saves_used: 0, saves_limit: 4, corrections_left: 3, updated_at: null, groups: [],
    field: { input_open: true, component: "교과", cap: 100, min: 0, step: null, allowed: null, open_groups: 5, closed_groups: 0, value: null,
      eulji: { rule: EULJI_RULE, units: "lt80", recheck: true } } });
  assert.equal(f.eulji_rule, EULJI_RULE);
  assert.equal(f.eulji_units, "lt80");
  assert.equal(f.eulji_recheck, true);
  const g = fieldOf({ school_id: "001", school: "x", saves_used: 0, saves_limit: 4, corrections_left: 3, updated_at: null, groups: [],
    field: { input_open: true, component: null, cap: 100, min: 0, step: null, allowed: null, open_groups: 1, closed_groups: 0, value: null } });
  assert.equal(g.eulji_rule, null);
  assert.equal(g.eulji_recheck, false);
});

test("저장 본문·중복 판별 키에 구분, 전문가 경로 제외", () => {
  const act = read("src/app/reports/me/school-record-actions.ts");
  assert.match(act, /\{ value: u\.value, eulji_units: u\.band \}/);
  assert.match(act, /JSON\.stringify\(\[schoolId, EULJI_RULE, u\.value, u\.band\]\)/);
  assert.match(read("src/app/reports/me/school-record-field-form.tsx"), /action === saveSchoolRecord && s\.school_id === "126"/);
});

test("3P 수능 성분 비교 사유 구분(같은 응답 목록만)", () => {
  const c = read("src/app/admissions/favorable/csat-comparison.tsx");
  for (const t of ["비교 자료 없음", "수능 최저 미충족", "탐구 점수 환산 범위 확인", "수능 최저 충족 여부 확인 필요"]) assert.ok(c.includes(t), t);
  const ops = read("src/lib/report-ops.ts");
  assert.match(ops, /"csat_no_comparison" \| "csat_inquiry_cap"/);
  assert.match(ops, /fields\.csat_no_comparison = c\.csat_no_comparison/);
});

test("'넣을 점수' 글은 고른 구분의 상한(dep_r217 회신)", () => {
  const f = read("src/app/reports/me/school-record-field-form.tsx");
  assert.match(f, /const what = fieldWhat\(isEulji \? \{ \.\.\.f, cap: hi \/ 100 \} : f\);/);
  assert.doesNotMatch(f, /fieldWhat\(f\)/);
});
