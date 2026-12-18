import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DS_NO_CAREER_PICK, DS_EXCLUDED, calcText, calcBreakdown, calcDefaults, calcFieldOf, calcKey, checkCalc, fieldWhat, GW_EXCLUDED, HN_EXCLUDED } from "../src/lib/school-record.ts";

/*
  2026-12-18 서버 dep_r166·dep_pro_r132: 광주대(032)·호남대(182) 원자료 입력. 점수 직접 입력은 422.
  저장 본문 { school_record: { school_id, calc } } — value·values·deduction 같이 보내지 않는다
*/
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const form = (o) => (k) => o[k] ?? "";

test("field.calc 모양 확인", () => {
  assert.deepEqual(calcFieldOf({ mode: "gw_domestic", source: null, hold: null }), { mode: "gw_domestic", source: null, hold: null });
  assert.equal(calcFieldOf({ mode: "hn_domestic2015", source: null, hold: "over_cap" }).hold, "over_cap");
  assert.equal(calcFieldOf({ mode: "other" }), null);
  assert.equal(calcFieldOf(null), null);
  assert.equal(fieldWhat({ component: "교과·출결", cap: "300", calc: { mode: "gw_domestic", source: null, hold: null } }), "대학 계산 점수 300점 만점");
});

test("광주대: 국내고만, 평균등급·결석일수", () => {
  assert.deepEqual(checkCalc("gw_domestic", form({ calc_kind: "domestic", calc_average: "3.27", calc_absent: "1" })),
    { ok: true, value: { kind: "domestic", average: "3.27", absent: 1, school_violence: false } });
  assert.deepEqual(checkCalc("gw_domestic", form({ calc_kind: "ged", calc_average: "3.27", calc_absent: "1" })), { ok: false, error: GW_EXCLUDED });
  assert.deepEqual(checkCalc("gw_domestic", form({ calc_kind: "domestic", calc_average: "3.27", calc_absent: "1", calc_violence: "on" })), { ok: false, error: GW_EXCLUDED });
  assert.equal(checkCalc("gw_domestic", form({ calc_kind: "domestic", calc_average: "3.275", calc_absent: "1" })).ok, false);
  assert.equal(checkCalc("gw_domestic", form({ calc_kind: "domestic", calc_average: "9.5", calc_absent: "1" })).ok, false);
  assert.equal(checkCalc("gw_domestic", form({ calc_kind: "domestic", calc_average: "3.27", calc_absent: "" })).ok, false);
  assert.equal(checkCalc("gw_domestic", form({})).ok, false);
  assert.equal(calcKey({ kind: "domestic", average: "3.27", absent: 1, school_violence: false }), "gw3p27a1");
});

test("호남대: 2015 개정 국내고만, 진로 0~3개·이수단위 70", () => {
  assert.deepEqual(checkCalc("hn_domestic2015", form({ calc_kind: "domestic2015", calc_average: "4.20", calc_career1: "A", calc_career2: "B", calc_units70: "yes" })),
    { ok: true, value: { kind: "domestic2015", average: "4.20", career: ["A", "B"], units70: true } });
  assert.deepEqual(checkCalc("hn_domestic2015", form({ calc_kind: "domestic2015", calc_average: "4", calc_units70: "no" })),
    { ok: true, value: { kind: "domestic2015", average: "4", career: [], units70: false } });
  assert.equal(checkCalc("hn_domestic2015", form({ calc_kind: "domestic2015", calc_average: "4" })).ok, false);
  assert.deepEqual(checkCalc("hn_domestic2015", form({ calc_kind: "before2015" })), { ok: false, error: HN_EXCLUDED });
  assert.equal(checkCalc("hn_domestic2015", form({ calc_kind: "domestic2015", calc_average: "4", calc_career1: "D", calc_units70: "no" })).ok, false);
});

test("저장된 원자료 → 양식 초깃값, 서버 계산 내역", () => {
  const c = { mode: "hn_domestic2015", hold: null, source: { kind: "domestic2015", average: "4.20", career: ["A", "B"], units70: true } };
  assert.deepEqual(calcDefaults(c), { calc_kind: "domestic2015", calc_average: "4.20", calc_career1: "A", calc_career2: "B", calc_units70: "yes" });
  assert.equal(calcBreakdown({ mode: "gw_domestic", hold: null, source: { kind: "domestic", average: "3.27", absent: 1, course: "180", attendance: "24" } }), "교과 180 + 출결 24");
  assert.equal(calcBreakdown({ mode: "gw_domestic", hold: null, source: null }), null);
  assert.equal(calcBreakdown({ mode: "hn_domestic2015", hold: null, source: { kind: "domestic2015", average: "4.20", career: ["A", "B"], units70: true, course: "21", career_points: "1.67", unit_points: "3" } }), "교과 21 + 진로 1.67 + 단위 3");
});

test("양식·저장: 원자료 학교는 calc 만 보낸다", () => {
  const f = src("../src/app/reports/me/school-record-field-form.tsx");
  assert.match(f, /\{!f\.calc && <input\s+name="value"/);
  assert.match(f, /<CalcFields calc=\{f\.calc\}/);
  const mine = src("../src/app/reports/me/school-record-actions.ts");
  assert.match(mine, /send\(src, caller, schoolId, \{ calc: c\.value \}/);
  const pro = src("../src/app/pro/actions.ts");
  assert.match(pro, /school_record: \{ school_id: schoolId, calc: c\.value \}/);
});

test("덕성 7001 ds_csat2(서버 배포 전 준비): 8칸 필수·정수 0~999, 교과 합 0은 거절", () => {
  assert.equal(calcFieldOf({ mode: "ds_csat2", source: null, hold: null }).mode, "ds_csat2");
  const full = { calc_kind: "ds2027", calc_g12: "0", calc_g34: "10", calc_g567: "3", calc_g8: "0", calc_g9: "0", calc_uA: "0", calc_uB: "7", calc_uC: "3" };
  assert.deepEqual(checkCalc("ds_csat2", form(full)),
    { ok: true, value: { kind: "ds2027", course: { g12: 0, g34: 10, g567: 3, g8: 0, g9: 0 }, career: { A: 0, B: 7, C: 3 } } });
  assert.equal(checkCalc("ds_csat2", form({ ...full, calc_g8: "" })).ok, false);
  assert.equal(checkCalc("ds_csat2", form({ ...full, calc_uA: "1.5" })).ok, false);
  assert.equal(checkCalc("ds_csat2", form({ ...full, calc_g9: "1000" })).ok, false);
  assert.deepEqual(checkCalc("ds_csat2", form({ ...full, calc_g34: "0", calc_g567: "0" })), { ok: false, error: DS_EXCLUDED });
  const v = checkCalc("ds_csat2", form(full)).value;
  assert.equal(calcKey(v), "ds0-10-3-0-0c0-7-3");
  assert.match(calcText(v), /3·4등급 10 · 5~7등급 3 .* B 7 · C 3/);
});

test("덕성 저장값 → 양식 초깃값·계산 내역", () => {
  const c = { mode: "ds_csat2", hold: null, source: { kind: "ds2027", course_units: { g12: 0, g34: 10, g567: 3, g8: 0, g9: 0 }, career_units: { A: 0, B: 7, C: 3 }, course_avg: "97.076923", career_avg: "98.4", career_case1: false, total1000: "972.09" } };
  const d = calcDefaults(c);
  assert.equal(d.calc_g34, "10"); assert.equal(d.calc_uB, "7"); assert.equal(d.calc_g12, "0");
  assert.equal(calcBreakdown(c), "교과 평균 97.076923 · 진로 평균 98.4 → 972.09/1000");
  assert.match(calcBreakdown({ ...c, source: { ...c.source, career_case1: true } }), /진로 과목 없음\(요강 표 적용\)/);
});

test("덕성: 진로 빈칸은 0이 아님 — '진로선택 과목 없음'을 골라야 0,0,0", () => {
  const base = { calc_kind: "ds2027", calc_g12: "1", calc_g34: "2", calc_g567: "0", calc_g8: "0", calc_g9: "0" };
  assert.equal(checkCalc("ds_csat2", form(base)).ok, false);
  assert.deepEqual(checkCalc("ds_csat2", form({ ...base, calc_uA: "0", calc_uB: "0", calc_uC: "0" })), { ok: false, error: DS_NO_CAREER_PICK });
  assert.deepEqual(checkCalc("ds_csat2", form({ ...base, calc_nocareer: "on" })).value.career, { A: 0, B: 0, C: 0 });
  assert.equal(calcDefaults({ mode: "ds_csat2", hold: null, source: { career_units: { A: 0, B: 0, C: 0 } } }).calc_nocareer, "on");
});
