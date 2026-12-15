import test from "node:test";
import assert from "node:assert/strict";
// 2026-12-15 회신26 D01~D03: 수업지 표시(검색 지역과 별개)
const { teachingSite, teachingSites, siteName, TEACHING_MULTI_NOTE, TEACHING_PROVISIONAL_NOTE } = await import("../src/lib/teaching-site.ts");

test("D03 복수는 'A·B' 한 번, 임시는 안내와 함께, 나머지는 서버 campus 그대로", () => {
  assert.deepEqual(teachingSite({ offering_id: "2027:1000000268", campus: "가좌" }), { label: "가좌·창원산학", note: TEACHING_MULTI_NOTE });
  assert.deepEqual(teachingSite({ offering_id: "2027:1000005428", campus: null }), { label: "서산", note: TEACHING_PROVISIONAL_NOTE });
  assert.deepEqual(teachingSite({ offering_id: "2027:1000000178", campus: "상주" }), { label: "상주", note: null });
  assert.equal(teachingSite({ offering_id: "2027:1000000001", campus: " " }), null);
  assert.deepEqual(teachingSites([{ offering_id: "a", campus: "대구" }, { offering_id: "b", campus: "상주" }, { offering_id: "c", campus: "대구" }]), ["대구", "상주"]);
});

test("학교 이름 + 수업지: 이름에 이미 있으면 그대로", () => {
  assert.equal(siteName({ university_name: "경북대학교", offering_id: "x", campus: "상주" }), "경북대학교 상주");
  assert.equal(siteName({ university_name: "한양대학교(ERICA)", offering_id: "x", campus: "ERICA캠퍼스" }), "한양대학교(ERICA)");
  assert.equal(siteName({ university_name: "국민대학교", offering_id: "x", campus: null }), "국민대학교");
  assert.equal(siteName({ university_name: "경상국립대학교", offering_id: "2027:1000000268", campus: "가좌" }), "경상국립대학교 가좌·창원산학");
});
