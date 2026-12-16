import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 회신28 후속: 상지대 한의예 A형 강원인재 7222는 비교축 보류로 R04 사유가 생기지 않아 수학 선택과목 안내만 한 줄
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const c = src("../src/lib/csat-conditions.ts");
const parts = src("../src/app/admissions/possibilities/parts.tsx");

test("7222 한 행만, 지원 조건 미충족이면 안내 없음", () => {
  assert.match(c, /const MATH_NOTE_IDS = new Set\(\["2027:1000007222"\]\)/);
  assert.match(c, /v\.label === "지원 조건 미충족"\) return v/);
});

test("확률과 통계·비어 있음 문구, 미적분·기하는 안내 없음", () => {
  assert.match(c, /math === "확률과통계" \? "이 전형은 미적분 또는 기하를 요구합니다" : math === "" \? "수학 선택과목 확인 필요" : null/);
  assert.match(c, /replace\(\/\\s\+\/g, ""\)/);
});

test("보류 문구 아래 한 줄로 표시", () => {
  assert.match(parts, /\{noJudgment\?\.note && <p className="key">\{noJudgment\.note\}<\/p>\}/);
});
