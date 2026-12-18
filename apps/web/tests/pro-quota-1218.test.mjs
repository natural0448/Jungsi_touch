import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-18 하태성 님 지적: 전문가용 펼침·인쇄·4페이지 카드에 개인용과 같은 2027 모집 인원(1페이지 저장본)이 없어 '미공개'로 떴다
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("펼침·인쇄 자료(loadPrintExtras)도 개인용 loadExtras 와 같이 q27·quotaNote 를 붙인다", () => {
  const s = read("../src/app/admissions/possibilities/print-extras.ts");
  assert.match(s, /quotaViews\(\[o\.offering_id\]\)/);
  assert.match(s, /q27: flag\?\.count \?\? null, quotaNote/);
  // 전문가용 펼침은 이 함수를 쓴다
  assert.match(read("../src/app/pro/p4-actions.ts"), /loadPrintExtras\(source\(\)/);
});

test("전문가용 4페이지 추천·와일드카드에 모집 인원 문구(고르기·빼기는 바꾸지 않음)", () => {
  const s = read("../src/app/pro/students/[studentId]/favorable/page.tsx");
  assert.match(s, /campusQuotaNotes\(campus\)/);
  assert.equal((s.match(/<CampusRecommendationPanel notes=\{notes\}/g) || []).length, 2);
  assert.match(s, /<FinalWildcardDeck notes=\{notes\}/);
  const q = read("../src/lib/personal-quota.server.ts");
  assert.match(q, /export async function campusQuotaNotes/);
});
