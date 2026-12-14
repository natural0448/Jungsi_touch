import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
test("관동대 2026 공식 입결(담당자 11-30): 일반·지역인재 값과 원문 쪽, 지역의사 6행은 신규 전형", () => {
  const s = src("lib/cku-official-history.ts");
  assert.match(s, /"1000002495": \{ score: "1,003\.56", page: 36/);
  assert.match(s, /"1000008211": \{ score: "998\.00", page: 38/);
  for (const pk of ["1000010193", "1000010194", "1000010195", "1000010196", "1000010197", "1000010198"]) assert.ok(s.includes(`"${pk}"`));
  assert.match(s, /신규 전형 · 같은 전형의 과거 입시결과 없음/);
  const p = src("app/admissions/possibilities/parts.tsx");
  assert.match(p, /ckuOfficialHistory\(o\.offering_id\)/);
  assert.match(p, /2026학년도 최종등록자 대학 수능 환산 70%컷/);
});
