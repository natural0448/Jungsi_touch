import test from "node:test";
import assert from "node:assert/strict";

// 3·4페이지 연도별 근거의 대체 발표값(2026-12-15 하태성 님 결정). 실제 TypeScript 모듈을 그대로 실행한다.
const { yearStats, dropAltDuplicates, ALT_NO_POSITION, altForLine } = await import("../src/lib/p1-published-stats.ts");

const none = { v: null, s: "unpublished", r: null, u: null, l: null };
const cell = (l, v, b = "대학 환산점수", co = "최종등록자") => ({ v, s: "pending_metadata", r: null, u: null, l, b, co, p: null });
const row = (c50, c70, e) => ({ c50: c50 ?? none, c70: c70 ?? none, alt: { s: "", r: null, om: 0, e } });

test("컷 있는 해는 1페이지 ①② 그대로, 대체 값 표시 없음", () => {
  const s = yearStats(row(cell("50%컷", "5"), cell("70%컷", "4"), [cell("평균", "4.5")]));
  assert.deepEqual(s.map((x) => `${x.label} ${x.value}`), ["50%컷 5", "70%컷 4"]);
  assert.ok(s.every((x) => x.kind === undefined));
});

test("①② 가 빈 해만 대체 값(최대 2개, kind alt, 짧은 기준)", () => {
  const g = (l, v) => cell(l, v, "발표 수능 평균등급");
  const s = yearStats(row(null, null, [g("mean", "3.20"), g("85% 컷", "3.5"), g("최저", "4.1"), g("best", "1.2")]));
  assert.deepEqual(s.map((x) => `${x.label} ${x.value} ${x.basis} ${x.kind}`), ["평균 3.20 등급 alt", "85%컷 3.5 등급 alt"]);
  assert.deepEqual(yearStats(row(null, null, [])), []);
});

test("mask 칸이 있는 해는 대체하지 않는다", () => {
  const s = yearStats(row({ ...cell("50%컷", "1"), h: "mask" }, null, [cell("mean", "5")]));
  assert.ok(s.every((x) => x.kind === undefined));
});

test("같은 해 지난 합격선 줄에 같은 이름이 있으면 대체 줄을 뺀다(1페이지 ①② 줄은 그대로)", () => {
  const pubs = [{ label: "평균", kind: "alt" }, { label: "85%컷", kind: "alt" }, { label: "평균" }];
  assert.deepEqual(dropAltDuplicates(pubs, ["평균"]).map((x) => `${x.label}${x.kind ?? ""}`), ["85%컷alt", "평균"]);
  assert.equal(ALT_NO_POSITION, "위치 환산 없음");
});

test("지난 합격선 줄에 값이 없으면 같은 이름의 대체 값을 붙인다(우송대 간호 2026)", () => {
  const pubs = [{ label: "평균", value: "191.4", kind: "alt", basis: "백분위" }, { label: "100%컷", value: "188.8", kind: "alt" }, { label: "85%컷", value: "1", kind: "alt", h: "mask" }, { label: "평균", value: "5" }];
  assert.equal(altForLine(pubs, "평균")?.value, "191.4");
  assert.equal(altForLine(pubs, "85%컷"), undefined);
  assert.equal(altForLine(pubs, "최고"), undefined);
});

// 2026-12-26 학년도마다 컷 기준이 다른 학과(서울과기대 건축학부 70%컷 881.79 · 911.16 환산점수, 85.17 백분위 평균)
const { basisMixed } = await import("../src/lib/p1-published-stats.ts");
test("기준이 다른 학과만 컷에 기준 이름을 붙인다", () => {
  const rows = [row(null, cell("70%컷", "881.79"), []), row(null, cell("70%컷", "911.16"), []), row(null, cell("70%컷", "85.17", "발표 영역 백분위 평균"), [])];
  assert.equal(basisMixed(rows), true);
  assert.deepEqual(rows.map((r) => yearStats(r, true)[0].basis), ["환산점수", "환산점수", "백분위 평균"]);
  assert.equal(basisMixed(rows.slice(0, 2)), false);
  assert.ok(!("basis" in yearStats(rows[0])[0]));
});
test("보류 칸과 기준 확인 중은 기준이 다르다고 보지 않고, 이름이 다른 통계끼리도 견주지 않는다", () => {
  const a = row(null, cell("70%컷", "900"), []);
  assert.equal(basisMixed([a, row(null, { ...cell("70%컷", "85", "발표 영역 백분위 평균"), h: "mask" }, [])]), false);
  assert.equal(basisMixed([a, row(null, cell("70%컷", "85", "대학 발표 성적 · 기준 확인 중"), [])]), false);
  assert.equal(basisMixed([a, row(cell("50%컷", "85", "발표 영역 백분위 평균"), null, [])]), false);
});
test("대체 값도 같은 이름이면 견주고, 환산점수 대체 값에 이름을 붙인다", () => {
  const a = row(null, null, [cell("평균", "700")]), b = row(null, null, [cell("평균", "3.2", "발표 수능 평균등급")]);
  assert.equal(basisMixed([a, b]), true);
  assert.deepEqual([a, b].map((r) => yearStats(r, true)[0].basis), ["환산점수", "등급"]);
});
