// 2026-12-17 하태성 님 결정(서버 dep_r146): 학생부 정량 반영 631행은 csat_withheld reason=school_record_input_required → '내신 입력 필요'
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
const { schoolDisplayOf } = await import("../src/lib/report-pure.ts");
const { csatNoJudgmentView, SCHOOL_RECORD_REQUIRED } = await import("../src/lib/csat-conditions.ts");

const id = "2027:1000009999";
const row = (reason) => ({ offering_id: id, reason, score_kind: "csat_component", central_score: null });
const overall = (d) => ({ subjects: [], provisional_school_display: d });

test("새 사유는 '내신 입력 필요'와 정해진 안내", () => {
  const d = schoolDisplayOf({ csat_withheld: [row("school_record_input_required")] });
  assert.equal(d[id].reason, "school_record_input_required");
  assert.equal(d[id].central_rank, undefined);
  const v = csatNoJudgmentView(id, overall(d));
  assert.equal(v.label, "내신 입력 필요");
  assert.equal(v.cls, "check");
  assert.equal(v.desc, "이 대학은 학생부(내신) 점수를 함께 반영합니다. 대학별 내신 환산점수를 입력하면 판정을 볼 수 있습니다. 입력 기능은 곧 열립니다.");
  assert.equal(SCHOOL_RECORD_REQUIRED.label, "내신 입력 필요");
});

test("central_rank 가 와도 위치를 붙이지 않는다", () => {
  const d = schoolDisplayOf({ csat_withheld: [{ ...row("school_record_input_required"), central_score: "600.1", central_rank: { basis: "csat_component", top_percent: "3.2" } }] });
  assert.equal(d[id].central_rank, undefined);
});

test("모르는 사유는 오류 없이 건너뛴다(판정 준비 중)", () => {
  const d = schoolDisplayOf({ csat_withheld: [row("something_new"), null, { reason: "x" }] });
  assert.deepEqual(d, {});
  // 사유를 모르는 화면(ship330 이전)과 같은 동작: 오류 없이 일반 '비교 기준 확인 필요'(판정 준비 중 묶음)
  const v = csatNoJudgmentView(id, overall(d));
  assert.equal(v?.label, "비교 기준 확인 필요");
});

test("안내 화면 표시 목록에도 있다", () => {
  assert.match(readFileSync(new URL("../src/app/guide/page.tsx", import.meta.url), "utf8"), /label: "내신 입력 필요"/);
});
