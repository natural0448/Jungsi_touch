import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { round2 } from "../src/lib/school-record.ts";

// 2026-12-18 서버 dep_r178: 어디가 산출점수 한 칸 입력, 소수 넷째 자리까지 받아 둘째 자리 사사오입
test("둘째 자리 사사오입(정수로 계산)", () => {
  assert.equal(round2("296.624"), "296.62");
  assert.equal(round2("98.123"), "98.12");
  assert.equal(round2("296.625"), "296.63");
  assert.equal(round2("0.005"), "0.01");
  assert.equal(round2("99.995"), "100.00");
  assert.equal(round2("1.2"), "1.2");
  assert.equal(round2("7"), "7");
});

test("상지대 등급 평균 → 교과점수 계산 도움은 뺐고 출결 감점은 남김", () => {
  const ui = readFileSync(new URL("../src/app/reports/me/sangji-deduction.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(ui, /교과점수로 넣기|sj-grade|sangjiGradeScore/);
  assert.match(ui, /출결 감점/);
});

test("원자료 칸은 학교 번호가 아니라 서버 field.calc 유무로만 그린다", () => {
  const f = readFileSync(new URL("../src/app/reports/me/school-record-field-form.tsx", import.meta.url), "utf8");
  assert.match(f, /\{!f\.calc && <input/);
  assert.doesNotMatch(f, /school_id === "(032|182|054|083)"/);
});

// 2026-12-18 서버 dep_r179: 음수(경기대 하한 -0.5 · 만점 5) 입력
import { checkSchoolRecordValue, fieldHint } from "../src/lib/school-record.ts";
test("음수: 범위 검사·안내(round2 는 표시용)", () => {
  assert.equal(round2("-0.255"), "-0.26");
  assert.equal(round2("-0.254"), "-0.25");
  assert.equal(round2("-0.004"), "0.00");
  assert.equal(round2("-0.5"), "-0.5");
  const kg = { allowed: [], min: "-0.5", cap: "5", step: null };
  assert.deepEqual(checkSchoolRecordValue(kg, "-0.5"), { ok: true, value: "-0.5" });
  assert.deepEqual(checkSchoolRecordValue(kg, "-0.25"), { ok: true, value: "-0.25" });
  // 2026-12-20 dep_r198: 반올림 없이 정확한 값으로 검사(-0.504 는 하한 -0.5 밖)
  assert.equal(checkSchoolRecordValue(kg, "-0.504").ok, false);
  assert.deepEqual(checkSchoolRecordValue(kg, "-0.4999999"), { ok: true, value: "-0.4999999" });
  assert.equal(checkSchoolRecordValue(kg, "-1").ok, false);
  assert.equal(checkSchoolRecordValue(kg, "4.9").ok, true);
  assert.equal(checkSchoolRecordValue(kg, "--1").ok, false);
  assert.equal(checkSchoolRecordValue({ allowed: [], min: "0", cap: "100", step: null }, "-1").ok, false);
  assert.match(fieldHint(kg), /-0\.5~5/);
});

// 2026-12-20 담당자 회신 04_record(서버 dep_r198): 소수 일곱째 자리까지, 반올림 없이 그대로
test("소수 7자리까지 원입력 그대로 보내고 정확한 값으로 검사", () => {
  const g = { allowed: [], min: "0", cap: "300", step: null };
  assert.deepEqual(checkSchoolRecordValue(g, "296.6245718"), { ok: true, value: "296.6245718" });
  assert.equal(checkSchoolRecordValue(g, "296.62457181").ok, false);
  assert.equal(checkSchoolRecordValue(g, "300.0000001").ok, false);
  assert.deepEqual(checkSchoolRecordValue(g, "300.0000000"), { ok: true, value: "300.0000000" });
  // 광주여: 서버 허용 목록 그대로, 정확히 같은 값만
  const gw = { allowed: ["253", "253.33", "253.67", "254"], min: null, cap: null, step: null };
  assert.deepEqual(checkSchoolRecordValue(gw, "253.330"), { ok: true, value: "253.33" });
  assert.equal(checkSchoolRecordValue(gw, "253.334").ok, false);
  assert.equal(checkSchoolRecordValue(gw, "252").ok, false);
  // 단위 검사도 정확한 값
  const st = { allowed: [], min: "0", cap: "10", step: "0.5" };
  assert.equal(checkSchoolRecordValue(st, "9.5").ok, true);
  assert.equal(checkSchoolRecordValue(st, "9.504").ok, false);
});
