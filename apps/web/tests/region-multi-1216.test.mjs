import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith(".") && !/\.[a-z]+$/.test(spec) && ctx.parentURL?.endsWith(".ts")) return { url: new URL(spec + ".ts", ctx.parentURL).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
// 2026-12-16 하태성 님 요청(서버 dep_r138·dep_pro_r108): 지역 여러 개(region=서울,경기)
const { regionList, regionValue, movedOut, regionMoves } = await import("../src/lib/teaching-region.ts");

test("칩 순서로 고정, 모르는 이름은 버림", () => {
  const order = readFileSync(new URL("../src/lib/regions.ts", import.meta.url), "utf8").match(/REGIONS = (\[[^\]]+\])/)[1];
  assert.match(readFileSync(new URL("../src/lib/teaching-region.ts", import.meta.url), "utf8"), new RegExp(`const REGIONS = ${order.replace(/[[\]]/g, "\\$&")};`));
  assert.deepEqual(regionList("경기, 서울,없는곳"), ["서울", "경기"]);
  assert.equal(regionValue(["경기", "서울"]), "서울,경기");
  assert.equal(regionValue([]), undefined);
});

test("수업지 보정은 목록 포함으로", () => {
  const khu = { university_name: "경희대학교", campus: "국제", region: "서울" };
  assert.equal(movedOut(khu, "서울"), true);
  assert.equal(movedOut(khu, "서울,경기"), false);
  const m = regionMoves("서울,경기");
  assert.ok(!m.out.some((e) => e[0] === "경희대학교"));
  assert.ok(!m.in.some((e) => e[0] === "경희대학교"));
  assert.ok(m.in.some((e) => e[0] === "국립한교통대학교" || e[0] === "국립한국교통대학교"));
});

test("칩은 켜고 끄기, 안내 한 줄", () => {
  const s = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");
  // 2026-12-22: 칩은 상세 검색(pending-filters.tsx)에서 켜고 끄고, 검색을 눌러야 조회
  const p = readFileSync(new URL("../src/app/admissions/possibilities/pending-filters.tsx", import.meta.url), "utf8");
  assert.match(p, /s\[k\]\.includes\(v\) \? s\[k\]\.filter\(\(x\) => x !== v\) : \[\.\.\.s\[k\], v\]/);
  assert.match(s, /\{ k: "region", label: "지역", items: REGIONS\.map/);
  assert.match(s, /여러 지역 함께 선택 가능/);
  assert.match(readFileSync(new URL("../src/app/admissions/possibilities/query.ts", import.meta.url), "utf8"), /region: regionValue\(regionList\(one\(sp\.region, 100\)\)\)/);
});
