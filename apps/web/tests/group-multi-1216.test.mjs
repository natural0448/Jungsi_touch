import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// 2026-12-16 하태성 님 요청: 4페이지 모집군 칩도 여러 개(group=가,나, 서버 dep_r142·dep_pro_r112)
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith(".") && !/\.[a-z]+$/.test(spec) && ctx.parentURL?.endsWith(".ts")) return { url: new URL(spec + ".ts", ctx.parentURL).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const { groupList, groupValue } = await import("../src/lib/group-list.ts");
const q = readFileSync(new URL("../src/app/admissions/possibilities/query.ts", import.meta.url), "utf8");
const parse = (v) => groupValue(groupList(v));

test("쉼표 목록 파싱·순서 고정·이상한 값 버림", () => {
  assert.equal(parse("나,가"), "가,나");
  assert.equal(parse("가"), "가");
  assert.equal(parse("라,나"), "나");
  assert.equal(parse("가,나,다"), undefined);
  assert.equal(parse(undefined), undefined);
  assert.deepEqual(groupList("다, 가"), ["가", "다"]);
  assert.equal(groupValue([]), undefined);
  assert.match(q, /group: groupValue\(groupList\(one\(sp\.group\)\)\),/);
});

test("칩 여러 개·안내 문구·담은 목록 필터", () => {
  const c = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");
  assert.match(c, /k="group" multi items=/);
  assert.match(c, /k === "group" \? \[groupList, groupValue\] : \[regionList, regionValue\]/);
  assert.match(c, /여러 \{label\} 함께 선택 가능/);
  assert.match(c, /groupList\(cur\.group\)\.some\(\(g\) => o\.group\.startsWith\(g\)\)/);
});
