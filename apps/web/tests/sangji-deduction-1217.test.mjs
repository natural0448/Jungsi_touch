import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  checkDeduction, checkSchoolRecordValue, fieldWhat, deductionFieldOf, deductionKey, deductionText, fieldHint, sangjiAbsence, sangjiDeduction, sangjiGradeScore, splitText,
} from "../src/lib/school-record.ts";

/*
  2026-12-17 서버 dep_r165·dep_pro_r131: 상지대 28행(담당자 v3 team_a/05 1절)
  전형총점 = 수능 + 교과점수 − 출결 감점. 교과점수 = (105 − 5 × 등급 평균) × 2, 9.00 → 0
*/
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sangji = { allowed: null, min: "120.1", cap: "200", step: "0.1", zero_allowed: true };

test("등급 평균 → 교과점수", () => {
  assert.equal(sangjiGradeScore("1.43"), "195.7");
  assert.equal(sangjiGradeScore("1"), "200");
  assert.equal(sangjiGradeScore("1.00"), "200");
  assert.equal(sangjiGradeScore("8.99"), "120.1");
  assert.equal(sangjiGradeScore("4.5"), "165");
  assert.equal(sangjiGradeScore("9"), "0");
  assert.equal(sangjiGradeScore("9.01"), null);
  assert.equal(sangjiGradeScore("0.9"), null);
  assert.equal(sangjiGradeScore("1.234"), null);
});

test("교과 칸: 120.1~200(0.1 단위) 또는 0", () => {
  assert.deepEqual(checkSchoolRecordValue(sangji, "195.7"), { ok: true, value: "195.7" });
  assert.deepEqual(checkSchoolRecordValue(sangji, "0"), { ok: true, value: "0" });
  assert.equal(checkSchoolRecordValue(sangji, "100").ok, false);
  assert.equal(checkSchoolRecordValue(sangji, "195.75").ok, false);
  assert.equal(checkSchoolRecordValue({ ...sangji, zero_allowed: false }, "0").ok, false);
  assert.equal(fieldHint(sangji), "가능한 점수: 120.1~200, 0.1점 단위 또는 0");
});

test("출결 감점 규칙", () => {
  const s = (absent, late, early, missed) => ({ kind: "school", absent, late, early, missed });
  assert.equal(sangjiAbsence(s(1, 2, 2, 1)), 2);
  assert.equal(sangjiDeduction(s(3, 2, 0, 0)), 0);
  assert.equal(sangjiDeduction(s(3, 3, 0, 0)), 5);
  assert.equal(sangjiDeduction(s(6, 2, 0, 0)), 5);
  assert.equal(sangjiDeduction(s(7, 0, 0, 0)), 10);
  assert.equal(sangjiDeduction(s(10, 2, 0, 0)), 10);
  assert.equal(sangjiDeduction(s(11, 0, 0, 0)), 15);
  assert.equal(sangjiDeduction(s(19, 2, 0, 0)), 15);
  assert.equal(sangjiDeduction(s(19, 3, 0, 0)), 25);
  assert.equal(sangjiDeduction({ kind: "ged", average: "95" }), 0);
  assert.equal(sangjiDeduction({ kind: "ged", average: "94.99" }), 5);
  assert.equal(sangjiDeduction({ kind: "ged", average: "85" }), 5);
  assert.equal(sangjiDeduction({ kind: "ged", average: "70" }), 10);
  assert.equal(sangjiDeduction({ kind: "ged", average: "60" }), 15);
  assert.equal(sangjiDeduction({ kind: "ged", average: "59.99" }), null);
  assert.equal(sangjiDeduction({ kind: "direct", points: "25" }), 25);
});

test("양식 → deduction: 빈칸은 0으로 바꾸지 않는다", () => {
  const form = (o) => (k) => o[k] ?? "";
  assert.deepEqual(checkDeduction(form({})), { ok: true, value: null });
  assert.equal(checkDeduction(form({ ded_kind: "school", ded_absent: "1", ded_late: "0", ded_early: "" , ded_missed: "0" })).ok, false);
  assert.deepEqual(checkDeduction(form({ ded_kind: "school", ded_absent: "1", ded_late: "0", ded_early: "0", ded_missed: "4" })), { ok: true, value: { kind: "school", absent: 1, late: 0, early: 0, missed: 4 } });
  assert.equal(checkDeduction(form({ ded_kind: "school", ded_absent: "1.5", ded_late: "0", ded_early: "0", ded_missed: "0" })).ok, false);
  assert.deepEqual(checkDeduction(form({ ded_kind: "ged", ded_average: "92.5" })), { ok: true, value: { kind: "ged", average: "92.5" } });
  assert.equal(checkDeduction(form({ ded_kind: "ged", ded_average: "59" })).ok, false);
  assert.equal(checkDeduction(form({ ded_kind: "ged", ded_average: "92.555" })).ok, false);
  assert.deepEqual(checkDeduction(form({ ded_kind: "direct", ded_points: "10" })), { ok: true, value: { kind: "direct", points: "10" } });
  assert.equal(checkDeduction(form({ ded_kind: "direct", ded_points: "20" })).ok, false);
  assert.equal(deductionKey({ kind: "ged", average: "92.5" }), "g92p5");
  assert.match(deductionText({ kind: "school", absent: 3, late: 3, early: 0, missed: 0 }), /환산 결석 4일, 감점 5점/);
});

test("조회 응답 field.deduction 모양 확인", () => {
  assert.deepEqual(deductionFieldOf({ mode: "sangji_attendance", points: "5", source: { kind: "school", absent: 4, late: 0, early: 0, missed: 0 } }),
    { mode: "sangji_attendance", points: "5", source: { kind: "school", absent: 4, late: 0, early: 0, missed: 0 } });
  assert.deepEqual(deductionFieldOf({ mode: "sangji_attendance", points: null, source: null }), { mode: "sangji_attendance", points: null, source: null });
  assert.equal(deductionFieldOf({ mode: "other" }), null);
  assert.equal(deductionFieldOf({ mode: "sangji_attendance", points: "5", source: { kind: "school", absent: -1, late: 0, early: 0, missed: 0 } }).source, null);
});

test("판정 점수: 순점수가 음수면 '수능 X − 내신 감점 25'", () => {
  assert.equal(splitText({ csat: "650.00", record: "-25" }), "수능 650.00 − 내신 감점 25");
  assert.equal(splitText({ csat: "650.00", record: "190.7" }), "수능 650.00 + 내신 190.7");
});

test("양식·저장: 상지대만 deduction 을 보낸다(다른 학교는 서버 422)", () => {
  const form = src("../src/app/reports/me/school-record-field-form.tsx");
  assert.match(form, /\{f\.deduction && \(\s*<SangjiDeduction/);
  const mine = src("../src/app/reports/me/school-record-actions.ts");
  assert.match(mine, /const d = f\.deduction \? checkDeduction/);
  assert.match(mine, /d\.value \? \{ value: r\.value, deduction: d\.value \} : \{ value: r\.value \}/);
  const pro = src("../src/app/pro/actions.ts");
  assert.match(pro, /const d = f\.deduction \? checkDeduction/);
  assert.match(pro, /\.\.\.\(d\.value \? \{ deduction: d\.value \} : \{\}\)/);
  const ui = src("../src/app/reports/me/sangji-deduction.tsx");
  assert.match(ui, /SANGJI_NEED_DEDUCTION/);
  assert.match(ui, /질병·인정 결석은 넣지 않습니다/);
});

test("상지대 '넣을 점수'는 교과 점수만", () => {
  assert.equal(fieldWhat({ component: "교과·출결", cap: "200", deduction: { mode: "sangji_attendance", points: null, source: null } }), "교과 점수 200점 만점");
  assert.equal(fieldWhat({ component: "교과·출결", cap: "200" }), "교과+출결 합산 200점 만점");
});
