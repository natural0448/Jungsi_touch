import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 하태성 님 지적: '건국대학교 서울 서울' — 캠퍼스에 지역 이름이 들어 있으면 지역 태그를 숨김
const { regionBesideCampus } = await import("../src/lib/teaching-region.ts");

test("같거나 포함이면 숨김, 다르면 표시", () => {
  assert.equal(regionBesideCampus("서울", "서울"), null);
  assert.equal(regionBesideCampus("대구", "대구"), null);
  assert.equal(regionBesideCampus("서울캠퍼스", "서울"), null);
  assert.equal(regionBesideCampus("GLOCAL", "충북"), "충북");
  assert.equal(regionBesideCampus("WISE", "경북"), "경북");
  assert.equal(regionBesideCampus(null, "서울"), "서울");
  assert.equal(regionBesideCampus("서울", null), null);
});

test("4페이지 머리줄·전문가 상담 표에 씀", () => {
  const c = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");
  assert.match(c, /<span className="meta">\{regionBesideCampus\(g\.rows\[0\]\.campus, regionOf\(g\)\) \?\? ""\}<\/span>/);
  const v = readFileSync(new URL("../src/app/pro/counsel-view.tsx", import.meta.url), "utf8");
  assert.match(v, /regionBesideCampus\(o\.campus, shownRegion\(o\)\)/);
});
