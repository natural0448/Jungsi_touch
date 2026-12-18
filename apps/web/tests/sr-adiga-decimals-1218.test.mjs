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
