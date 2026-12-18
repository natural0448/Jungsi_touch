import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { finalDisplayPoint, personalCsatPoint } from "../src/lib/personal-csat-point.ts";

// 2026-12-18 담당자 회신 D안(서버 dep_r169 final_display_edge)
const base = { basis: "reference_percentile", code: "aspirational", label: "소신", source: "g", held: false,
  school_rank: { central: null, best: "1.86", worst: "2.00" }, school_gain: { central: null, low: "-0.66", high: "-0.51" },
  final_display_edge: { rank: true, gain: true } };

test("표식 있으면 위치 worst·유불리 low 한 값, 원래 값은 그대로", () => {
  const b = finalDisplayPoint(base);
  assert.deepEqual(b.edgeView, { worst: "2.00", low: "-0.66", cross: false });
  assert.deepEqual(b.school_rank, base.school_rank);
});
test("0을 사이에 두면 cross(방향 단정 안 함)", () => {
  assert.equal(finalDisplayPoint({ ...base, school_gain: { central: null, low: "-0.26", high: "0.31" } }).edgeView.cross, true);
});
test("표식 없음·보류·범위 판정·interval·두 판정 상이·central 있음은 그대로", () => {
  for (const b of [{ ...base, final_display_edge: undefined }, { ...base, held: true }, { ...base, upper_code: "upward" },
    { ...base, judgment_basis: "interval" }, { ...base, school_record_note: "two_lanes_differ" }]) assert.equal(finalDisplayPoint(b).edgeView, undefined);
  const c = finalDisplayPoint({ ...base, school_rank: { central: "1.9", best: "1.86", worst: "2.00" }, school_gain: { central: "-0.6", low: "-0.66", high: "-0.51" } });
  assert.equal(c.edgeView, undefined);
  assert.equal(finalDisplayPoint({ ...base, final_display_edge: { rank: true, gain: false } }).edgeView.low, undefined);
});
test("선택 경로(personalCsatPoint)는 표식·edgeView 를 넘기지 않는다", () => {
  const p = personalCsatPoint({ ...base, edgeView: { worst: "2", cross: false } });
  assert.equal(p.edgeView, undefined); assert.equal(p.final_display_edge, undefined);
});
test("화면 연결: 목록·상세·리포트·배지", () => {
  const r = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.match(r("../src/app/admissions/possibilities/mine-parts.tsx"), /policy && final \? finalDisplayPoint\(raw\)/);
  assert.match(r("../src/app/admissions/possibilities/parts.tsx"), /const rk = edge\?\.worst \?/);
  assert.match(r("../src/components/csat-badge.tsx"), /보수 추정·방향 변동 가능/);
  assert.match(r("../src/app/reports/me/csat-picked.tsx"), /edgeView\?\.worst\) return `상위/);
});
