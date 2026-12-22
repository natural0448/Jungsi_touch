// 2026-12-22 하태성 님 결정: 4P 지원가능성 결과 머리말 맨 앞 숫자는 실제 결과 수, 지역 모수는 뒤에 'OO N개 중'
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");
test("지원가능성 결과는 scanned 가 맨 앞 숫자", () => {
  assert.match(src, /const stTotal = Boolean\(cur\.st && scanDone && scanned !== null/);
  assert.match(src, /\{stTotal \? \([\s\S]{0,80}<b className="num">\{scanned\}<\/b>개 모집단위/);
  assert.match(src, /개 중<\/small>/);
});
test("'모두 N개' 꼬리는 없앴다", () => {
  assert.doesNotMatch(src, /\(모두 <b className="num">\{scanned\}<\/b>개\)/);
});
