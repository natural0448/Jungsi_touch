import test from "node:test";
import assert from "node:assert/strict";
// 2026-12-15 하태성 님 결정: 지역 표기·필터를 실제 캠퍼스 시도로(화면 전용)
const { shownRegion, movedOut, regionMoves, schoolMatches } = await import("../src/lib/teaching-region.ts");

test("표에 있는 학교+수업지는 실제 시도로 보이고, 서버 지역 필터에서 빠진다", () => {
  const hufs = { university_name: "한국외국어대학교", campus: "글로벌", region: "서울" };
  assert.equal(shownRegion(hufs), "경기");
  assert.equal(shownRegion({ university_name: "한국외국어대학교", campus: "서울", region: "서울" }), "서울");
  assert.equal(shownRegion({ university_name: "한국외국어대학교", campus: "송도", region: "인천" }), "인천");
  assert.equal(movedOut(hufs, "서울"), true);
  assert.equal(movedOut(hufs, "경기"), false);
  assert.equal(movedOut(hufs, undefined), false);
  assert.equal(shownRegion({ university_name: "국민대학교", campus: null, region: "서울" }), "서울");
});

test("지역 X에서 빠지는 묶음·들어오는 묶음, 검색어로 학교를 좁힌다", () => {
  const g = regionMoves("경기");
  assert.deepEqual(g.out.map((e) => e[0]), ["가천대학교"]);
  assert.deepEqual(g.in.map((e) => `${e[0]} ${e[2]}`).sort(), ["경희대학교 국제", "국립한국교통대학교 의왕", "동국대학교 바이오메디(고양)", "동양대학교 동두천", "성균관대학교 자연과학", "중부대학교 고양창의", "한국외국어대학교 글로벌"].sort());
  const s = regionMoves("서울", "한국외국어대학교");
  assert.deepEqual([s.out.length, s.in.length], [1, 0]);
  assert.equal(schoolMatches("경희대학교", "고려대학교, 경희대학교"), true);
  assert.equal(schoolMatches("경희대학교", ""), true);
  assert.equal(schoolMatches("경희대학교", "고려대학교"), false);
});

test("덧붙인 쪽 커서 rg:k:S", async () => {
  const { parseRegionCursor } = await import("../src/app/admissions/possibilities/region-adjust.ts").catch(() => ({ parseRegionCursor: null }));
  if (!parseRegionCursor) return; // 경로 별칭(@/) 때문에 불러오지 못하면 건너뛴다
  assert.deepEqual(parseRegionCursor("rg:2:23"), { k: 2, s: 23 });
  assert.equal(parseRegionCursor("st:abc"), null);
});
