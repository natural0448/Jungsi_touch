import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("중원대 가산 3행: 같은 집단 447,282명 비교 문구, 거꾸로 낸 총점 위치는 숨김(dep_r212)", () => {
  const terms = src("lib/terms.ts");
  for (const id of ["2027:1000005876", "2027:1000007744", "2027:1000009914"]) assert.ok(terms.includes(`"${id}"`), id);
  assert.match(terms, /SAME_GROUP_GAIN_NOTE = "국·수·탐2 합과 이 대학 점수를 모두 계산할 수 있는 응시자 447,282명 안에서 비교"/);
  const parts = src("app/admissions/possibilities/parts.tsx");
  assert.match(parts, /compare && sameGroup \? \(/);
  assert.match(parts, /\{SAME_GROUP_GAIN_NOTE\}하면/);
});

test("와일드카드: 불리 학과 제외 문구·0장 안내(dep_r213)", () => {
  const w = src("app/admissions/favorable/final-wildcards.tsx");
  assert.match(w, /적정·소신·상향이면서 이 대학 환산이 불리하지 않은 학과\./);
  assert.match(w, /이 대학 방식이 불리한 학과는 넣지 않습니다\./);
  assert.ok(!w.includes("유불리가 확인된 학과. "));
  assert.match(src("app/guide/wildcard-promo.tsx"), /이 대학 환산이 불리하지 않은 학과만 고릅니다/);
});
