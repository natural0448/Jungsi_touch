import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !/\.[cm]?[jt]sx?$|\.json$/.test(specifier)) {
    const url = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(url))) return next(url.href, context);
  }
  return next(specifier, context);
} });

// 2026-12-26 하태성 님 결정: 내 점수를 계산하지 못한 학과(반영 과목 불일치 등)도 지난 합격선 위치는 보인다. 비교·판정은 그대로
const { schoolDisplayOf, hasJudgedDisplay } = await import("../src/lib/report-pure.ts");
const { csatNoJudgmentView, csatC1Score } = await import("../src/lib/csat-conditions.ts");
const { yearCutoffLines, noCmpReason } = await import("../src/lib/year-cutoffs.ts");
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const cut = { academic_year: 2026, published_metric: "50%컷", cutoff_top_percent: "3.614597", observation_id: "o1" };
const M = "2027:1000010544", B = "2027:1", W = "2027:2";
const c = {
  csat_year_cutoffs: { [M]: [cut], [B]: [cut], [W]: [cut] },
  reference_university_groups: [{ offerings: [{ offering: { offering_id: B }, reference_band: { code: "target" } }, { offering: { offering_id: M } }] }],
  csat_withheld: [{ offering_id: W, reason: "final_cutoffs_pending", score_kind: "university_score", central_score: "900" }],
};

test("판정도 보류 사유도 없는 행만 지난 합격선 위치를 따로 담는다", () => {
  const d = schoolDisplayOf(c);
  assert.deepEqual(d[M], { reason: "years_only", score_kind: "university_score", central_score: null, year_cutoffs: [cut] });
  assert.equal(d[B], undefined);
  assert.equal(d[W].reason, "final_cutoffs_pending");
});

test("판정 문구·점수는 바뀌지 않는다", () => {
  const d = schoolDisplayOf(c), base = { subjects: [], score_basis: "actual_csat" };
  for (const min of [undefined, "condition", "unmet"]) {
    assert.deepEqual(csatNoJudgmentView(M, { ...base, provisional_school_display: d }, min), csatNoJudgmentView(M, base, min));
  }
  assert.equal(csatC1Score(M, { ...base, provisional_school_display: d }), null);
});

test("서버가 판단을 마친 것으로 세지 않는다(덜 온 응답을 오래 기억하지 않게)", () => {
  const { [M]: only } = schoolDisplayOf(c);
  assert.equal(hasJudgedDisplay({ [M]: only }), false);
  assert.equal(hasJudgedDisplay(schoolDisplayOf(c)), true);
  assert.equal(hasJudgedDisplay(undefined), false);
  assert.match(src("../src/lib/report-ops.ts"), /Object\.keys\(bands\)\.length \|\| hasJudgedDisplay\(display\)/);
});

test("위치는 나오고 내 위치와는 견주지 않는다", () => {
  const [y] = yearCutoffLines({ offering_id: M, year_cutoffs: [cut] }, null, null);
  assert.equal(y.lines[0].cutoff, "3.61");
  assert.equal(y.lines[0].mine, undefined);
  assert.equal(noCmpReason(false, false), "내 위치 없음");
  for (const f of ["../src/app/admissions/possibilities/mine-detail.tsx", "../src/app/reports/me/csat-picked.tsx"]) assert.match(src(f), /reason === "years_only" \? null :/);
});
