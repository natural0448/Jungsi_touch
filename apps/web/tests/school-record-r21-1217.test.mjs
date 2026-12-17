// 2026-12-17 담당자 회신 r2.1(서버 dep_r156·dep_pro_r122): 내신 미입력 판정 복구 — 화면
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recordAssumptionOf, assumptionLine, assumptionDetail, isRecordEstimate, schoolRecordSplit } from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("정량 추정(157행)은 '추정', 정성(143행)은 '가정'", () => {
  const est = recordAssumptionOf({ record_assumption: { component: "교과·출결 순점수", cap: "50.00", assumed: "49.85", in_total: true } });
  const qual = recordAssumptionOf({ record_assumption: { component: "학생부 정성평가", cap: "100.00", assumed: "98.50", in_total: true } });
  assert.equal(isRecordEstimate(est), true);
  assert.equal(isRecordEstimate(qual), false);
  assert.equal(assumptionLine(est), "학생부 49.85/50점 추정");
  assert.equal(assumptionLine(qual), "학생부 98.5/100점 가정");
  assert.match(assumptionDetail(est), /추정\(대학 공식 기본점 기준\)/);
  const split = schoolRecordSplit({ record_assumption: { component: "정량 교과", cap: "200.00", assumed: "198.50", in_total: true }, school_score: { central: "898.50" }, school_record_points: "198.50" });
  assert.deepEqual(split, { total: "898.50", csat: "700.00", record: "198.5", assumed: true, word: "추정" });
});

test("서울대 가정값 19.93·39.85", () => {
  assert.match(assumptionDetail(recordAssumptionOf({ record_assumption: { component: "정성 교과평가", cap: "20.00", assumed: "19.93", in_total: false } })), /기본 15점 \+ 평가 4\.93점/);
  assert.match(assumptionDetail(recordAssumptionOf({ record_assumption: { component: "정성 교과평가", cap: "40.00", assumed: "39.85", in_total: false } })), /기본 30점 \+ 평가 9\.85점/);
});

test("'내신 입력 필요' 칩 걷음, 수능 성분 줄에 '내신 넣으면 반영'(입력칸 열린 줄만, 화면 뒤에 한 번)", () => {
  assert.match(read("src/app/admissions/possibilities/catalog-browse.tsx"), /k !== "record"\)\.map/);
  const b = read("src/components/csat-badge.tsx");
  assert.match(b, /band\.score_scope === "csat_component" && id && <SrInputHint id=\{id\} \/>/);
  assert.match(b, /est \? "학생부 추정" : "정성 가정"/);
  const h = read("src/components/sr-input.tsx");
  assert.match(h, /수능 성분 비교/);
  assert.match(h, /내신 넣으면 반영/);
  assert.match(h, /setTimeout\(r, 1500\)/);
  assert.match(h, /sessionStorage/);
  const a = read("src/app/sr-input-actions.ts");
  assert.match(a, /if \(g\.input_open\)/);
  assert.match(read("src/app/reports/me/school-records.tsx"), /내신을 넣기 전에는 수능 성분만 비교합니다\. 넣으면 그 점수로 다시 판정합니다\./);
  assert.doesNotMatch(read("src/app/reports/me/school-record-notice.tsx"), /내신 입력 필요/);
  const g = read("src/app/guide/page.tsx");
  assert.doesNotMatch(g, /학생부 성적을 받지 않습니다/);
  assert.match(g, /label: "학생부 추정"/);
});

test("배지 '수능 성분 비교'가 붙으면 줄 아래 '· 수능 성분만 비교'는 숨김", () => {
  assert.match(read("src/app/reports/me/csat-picked.tsx"), /<small className="cmp-note"> · 수능 성분만 비교<\/small>/);
  assert.match(read("src/app/admissions/possibilities/possibilities.css"), /\.sr-tag\.cmp ~ \.cmp-note\{display:none\}/);
});
