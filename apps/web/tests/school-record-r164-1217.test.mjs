import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allowedFull, checkSchoolRecordValue, isTwoLanesDiffer, schoolRecordSplit, supplementNote, TWO_LANES_NOTE } from "../src/lib/school-record.ts";
import { recordSupplementOf, schoolDisplayOf } from "../src/lib/report-pure.ts";

/*
  2026-12-17 서버 dep_r164·dep_pro_r130(학생부 닫힌 칸 1차):
  - 광주여 9행: 교과(230~270, 5점) + 출결(22~30, 2점) 합계만 받는다. 두 계산 방식 단계가 다르면 band.school_record_note = two_lanes_differ
  - 초당대 2행: 총점 min(1000, 수능 + 학생부)
  - 부산대 의예·치의예 4행: csat_withheld[].record_supplement(표시 전용, 판정·추천에 안 씀)
*/
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const gwangju = [...new Set([230, 235, 240, 245, 250, 255, 260, 265, 270].flatMap((a) => [22, 24, 26, 28, 30].map((b) => a + b)))].map(String);

test("광주여: 간격이 고르지 않은 허용 값은 틀리게 넣으면 전체 목록으로 안내", () => {
  const g = { allowed: gwangju, min: null, cap: "300" };
  assert.equal(checkSchoolRecordValue(g, "254").ok, true);
  const bad = checkSchoolRecordValue(g, "253");
  assert.equal(bad.ok, false);
  assert.match(bad.error, /^가능한 점수: 252, 254, 256/);
  assert.match(allowedFull(g), /300$/);
  // 고른 간격(1점 단위 등)·9개 이하는 전체 목록을 따로 내지 않는다
  assert.equal(allowedFull({ allowed: ["99", "99.5", "100"] }), null);
  assert.equal(allowedFull({ allowed: Array.from({ length: 31 }, (_, i) => String(270 + i)) }), null);
});

test("초당대: 총점 1,000점이면 수능 몫을 빼서 보이지 않는다", () => {
  const capped = schoolRecordSplit({ score_scope: "school_record_applied", school_record_points: "400.00", school_score: { central: "1000.00" } });
  assert.equal(capped.capped, true);
  assert.equal(capped.record, "400");
  const normal = schoolRecordSplit({ score_scope: "school_record_applied", school_record_points: "300.00", school_score: { central: "950.00" } });
  assert.equal(normal.csat, "650.00");
  assert.equal(normal.capped, undefined);
});

test("two_lanes_differ: 배지 옆 '내신 미반영', 상세 한 줄", () => {
  assert.equal(isTwoLanesDiffer({ school_record_note: "two_lanes_differ" }), true);
  assert.equal(isTwoLanesDiffer({}), false);
  assert.equal(TWO_LANES_NOTE, "입력 내신 미반영: 두 계산 방식의 단계가 달라 기존 판정 유지");
  assert.match(src("../src/components/csat-badge.tsx"), /isTwoLanesDiffer\(band\)\) return[\s\S]{0,200}내신 미반영/);
  assert.match(src("../src/app/admissions/possibilities/parts.tsx"), /isTwoLanesDiffer\(band\) && <p className="key">\{TWO_LANES_NOTE\}<\/p>/);
});

test("record_supplement: 모양 확인 뒤 보류 표시에 옮기고, 목록·상세·담은 목록에 추정 총점", () => {
  const ok = { scope: "score_only", component: "학업충실도", assumed: "197.00", total: "798.79" };
  assert.deepEqual(recordSupplementOf(ok), ok);
  assert.equal(recordSupplementOf({ ...ok, scope: "judgment" }), undefined);
  assert.equal(recordSupplementOf({ ...ok, total: "79a" }), undefined);
  assert.equal(recordSupplementOf({ ...ok, assumed: "900.00" }), undefined);
  const d = schoolDisplayOf({ csat_withheld: [{ offering_id: "2027:1000000709", reason: "comparison_axis_unverified", score_kind: "university_score", central_score: "601.79", record_supplement: ok }] });
  assert.deepEqual(d["2027:1000000709"].record_supplement, ok);
  assert.equal(d["2027:1000000709"].reason, "comparison_axis_unverified");
  assert.equal(supplementNote(ok), "수능 환산점수와 학업충실도 추정치 197점을 합산한 추정 총점입니다. 대학의 실제 평가와 다를 수 있습니다.");
  const mine = src("../src/app/admissions/possibilities/mine-parts.tsx");
  assert.equal((mine.match(/추정 총점 \{c1\.recordSupplement\.total\}/g) || []).length, 2);
  assert.match(src("../src/app/reports/me/csat-picked.tsx"), /추정 총점 \{c1\.recordSupplement\.total\}/);
  assert.match(src("../src/app/admissions/possibilities/parts.tsx"), /추정 총점 \{c1\.recordSupplement\.total\}/);
  // 판정·추천 쪽에서는 읽지 않는다
  for (const f of ["../src/lib/final-campus-agreement.ts", "../src/lib/csat-held.ts"]) assert.doesNotMatch(src(f), /record_supplement|recordSupplement/);
});
