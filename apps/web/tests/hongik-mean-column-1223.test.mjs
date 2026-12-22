// 2026-12-23 담당자 v2 회신 02_홍익33: 홍익대 2026 '50%컷' 33칸은 실제로 환산점수 평균. 50%컷을 빼고 기존 평균 원문을 ①에 보인다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyAdigaFill, parseAdigaFill, isMeanColumn, METRIC_IS_MEAN } from "../src/lib/p1-adiga-fill.ts";
import { publishedStats, altStats, yearStats } from "../src/lib/p1-published-stats.ts";

const UNKNOWN = "대학 발표 성적 · 기준 확인 중";
const cell = (v, o = {}) => ({ v, s: "pending_metadata", r: null, u: null, l: null, at: null, ctx: null, ...o });
const row = (o = {}) => ({ y: 2026, pk: "1000005716", ob: null, n: "홍익대학교", d: "건설환경공학과", t: "수능(일반전형)", g: "가", c: null, rg: null, idv: 1,
  rc: cell(null), cr: cell(null), ad: cell(null), rk: cell(null), c50: cell(null), c70: cell(null),
  alt: { s: "x", r: null, e: [cell("132.73", { l: "평균", b: UNKNOWN, co: "최종등록자", cc: "최종등록자", bc: "university_csat_weighted_standard_score" })] }, ...o });
const fill = parseAdigaFill(JSON.stringify({ format: "jungsi.p1-adiga-fill/v1",
  cells: { "2026|1000005716|50%컷": "132.7", "2026|1000005716|70%컷": "132.5", "2025|1000005716|50%컷": "129.9" } }));

test("33 PKs from the owner list, 2026 only", () => {
  const csv = readFileSync(new URL("./fixtures/hongik33-pks.txt", import.meta.url), "utf8").trim().split(/\s+/);
  assert.equal(csv.length, 33);
  for (const pk of csv) assert.ok(isMeanColumn(`2027:${pk}`, 2026), pk);
  assert.ok(!isMeanColumn("2027:1000005744", 2026));
  assert.ok(!isMeanColumn("2027:1000005716", 2025));
});
test("filled 50%컷 is dropped and the original mean shows in ①, 70%컷 stays", () => {
  const [r] = applyAdigaFill([row()], fill);
  assert.equal(r.c50.v, null); assert.equal(r.c50.r, METRIC_IS_MEAN);
  assert.equal(r.c70.v, "132.5");
  const [a, b] = publishedStats(r);
  assert.equal(a.label, "평균"); assert.equal(a.cell.v, "132.73");
  assert.equal(b.label, "70%컷"); assert.equal(b.cell.v, "132.5");
  assert.equal(altStats(r), null);
  assert.deepEqual(yearStats(r).map((s) => `${s.label} ${s.value}`), ["평균 132.73", "70%컷 132.5"]);
});
test("other years and other PKs are untouched", () => {
  const [y25] = applyAdigaFill([row({ y: 2025 })], fill);
  assert.equal(y25.c50.v, "129.9");
  const [other] = applyAdigaFill([row({ pk: "1000005744", c50: cell("130.1", { l: "50%컷", b: "대학 환산점수" }) })], null);
  assert.equal(other.c50.v, "130.1");
});
test("4P year evidence uses 1P stats instead of server 50%컷 for these rows", () => {
  const s = readFileSync(new URL("../src/app/admissions/possibilities/p1-year-cell.tsx", import.meta.url), "utf8");
  assert.match(s, /isMeanColumn\(pk, year\)/);
});
