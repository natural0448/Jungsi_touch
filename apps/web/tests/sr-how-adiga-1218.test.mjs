import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-18 하태성 님 확인: '어디서 계산하나요?'는 어디가 대학성적분석 '학생부' 줄 '2027학년도 내점수' 산출점수 경로로
test("학생부 입력 펼침 문구 — 어디가 경로 4단계·예시·만점 다르면 문의", () => {
  const s = readFileSync(new URL("../src/app/reports/me/school-records.tsx", import.meta.url), "utf8");
  for (const t of ["대학 어디가(adiga.kr)에서 무료로 계산합니다.", "&lsquo;학생부입력&rsquo;", "&lsquo;성적관리 &gt; 수능/모의고사&rsquo;", "&lsquo;대학성적분석&rsquo; → &lsquo;정시&rsquo; 탭", "&lsquo;2027학년도 내점수&rsquo;의 <b>산출점수</b>", "296.624 (300)", "괄호 안 만점이 &lsquo;넣을 점수&rsquo;의 만점과 다르면 넣지 말고 문의"]) assert.ok(s.includes(t), t);
  assert.ok(!s.includes("성적 산출기&rsquo;에서 나온"));
  assert.ok(s.includes("첫 입력 1회, 정정 3회"));
  assert.ok(s.includes("{SCHOOL_RECORD_INTRO}"));
});
