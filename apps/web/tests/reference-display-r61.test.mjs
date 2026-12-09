import test from "node:test";
import assert from "node:assert/strict";
// 2026-12-09 회신61(서버 v3ai): 참고 범위·참고점·누백 소수 넷째 자리·인하·아주 지역의사 권역 안내
import { referencePointOf } from "../src/lib/report-pure.ts";
import { compareWord, compareShort, referenceLabel } from "../src/lib/reference-display.ts";
import { needsRegionalEligibility } from "../src/lib/medical-general-basis.ts";

test("참고 범위(중앙대 의학 5075)는 위·아래 점수와 누백을 둘 다 받는다", () => {
  const p = referencePointOf({ label: "2027 수능 참고 범위", basis: "past_cut", score: "722.74", score_high: "722.80", top_percent_high: "0.0397", compare: "within", top_percent: "0.0427", pct_basis: "inclusive", source_year: 2026, source_cut50: "815.94", source_cut70: "815.24", note: "csat_excluding_attendance" });
  assert.equal(p.score_high, "722.80");
  assert.equal(p.top_percent, "0.0427");
  assert.equal(p.top_percent_high, "0.0397");
  assert.equal(p.compare, "within");
  assert.equal(compareWord(p, "within"), "비교 범위 안");
  assert.equal(compareWord(p, "above"), "비교 범위보다 높음");
  assert.equal(compareShort(p, "below"), "비교점 아래");
  assert.equal(referenceLabel(p), "2027 수능 비교 범위");
});
test("회신59 기준점 누백은 넷째 자리까지 그대로(100배 아님)", () => {
  const p = referencePointOf({ label: "2027 수능 기준점", basis: "coincide", score: "988.76", compare: "above", top_percent: "0.0122", source_year: 2026, source_cut50: "977.71", source_cut70: "977.71", note: null });
  assert.equal(p.top_percent, "0.0122");
  assert.equal(compareWord(p, "above"), "기준점보다 높음");
});
test("범위가 없는데 within 이 오면 비교를 버린다·70%컷만 있는 참고점", () => {
  const p = referencePointOf({ label: "2027 수능 참고점", basis: "past_cut", score: "516.00", compare: "within", top_percent: "1.0681", pct_basis: "strict", source_year: 2026, source_cut50: null, source_cut70: "526.50" });
  assert.equal(p.compare, null);
  assert.equal(p.source_cut50, null);
  assert.equal(p.pct_basis, "strict");
  assert.equal(compareWord(p, "below"), "비교점보다 낮음");
});
test("인하·아주 지역의사 12행은 권역 자격 확인 안내", () => {
  for (const n of [9755, 9760, 10805, 10810]) assert.equal(needsRegionalEligibility(`2027:${1000000000 + n}`), true);
  assert.equal(needsRegionalEligibility("2027:1000009761"), false);
});
