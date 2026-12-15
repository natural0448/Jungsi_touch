// 2026-12-02 대표 결정: 캠퍼스 추천 칸이 오면 형식이 어긋나도 기존 목록으로 돌아가지 않고 '불러오지 못함'이 된다
import { test } from "node:test";
import assert from "node:assert/strict";
import { currentCampusRecommendation, campusRangeText, CAMPUS_RULES } from "../src/lib/p4-campus-recommendation.dto.ts";

const ready = {
  state: "ready", reason: null, lower_percent: "5.0000", upper_percent: "20.0000", eligible_campuses: 2,
  items: [{ campus_key: "1|", campus_name: "A", mean_top_percent: "6.0000", offering_id: "2027:1", department_name: "근거", advantage_delta_pp: "3.0000",
    target_offerings: [{ offering_id: "2027:2", department_name: "지원", judgment: "aspirational" }] }],
};

test("칸이 없으면(스위치 꺼짐) null — 기존 화면 그대로", () => {
  assert.equal(currentCampusRecommendation(undefined), null);
  assert.equal(currentCampusRecommendation(null), null);
});
test("정상 ready·no_match·unavailable 은 그대로", () => {
  assert.equal(currentCampusRecommendation(ready), ready);
  const nm = { ...ready, state: "no_match", items: [] };
  assert.equal(currentCampusRecommendation(nm), nm);
  const un = { ...ready, state: "unavailable", reason: "basis_unavailable", items: [] };
  assert.equal(currentCampusRecommendation(un), un);
});
test("일부만 왔거나 형식이 틀리면 unavailable(기존 도전·핵심·여유로 대신하지 않음)", () => {
  for (const bad of [
    { ...ready, items: [] },
    { ...ready, items: [{ ...ready.items[0], target_offerings: [] }] },
    { ...ready, items: [{ ...ready.items[0], target_offerings: [{ offering_id: "2027:3", department_name: "x", judgment: "stable" }] }] },
    { ...ready, state: "no_match" },
    { state: "ready" },
  ]) {
    const r = currentCampusRecommendation(bad);
    assert.equal(r.state, "unavailable");
    assert.equal(r.items.length, 0);
  }
});

test("추천 범위 문구: 아래쪽이 0이면 '상위 x% 이내', 아니면 a%~b% (2026-12-15 서버 dep_r128 G04, 규칙 판 5)", () => {
  assert.equal(campusRangeText("0.0000", "4.2093"), "상위 4.2093% 이내");
  assert.equal(campusRangeText("5.0000", "20.0000"), "상위 5%~20%");
  assert.equal(campusRangeText("0.1050", "0.4200"), "상위 0.105%~0.42%");
  assert.equal(CAMPUS_RULES, 5);
});
