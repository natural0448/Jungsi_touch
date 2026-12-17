import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-18: 명부 학교 이름의 캠퍼스 표기 때문에 1페이지 2027 줄을 못 찾던 389개 학과
const src = readFileSync(new URL("../src/lib/p1-snapshot.ts", import.meta.url), "utf8");
const m = /export const campusBaseName = (\(s: string\) => .*?);\n/.exec(src.replace(/\r\n/g, "\n"));
const campusBaseName = eval(m[1].replace("(s: string)", "(s)"));

test("캠퍼스 표기 빼기", () => {
  assert.equal(campusBaseName("중앙대학교(서울)"), "중앙대학교");
  assert.equal(campusBaseName("중앙대학교(다빈치)"), "중앙대학교");
  assert.equal(campusBaseName("경희대학교 서울캠퍼스"), "경희대학교");
  assert.equal(campusBaseName("경희대학교 국제캠퍼스"), "경희대학교");
  assert.equal(campusBaseName("강원대학교(춘천)"), "강원대학교");
  assert.equal(campusBaseName("가천대학교"), "가천대학교");
});

test("row2027For: 원래 이름 먼저, 없으면 캠퍼스 뺀 이름 — 같은 학과 번호만", () => {
  assert.match(src, /const names = \[university, campusBaseName\(university\)\]/);
  assert.match(src, /r\.y === 2027 && r\.pk === pk27/);
});
