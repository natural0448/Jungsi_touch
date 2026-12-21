import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stageGuide, STAGE_GUIDE_COUNT } from "../src/lib/stage-guide.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("단계 근거 안내 27행 — 화면 금지어 없음", () => {
  assert.equal(STAGE_GUIDE_COUNT, 27);
  const body = src("lib/stage-guide.ts").split("const SAME_FORMULA")[1];
  assert.doesNotMatch(body, /참고|입결|누백/);
  assert.equal(stageGuide("2027:1000004215"), "수능 95% 반영분만 비교 · 면접 5% 제외");
  assert.match(stageGuide("2027:1000009760"), /^일반전형1 입시결과 기준 · 수능 95%/);
  assert.equal(stageGuide("2027:1000004647"), "수능 90% 반영분만 비교 · 학생부 10% 제외");
  assert.equal(stageGuide("2027:1000007738"), "전년도 입시결과 기준");
  assert.match(stageGuide("2027:1000001331"), /가군에서 나군/);
});

test("중원 미적분 가산 3행 안내(eq27)", () => {
  assert.equal(stageGuide("2027:1000005876"), "전년도 입시결과 기준 · 미적분 10% 가산 반영");
  for (const id of ["2027:1000007744", "2027:1000009914"]) assert.equal(stageGuide(id), "같은 산식 모집단위의 입시결과 기준 · 미적분 10% 가산 반영");
});

test("4페이지 개인용 직접 조회에서만 가림 해제(전문가용·5페이지·자동 추천은 그대로)", () => {
  const r = src("lib/personal-restrictions.server.ts");
  assert.match(r, /export function limitedP4/);
  assert.match(r, /v === "component" \? "csat" : "open"/);
  assert.match(r, /export function allowAuto\(id: string\) \{ return \/\^2027:\[0-9\]\{10\}\$\/\.test\(id\) && !skip\.has\(id\); \}/);
  const c = src("app/admissions/possibilities/catalog-browse.tsx");
  assert.match(c, /const lim = \(id: string\) => catalogView && !pro \? limitedP4\(id\) : limited\(id\);/);
  assert.equal((c.match(/\(lim\(o\.offering_id\) \?\? "open"\)/g) || []).length, 2);
  // 공개 저장소에는 빈 목록
  assert.match(src("lib/personal-private.server.ts"), /export const P4_OPEN: readonly string\[\] = \[\];/);
});

test("csat 정책은 성분 비교로 보이고 가리지 않는다", () => {
  for (const f of ["app/admissions/possibilities/mine-parts.tsx", "app/admissions/possibilities/parts.tsx"]) {
    const s = src(f);
    assert.match(s, /policy==="component" \|\| policy==="csat" \|\|/);
    assert.match(s, /const denied = !sr(In)? && \(policy==="axis" \|\| \(policy==="component" && /);
  }
  const p = src("app/admissions/possibilities/parts.tsx");
  assert.match(p, /\{policy && !srBase && stageGuide\(id\) && <p className="sub">/);
});

test("안양 자유전공 안내(eq28)", () => {
  assert.equal(stageGuide("2027:1000007388"), "수능 우수 3영역 기준 · 미적분·기하 10% 가산 반영");
});

test("안양 자유전공 점수 라벨은 우수 3영역 점수(공식 환산총점 아님)", () => {
  assert.match(src("app/admissions/possibilities/parts.tsx"), /id === "2027:1000007388" \? "우수 3영역 점수" : "학교 수능 반영분"/);
});
