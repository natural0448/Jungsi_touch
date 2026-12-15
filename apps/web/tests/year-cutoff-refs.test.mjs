import test from "node:test";
import assert from "node:assert/strict";

// 2026-12-15 회신26 답신: 참고 모형 추정(candidates.csat_year_cutoff_references)은 year_cutoffs 와 다른 칸으로만 옮긴다(계산 함수가 읽지 않게)
const { yearCutoffRefsOf, withYearCuts, yearCutoffsOf, schoolDisplayOf } = await import("../src/lib/report-pure.ts");

const ref = { academic_year: 2026, published_metric: "50%컷", reference_top_percent: "1.4", observation_id: "obs1", published_value: "955.6", label: "참고 모형 추정" };
const cut = { academic_year: 2025, published_metric: "70%컷", cutoff_top_percent: "2.1", observation_id: "obs2" };

test("참고 모형 추정은 모양이 맞는 것만, year_cutoffs 와 섞지 않는다", () => {
  const c = { csat_year_cutoffs: { A: [cut] }, csat_year_cutoff_references: { A: [ref, { ...ref, label: "x" }, { ...ref, reference_top_percent: "abc" }], B: [ref] } };
  assert.deepEqual(yearCutoffRefsOf(c, "A"), [ref]);
  assert.equal(yearCutoffRefsOf(c, "C"), undefined);
  assert.deepEqual(yearCutoffsOf(c, "A"), [cut]);
  const b = { code: "upward" };
  assert.deepEqual(withYearCuts(b, c, "A"), { code: "upward", year_cutoffs: [cut], year_cutoff_refs: [ref] });
  assert.deepEqual(withYearCuts(b, c, "B"), { code: "upward", year_cutoff_refs: [ref] });
  assert.equal(withYearCuts(b, c, "C"), b);
  assert.equal(withYearCuts(b, null, "A"), b);
});

test("판정 보류 행 표시에도 참고 모형 추정을 따로 옮긴다", () => {
  const c = { csat_year_cutoff_references: { A: [ref] }, csat_withheld: [{ offering_id: "A", reason: "final_cutoffs_pending", score_kind: "university_score", central_score: "900" }] };
  const d = schoolDisplayOf(c);
  assert.deepEqual(d.A.year_cutoff_refs, [ref]);
  assert.equal(d.A.year_cutoffs, undefined);
});
