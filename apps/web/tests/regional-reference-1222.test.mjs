// 2026-12-21 서버 dep_r218: 지역22 4페이지 권역 확인 칸
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { regionalView, regionalAnswers, REGIONAL_CAPTION, REGIONAL_NOTICE } from "../src/lib/regional-reference.ts";

const id = "2027:1000002844";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("칸 없음: no_open_quota·unavailable·모양 틀림", () => {
  assert.equal(regionalView({ state: "no_open_quota" }, id), null);
  assert.equal(regionalView({ state: "unavailable" }, id), null);
  assert.equal(regionalView(null, id), null);
  assert.equal(regionalView({ state: "choose", options: [] }, id), null);
  assert.equal(regionalView({ state: "confirm", key: "z1", zone: "대구·경북", extra: null, questions: [] }, id), null);
});

test("권역 고르기·확인 문항", () => {
  assert.deepEqual(regionalView({ state: "choose", options: [{ key: "dg", label: "대구" }] }, id), { state: "choose", options: [{ key: "dg", label: "대구" }] });
  const c = regionalView({ state: "confirm", key: "dg", zone: "대구", extra: null, questions: [{ code: "q1", text: "가" }, { code: "q2", text: "나" }] }, id);
  assert.equal(c.state, "confirm");
  assert.equal(regionalAnswers(c.questions, new Set(["q1"])), null);
  assert.deepEqual(regionalAnswers(c.questions, new Set(["q1", "q2"])), { q1: true, q2: true });
});

test("결과: 다른 모집단위면 버림, 금지어 문구는 화면 문구로, 단계는 화면 이름", () => {
  const base = { state: "reference_only", offering_id: id, key: "dg", zone: "대구", code: "target", label: "x", caption: "2026학년도 일반전형 입결을 참고한 수능 기준입니다", notice: "참고만 하세요" };
  assert.equal(regionalView({ ...base, offering_id: "2027:1000000001" }, id), null);
  assert.equal(regionalView({ ...base, code: "nope" }, id), null);
  const v = regionalView(base, id);
  assert.deepEqual(v, { state: "result", zone: "대구", caption: REGIONAL_CAPTION, label: "적정", notice: REGIONAL_NOTICE });
  assert.equal(regionalView({ ...base, caption: "같은 대학 일반전형 기준", notice: "다를 수 있습니다." }, id).caption, "같은 대학 일반전형 기준");
});

test("연결: 개인용 실채점 보류 상세만, 전문가 제외, 본문 모양", () => {
  assert.match(read("src/app/admissions/possibilities/parts.tsx"), /regional && final && noJudgment\?\.label === "비교 기준 확인 필요" && <RegionalReference offeringId=\{o\.offering_id\} \/>/);
  assert.match(read("src/app/admissions/possibilities/catalog-browse.tsx"), /regional=\{!pro\}/);
  assert.match(read("src/lib/api/live.ts"), /offering_ids: \[id\], \.\.\.\(regional \? \{ regional_reference: regional \} : \{\}\)/);
  assert.match(read("src/lib/report-ops.ts"), /`rgn-\$\{crypto\.randomUUID\(\)\}`/);
});
