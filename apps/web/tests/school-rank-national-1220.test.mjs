import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("school_rank.scope national(238행)이면 위치 분모를 전국 전체 응시자로 적고, 없으면 지금 문구", () => {
  const terms = read("src/lib/terms.ts");
  assert.match(terms, /national: "전국 전체 응시자 중"/);
  assert.match(terms, /NATIONAL_RANK_NOTE = "이 대학 점수를 계산할 수 없는 응시자는 뒤로 셈"/);
  const parts = read("src/app/admissions/possibilities/parts.tsx");
  assert.match(parts, /rkNational = judged\?\.school_rank\?\.scope === "national"/);
  assert.match(parts, /rkNational \? <>\{GROUP\.national\}/);
  assert.match(parts, /: <>\{GROUP\.schoolShort\} · 같은 점수 포함<\/>/);
  // 연도별 근거 각주: national 이면 같은 기준 문구, 아니면 '비교 집단이 달라' 유지
  assert.match(parts, /schoolNational && schoolMine/);
  assert.match(parts, /두 위치 모두 그해 전국 전체 응시자 기준입니다/);
  assert.match(parts, /두 위치는 비교 집단이 달라 차이는 대략적인 값입니다/);
  assert.match(parts, /schoolNational=\{rkNational\}/);
  // 유불리 문구는 그대로
  assert.match(parts, /이 대학의 유불리 비교 집단에서/);
});

test("개인용 한 값 판정(personalCsatRank)도 scope 를 넘긴다", () => {
  const p = read("src/lib/personal-csat-point.ts");
  assert.match(p, /value\?\.scope === "national" \? \{ scope: "national" as const \} : \{\}/);
  assert.match(read("src/lib/dto.ts"), /scope\?: "national" \}/);
});
