// 2026-12-22 서버 dep_r219·dep_pro_r165: 전국 유불리 +0.10 이상(whole-ge-positive-v1), 규칙 판 7 — 개인용·전문가용 공통
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("규칙 판 7, 공통 패널이 gain_policy 로 문구를 가른다", () => {
  assert.match(read("src/lib/p4-campus-recommendation.dto.ts"), /export const CAMPUS_RULES = 7;/);
  const p = read("src/app/admissions/favorable/campus-recommendation-panel.tsx");
  assert.match(p, /const whole = value\.gain_policy === "whole-ge-positive-v1";/);
  assert.match(p, /!whole && value\.order_basis === "least_unfavorable"/);
  assert.match(p, /환산 유불리가 \+0\.10%p 이상인 적정·소신·상향 학과가 없습니다/);
});

test("중원대 3행: 전국 기준 줄이면 같은 집단 문구를 쓰지 않는다", () => {
  assert.match(read("src/app/admissions/possibilities/parts.tsx"), /SAME_GROUP_GAIN_IDS\.has\(id\) && judged\?\.gain_policy !== "whole-ge-positive-v1"/);
});

test("캐시 이름 분리(개인 3P·4P·훑기, 전문가 4P)", () => {
  const ops = read("src/lib/report-ops.ts");
  assert.match(ops, /"p4scan-v4-whole"/);
  assert.match(ops, /"p4-v5-whole"/);
  assert.match(ops, /"final-v4-member-w1-501-r5-whole"/);
  assert.match(read("src/lib/pro-p4.ts"), /"pro-p4-v3-whole"/);
});
