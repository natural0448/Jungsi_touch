import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// 2026-12-15 하태성 님 요청: 기관 구성원 잠금 안내·실채점 표준점수 두 번 경고·전문가용 정정 바로 쓰기
const V = await import("../src/lib/score-validity.ts");
const T = await import("../src/lib/final-standard-table.ts");
const src = (f) => readFile(new URL(f, import.meta.url), "utf8");

test("실채점 표준점수 표: 지금 팩일 때만, 과목명 표기가 달라도 찾는다", () => {
  assert.equal(T.finalStandardTable("2027-csat", "other-pack"), null);
  assert.equal(T.finalStandardTable("2027-csat-provisional", T.FINAL_STANDARD_PACK_VERSION), null);
  const t = T.finalStandardTable(T.FINAL_STANDARD_EXAM_ID, T.FINAL_STANDARD_PACK_VERSION);
  assert.ok(t);
  for (const k of ["korean", "math", "생활과윤리", "사회·문화", "물리학I", "지구과학II"]) assert.ok(t[k]?.size > 0, k);
  assert.ok(t.korean.has(139) && !t.korean.has(138), "국어 최고 139, 138은 성적표에 없음");
  const ok = { korean: 139, math: 139, inq1: "생활과 윤리", inq1_score: 65, inq2: "물리학Ⅰ", inq2_score: 69 };
  assert.deepEqual(V.unobservedStandard(ok, t), []);
  const bad = { ...ok, korean: 138, inq1_score: 64, inq2_score: 68 };
  assert.deepEqual(V.unobservedStandard(bad, t).map((b) => b.score), [138, 64, 68]);
});

test("두 번째 경고에 계산 안 되는 화면 줄: 개인용 2·3페이지, 전문가용 학생 이름", async () => {
  assert.match(V.unattainablePages(), /2·3페이지\(전체 위치·유리한 대학 찾기\) 계산이 되지 않고 입력 1회가 차감/);
  assert.match(V.unattainablePages("홍길동"), /^이 점수로 저장하면 홍길동 학생의 전체 위치·유리한 대학 찾기 계산이 되지 않고 입력 1회가 차감됩니다\.$/);
  for (const f of ["../src/app/reports/me/score-form.tsx", "../src/app/reports/me/provisional-form.tsx"]) {
    assert.match(await src(f), /unattainablePages\(subject\)/, f);
  }
});

test("실채점 양식 두 곳 모두 표를 넘긴다", async () => {
  assert.match(await src("../src/app/reports/me/page.tsx"), /standardTable=\{stage === "final" \? finalStandardTable\(EXAM\.exam_id, EXAM\.pack_version\) : null\}/);
  const sv = await src("../src/app/pro/students/[studentId]/student-view.tsx");
  assert.match(sv, /standardTable=\{stage === "final" \? finalStandardTable\(EXAM\.exam_id, EXAM\.pack_version\) : null\}/);
});

test("기관 구성원은 이용권 안내 대신 전문가용 학생 목록", async () => {
  const g = await src("../src/components/paid-gate.tsx");
  assert.match(g, /kind === "paid" \? await proAccess\(\) : null/);
  assert.match(g, /학생 성적은 전문가용 학생 화면에서 입력합니다/);
  assert.match(g, /전문가용 학생 목록/);
});

test("전문가용 정정: 스위치가 켜졌고 입력 1회를 쓴 정정 전 학생만, 확인 창 뒤 양식", async () => {
  const sv = await src("../src/app/pro/students/[studentId]/student-view.tsx");
  assert.match(sv, /const selfCorr = proSelfCorrectionEnabled\(\);/);
  assert.match(sv, /status\.initial_remaining === 0 && status\.correction_used === 0/);
  assert.match(sv, /standardTable=\{finalStandardTable\(EXAM\.exam_id, EXAM\.pack_version\)\}/, "정정 양식에도 두 단계 경고");
  assert.match(sv, /<ProCorrection subject=\{student\.display_name\}>/);
  const pc = await src("../src/app/pro/students/[studentId]/pro-correction.tsx");
  assert.match(pc, /이번에 성적을 정정하면 다시 정정할 수 없습니다/);
  const w = await src("../wrangler.jsonc");
  assert.match(w, /"JUNGSI_PRO_SELF_CORRECTION": "1"/, "서버 dep_pro_r99 운영 뒤 켬");
  assert.match(sv, /\(status\.correction_request_remaining \?\? 0\) > 0 \|\| status\.correction_granted === 0/);
});

test("정정·전문가용 최초 입력 확인 창 문구(개인용은 그대로)", async () => {
  const f = await src("../src/app/reports/me/score-form.tsx");
  assert.match(f, /<b>저장하면 정정 1회를 사용합니다\.<\/b> 정정한 뒤에는 다시 정정할 수 없습니다\./);
  assert.match(f, /성적표에 없는 점수는 계산되지 않고 입력 1회가 사용됩니다\. 정정은 학생 화면에서 1회 할 수 있습니다\./);
  assert.match(f, /정정은 고객센터에 요청해 주세요\(1회\)\./);
});
