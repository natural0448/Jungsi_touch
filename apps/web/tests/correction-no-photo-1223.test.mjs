// 2026-12-23 하태성 님 결정: 성적 정정 요청에 성적표 사진을 받지 않는다(관리자 승인·단계당 1회는 그대로)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../src/app/reports/me/${p}`, import.meta.url), "utf8");

test("정정 요청 양식에 파일 칸이 없고 고칠 점수만 필수", () => {
  const s = read("correction-form.tsx");
  assert.doesNotMatch(s, /type="file"|photo/);
  assert.match(s, /name="request_text" required/);
  assert.match(s, /정정은 이 시험 단계에서 한 번뿐입니다/);
});
test("서버는 사진 없이 요청을 넣고 요청 가능 여부는 다시 확인한다", () => {
  const s = read("correction-actions.ts");
  assert.doesNotMatch(s, /photo|storage/);
  assert.match(s, /canRequestCorrection\(st, latest\.row, releaseOn\)/);
  assert.match(s, /request_text: text/);
});
test("회원 안내에 사진을 요구하는 문구가 없다", () => {
  assert.doesNotMatch(read("correction.tsx") + read("rights.tsx"), /성적표 사진/);
});
