import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-18 하태성 님 결정: 담당자 명부(서비스 제외·자동 추천 제외·비교 제한)를 전문가용 ②·③·④·인쇄에도 개인용과 똑같이
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("③ 검색: 서비스 제외·비교 제한이 전문가용에도 걸린다(!pro 조건 없음)", () => {
  const s = read("../src/app/admissions/possibilities/catalog-browse.tsx");
  assert.doesNotMatch(s, /!pro && res\.items\?\.some\(o => outside/);
  assert.doesNotMatch(s, /if \(!pro\) shown =/);
  assert.doesNotMatch(s, /!pro && band && band\.score_scope/);
  assert.doesNotMatch(s, /policy=\{pro \|\|/);
});

test("② 추천: 전문가용도 personalCampus(자동 추천 제외·최종 미모집·모집 인원 문구)", () => {
  const s = read("../src/app/pro/students/[studentId]/favorable/page.tsx");
  assert.match(s, /await personalFinalCampus501\(report, agreed\)/);
});

test("④ 리포트·인쇄: 서비스 제외 빼기 + 비교 제한(restrict)", () => {
  const v = read("../src/app/pro/students/[studentId]/student-view.tsx");
  assert.match(v, /pickedIds\(shown\.published_result\.shortlist\)\.filter\(\(id\) => !outside\(id\)\)/);
  assert.match(v, /limits=\{limitsOf\(pickedList\)\}\n\s+restrict/);
  const p = read("../src/app/pro/students/[studentId]/print/print-sheet.tsx");
  assert.equal((p.match(/limits=\{state\.csat\?\.limits \?\? \{\}\} restrict/g) || []).length, 2);
  assert.match(p, /!skip\.has\(id\) && !outside\(id\)/);
  assert.match(read("../src/app/pro/students/[studentId]/print/print-extras-action.ts"), /limits: limitsOf\(want\)/);
  const c = read("../src/app/reports/me/csat-picked.tsx");
  assert.match(c, /const scope=restrict && isCsatFinalOverall\(a\)/);
  assert.match(c, /policy=\{restrict && isCsatFinalOverall\(a\)/);
  // 2026-12-18 서버 dep_pro_r139 final_display_edge: 보수 추정 한 값 표시도 전문가용에 같게
  assert.equal((c.match(/restrict && isCsatFinalOverall\(a\) \? finalDisplayPoint\(raw\)/g) || []).length, 2);
  assert.doesNotMatch(c, /single && isCsatFinalOverall\(a\) \? finalDisplayPoint/);
});

test("펼침·담기·즐겨찾기: 서비스 제외 명부", () => {
  assert.match(read("../src/app/pro/p4-actions.ts"), /if \(outside\(offeringId\)\) return \{ ok: false, code: "invalid_request" \}/);
  assert.match(read("../src/app/pro/actions.ts"), /if \(outside\(offeringId\)\) return \{ error: "서비스 대상에서 제외된 모집단위입니다\." \}/);
  assert.match(read("../src/lib/pro-favorites.ts"), /if \(on && outside\(o\.offering_id\)\) return "failed"/);
  assert.doesNotMatch(read("../src/lib/personal-access.ts"), /Personal scope only/);
});
