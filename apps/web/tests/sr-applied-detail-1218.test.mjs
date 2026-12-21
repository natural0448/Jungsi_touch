import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-18 하태성 님 지적(서버 dep_r167): 내신 넣은 줄(school_record_applied)의 4페이지 상세가 '준비 중'으로 비던 문제
const parts = readFileSync(new URL("../src/app/admissions/possibilities/parts.tsx", import.meta.url), "utf8");

test("CsatDetail: 내신 반영 줄은 막지 않고 '내신 반영 판정'으로", () => {
  assert.match(parts, /const srIn = isSchoolRecordApplied\(band\);/);
  assert.match(parts, /const denied = !srIn && \(policy==="axis"/);
  assert.match(parts, /const component = !srIn && policy/);
  assert.match(parts, /srIn \? "내신 반영 판정" : component \? "수능 성분 비교"/);
});

// 2026-12-18 서버 r171: 내신 반영 줄 자동 추천 안내는 automatic_candidate 값대로, 전문가 4P 기억 열쇠에 학생 변경 표시
import { schoolRecordAutoNote } from "../src/lib/school-record.ts";
test("r171: 내신 반영 줄 자동 추천 안내·전문가 4P 열쇠", () => {
  assert.equal(schoolRecordAutoNote({ automatic_candidate: false }), "자동 추천·와일드카드에는 넣지 않습니다.");
  assert.equal(schoolRecordAutoNote({}), "와일드카드에는 넣지 않습니다.");
  const p4 = readFileSync(new URL("../src/lib/pro-p4.ts", import.meta.url), "utf8");
  assert.match(p4, /"pro-p4-v4-whole050",.*epoch, gen\]/);
});
