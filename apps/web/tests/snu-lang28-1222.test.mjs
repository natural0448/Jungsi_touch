// 2026-12-22 서울대 인문 28행: 제2외국어/한문 미입력 '조건'은 반영 과목 불일치 대신 응시 필요 안내
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/lib/csat-conditions.ts", import.meta.url), "utf8");
test("28행 condition → 제2외국어/한문 응시 필요(반영 과목 불일치보다 먼저)", () => {
  const ids = src.match(/const SNU_LANG_28 = new Set\(\[([\d,]+)\]/)[1].split(",");
  assert.equal(ids.length, 28);
  assert.ok(ids.includes("750") && ids.includes("10609"));
  assert.match(src, /label: "제2외국어\/한문 응시 필요", cls: "inel", desc: "성적 입력에서 제2외국어\/한문을 넣으면 수능 반영분으로 판정\."/);
  assert.ok(src.indexOf("if (SNU_LANG_28.has(offeringId)) return SNU_LANG_REQUIRED;") < src.indexOf('return MISMATCH("이 모집단위는 2027 반영 과목'));
});
