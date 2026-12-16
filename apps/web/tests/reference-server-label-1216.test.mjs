import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 eq12(dep_r135·dep_pro_r106): 신설 모집단위·지역인재 비교점은 서버 label 그대로(입결만 바꿈)
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("서버 label 을 쓰는 note 두 가지와 '입결' 바꿈", () => {
  const s = src("../src/lib/reference-display.ts");
  assert.match(s, /NEW_UNIT_NOTE = "new_unit_same_campus_department"/);
  assert.match(s, /REGIONAL_TALENT_NOTE = "regional_talent_same_university"/);
  assert.match(s, /if \(p\.note && SERVER_LABEL_NOTES\.has\(p\.note\) && p\.label\) return serverLabelText\(p\.label\);/);
  assert.match(s, /label\.replace\(\/입결\/g, "입시결과"\)/);
  const note = s.slice(s.indexOf("export function referenceNewUnitNote"), s.indexOf("/** 근거 줄 머리"));
  assert.match(note, /이 학과의 지난 실적이 아니며/);
  assert.doesNotMatch(note, /입결|누백|참고/);
});

test("개인·전문가 화면 모두 신설 설명·근거 머리를 쓴다", () => {
  const p = src("../src/app/admissions/possibilities/parts.tsx");
  assert.match(p, /refPoint\.note === NEW_UNIT_NOTE \? referenceNewUnitNote\(refPoint\.source_year\)/);
  assert.match(p, /\{referenceSourceHead\(refPoint\)\}: \{refPoint\.source_year\}학년도 공개/);
  const c = src("../src/lib/pro-counsel.ts");
  assert.match(c, /if \(rp\.note === NEW_UNIT_NOTE\) chance\.push\(referenceNewUnitNote\(rp\.source_year\)\);/);
  assert.match(c, /`\$\{referenceSourceHead\(rp\)\}: /);
});
