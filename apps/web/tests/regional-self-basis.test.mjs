import test from "node:test";
import assert from "node:assert/strict";

// 2026-12-15 판정판 eq11: 지역의사 16행은 같은 대학 지역인재 입시결과 기준(비교점 이름으로 판을 가른다)
const { generalBasis, REGIONAL_SELF_LABEL, REGIONAL_SELF_TAG } = await import("../src/lib/medical-general-basis.ts");
const { referenceLabel } = await import("../src/lib/reference-display.ts");

test("eq11 비교점이 오면 '지역인재 입시결과 기준', 아니면(eq10) 옛 꼬리표", () => {
  const ref = { label: REGIONAL_SELF_LABEL, source_year: 2025 };
  for (const id of ["2027:1000010340", "2027:1000010749", "2027:1000010867"]) {
    const g = generalBasis(id, true, ref);
    assert.equal(g.tag, REGIONAL_SELF_TAG);
    assert.ok(g.note.includes("2025학년도") && !g.note.includes("일반전형의 합격선을 기준"));
    assert.equal(generalBasis(id, undefined, ref).tag, REGIONAL_SELF_TAG);
    assert.equal(generalBasis(id, true).tag, "지역의사 수능 비교");
    assert.equal(generalBasis(id, false).tag, "일반전형 기준");
  }
  // 경상국립대 10255·다른 행은 비교점 이름과 상관없이 그대로
  assert.equal(generalBasis("2027:1000010255", true, ref).tag, "지역인재 입시결과 기준 · 수능 비교");
  assert.equal(generalBasis("2027:1000007954", true, ref).tag, "동일 모집단위 일반전형 기준");
  assert.equal(generalBasis("2027:1000000001", true, ref), null);
});

test("비교점 이름의 '입결'은 화면에 '입시결과'로", () => {
  assert.equal(referenceLabel({ label: REGIONAL_SELF_LABEL }), "같은 대학 지역인재 입시결과 기준 수능 비교");
  assert.equal(referenceLabel({ label: "공식 입결 기준 수능 비교점" }), "공식 입시결과 기준 수능 비교점");
});
