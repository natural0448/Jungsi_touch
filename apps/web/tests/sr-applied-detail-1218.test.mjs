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
