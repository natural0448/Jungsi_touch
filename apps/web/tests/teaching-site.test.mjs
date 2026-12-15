import test from "node:test";
import assert from "node:assert/strict";
// 2026-12-15 회신26 D01~D03: 수업지 표시(검색 지역과 별개)
const { teachingSite, teachingSites, TEACHING_MULTI_NOTE, TEACHING_PROVISIONAL_NOTE } = await import("../src/lib/teaching-site.ts");

test("D03 복수는 'A·B' 한 번, 임시는 안내와 함께, 나머지는 서버 campus 그대로", () => {
  assert.deepEqual(teachingSite({ offering_id: "2027:1000000268", campus: "가좌" }), { label: "가좌·창원산학", note: TEACHING_MULTI_NOTE });
  assert.deepEqual(teachingSite({ offering_id: "2027:1000005428", campus: null }), { label: "서산", note: TEACHING_PROVISIONAL_NOTE });
  assert.deepEqual(teachingSite({ offering_id: "2027:1000000178", campus: "상주" }), { label: "상주", note: null });
  assert.equal(teachingSite({ offering_id: "2027:1000000001", campus: " " }), null);
  assert.deepEqual(teachingSites([{ offering_id: "a", campus: "대구" }, { offering_id: "b", campus: "상주" }, { offering_id: "c", campus: "대구" }]), ["대구", "상주"]);
});
