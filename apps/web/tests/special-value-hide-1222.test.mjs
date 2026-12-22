// 2026-12-22: 대학어디가 특수값(9999·99999·9999.x)은 1P·4P·전문가용 화면에서 숫자로 보이지 않는다(신경주대 11개 모집단위)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyAdigaFill, parseAdigaFill, SPECIAL_VALUE } from "../src/lib/p1-adiga-fill.ts";

const cell = (v) => ({ v, s: "x", r: null, u: null, l: null, at: null, ctx: null });
const row = (o = {}) => ({ y: 2026, pk: "1000002160", ob: null, n: "대학", d: "학과", t: "수능(일반전형)", g: "가", c: null, rg: null, idv: 1,
  rc: cell(null), cr: cell(null), ad: cell(null), rk: cell(null), c50: cell(null), c70: cell(null), alt: { s: "x", r: null, e: [] }, ...o });

test("stats fill 9999 cuts are hidden with the special reason", () => {
  const fill = parseAdigaFill(JSON.stringify({ format: "jungsi.p1-adiga-fill/v1", cells: { "2026|1|50%컷": "1" },
    stats: { "2026|1000002160|수능(일반전형)|가": [{ label: "50%컷", value: "9999", basis: "대학 환산점수" }, { label: "70%컷", value: "9999", basis: "대학 환산점수" }] } }));
  const [r] = applyAdigaFill([row()], fill);
  assert.equal(r.c50.v, null); assert.equal(r.c50.r, SPECIAL_VALUE);
  assert.equal(r.c70.v, null); assert.equal(r.c70.r, SPECIAL_VALUE);
});
test("original special values are hidden even without a fill table; normal values stay", () => {
  const [r] = applyAdigaFill([row({ cr: cell("9999"), c50: cell("99999.0"), c70: cell("812.5"), alt: { s: "x", r: null, e: [cell("9999.9"), cell("3.2")] } })], null);
  assert.equal(r.cr.v, null); assert.equal(r.cr.r, SPECIAL_VALUE); assert.equal(r.c50.v, null);
  assert.equal(r.c70.v, "812.5"); assert.deepEqual(r.alt.e.map((e) => e.v), ["3.2"]);
  const [n] = applyAdigaFill([row({ c50: cell("999"), c70: cell("1999") })], null);
  assert.equal(n.c50.v, "999"); assert.equal(n.c70.v, "1999");
});
test("1P table shows a dash for hidden special cells", () => {
  const s = readFileSync(new URL("../src/app/admissions/results/snapshot-table.tsx", import.meta.url), "utf8");
  assert.match(s, /r\.c50\.r === SPECIAL_VALUE \? "—"/);
  assert.match(s, /r\.c70\.r === SPECIAL_VALUE \? "—"/);
  assert.match(s, /r\.cr\.r === SPECIAL_VALUE \? "—"/);
});
