// 2026-12-22 4P 상세 검색: 칩은 골라 두고 [검색] 한 번에 조회(주소 쿼리 region·group·st·fav 그대로)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("칩은 링크가 아니라 버튼, 값은 검색 폼 숨은 칸", () => {
  const p = read("src/app/admissions/possibilities/pending-filters.tsx");
  assert.match(p, /"use client"/);
  assert.doesNotMatch(p, /<Link|href=/);
  assert.match(p, /<input type="hidden" form=\{form\} name=\{r\.k\}/);
  assert.match(p, /<input type="hidden" form=\{form\} name="fav" value="1"/);
  assert.match(p, /선택 <b className="num">\{count\}<\/b>개 · 검색을 눌러 적용/);
  assert.match(p, /선택 초기화/);
  const c = read("src/app/admissions/possibilities/catalog-browse.tsx");
  assert.match(c, /<Form id="p4-search"/);
  assert.match(c, /form="p4-search"/);
  assert.doesNotMatch(c, /<input type="hidden" name="st"/);
});
