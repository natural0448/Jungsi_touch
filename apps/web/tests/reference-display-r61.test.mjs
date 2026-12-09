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
test("회신61 합본(서버 dep_r91): 다른 전형·지난해 다른 모집군 비교점 안내, 누백 없는 구간 행", async () => {
  const { REFERENCE_NOTE_TEXT } = await import("../src/lib/reference-display.ts");
  const a = referencePointOf({ label: "2027 수능 비교점", basis: "past_cut", score: "941.58", compare: "above", top_percent: "0.1556", pct_basis: "inclusive", source_year: 2026, source_cut50: null, source_cut70: "942.73", note: "same_campus_prior_track" });
  assert.equal(a.note, "same_campus_prior_track");
  assert.ok(REFERENCE_NOTE_TEXT[a.note].includes("다른 전형"));
  const b = referencePointOf({ label: "2027 수능 비교점", basis: "past_cut", score: "195.10", compare: null, source_year: 2025, source_cut50: null, source_cut70: "195.16", note: "previous_group" });
  assert.ok(REFERENCE_NOTE_TEXT[b.note].includes("다른 모집군"));
  const c = referencePointOf({ label: "2027 수능 비교점", basis: "past_cut", score: "96.50", compare: null, top_percent: null, pct_basis: "inclusive", source_year: 2026, source_cut50: null, source_cut70: "96.5", note: null });
  assert.equal(c.top_percent, undefined);
  for (const t of Object.values(REFERENCE_NOTE_TEXT)) assert.ok(!t.includes("참고"));
});
test("회신61 합본(서버 dep_r92): 근거 컷과 비교점 척도가 5배 넘게 다르면 한 줄 안내(세명대 꼬리표 행은 제외)", async () => {
  const { REFERENCE_SCALE_NOTE, referenceScaleDiffers } = await import("../src/lib/reference-display.ts");
  // 건국대(글로컬) 1831: 2026 공개 885(1,000점 환산) ↔ 2027 비교점 92.00(100점 수능 반영분)
  assert.equal(referenceScaleDiffers({ score: "92.00", source_cut50: "885", source_cut70: "885" }), true);
  assert.equal(referenceScaleDiffers({ score: "58.69", source_cut50: null, source_cut70: "544", note: "same_campus_prior_track" }), true);
  // 세명대 3909: 꼬리표가 이미 척도를 설명한다
  assert.equal(referenceScaleDiffers({ score: "981.70", source_cut50: "99.5", source_cut70: "99.3", note: "scale_100_times_10" }), false);
  // 같은 척도(원광대 4625, 경상국립 의예 321)
  assert.equal(referenceScaleDiffers({ score: "516.00", source_cut50: null, source_cut70: "526.50" }), false);
  assert.equal(referenceScaleDiffers({ score: "988.76", source_cut50: "977.71", source_cut70: "977.71" }), false);
  assert.equal(referenceScaleDiffers({ score: "92.00", source_cut50: null, source_cut70: null }), false);
  assert.ok(!REFERENCE_SCALE_NOTE.includes("참고"));
});
test("회신61 후속(611PK v13, 서버 dep_r93): 비교 범위 누백은 작은 값부터, 같으면 한 값, 통합 전 안내", async () => {
  const { rangePercentText, REFERENCE_NOTE_TEXT } = await import("../src/lib/reference-display.ts");
  // 서울신학대 사회복지 7235: 아래 점수 766 쪽 30.3375%, 위 점수 838 쪽 30.5267%
  assert.equal(rangePercentText("30.3375", "30.5267"), "30.3375%~30.5267%");
  // 건국대(글로컬) 1839: 아래 23.1323%, 위 22.9126%
  assert.equal(rangePercentText("23.1323", "22.9126"), "22.9126%~23.1323%");
  // 성균관대 의예 3837: 두 곡선 누백이 같다
  assert.equal(rangePercentText("0.0122", "0.0122"), "0.0122%");
  assert.equal(rangePercentText("0.0122", "<0.01"), "<0.01%~0.0122%");
  assert.ok(REFERENCE_NOTE_TEXT.prior_merger.includes("통합"));
  assert.ok(!REFERENCE_NOTE_TEXT.prior_merger.includes("참고"));
});
