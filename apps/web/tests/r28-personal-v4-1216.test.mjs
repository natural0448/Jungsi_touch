import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// 2026-12-16 담당자 회신28 후속 개인용 v4 화면 패치 적용(하태성 님 결정으로 뺀 것·바꾼 것 포함)
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("담당자 비공개 명부·통계는 공개 저장소에 빈 값만(배포 때 비공개 파일로 바꿔 넣음)", () => {
  const s = read("src/lib/personal-private.server.ts");
  assert.match(s, /^import "server-only";/);
  assert.match(s, /export const PRIVATE_LOADED: boolean = false;/);
  for (const k of ["SKIP", "COMPONENT", "UNALIGNED"]) assert.match(s, new RegExp(`export const ${k}: readonly string\\[\\] = \\[\\];`));
  assert.match(s, /export const BY_SCHOOL: Record<string, string\[\]> = \{\};/);
  assert.match(s, /export const WK_MAP: Record<string, WkTuple> = \{\};/);
  // 명부를 읽는 세 모듈은 서버 전용이고 자료를 직접 품지 않는다
  for (const f of ["src/lib/personal-restrictions.server.ts", "src/lib/personal-quota.server.ts", "src/lib/wk-result.server.ts"]) {
    const m = read(f);
    assert.match(m, /^import "server-only";/, f);
    assert.match(m, /from "\.\/personal-private\.server"/, f);
    assert.ok(m.length < 4000, f);
  }
  // 소스 어디에도 2027 PK 를 수백 개씩 늘어놓은 줄이 없다
  const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
  const root = new URL("../src", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
  const big = walk(root).filter((p) => readFileSync(p, "utf8").split("\n").some((l) => (l.match(/"(?:2027:)?100000\d{4}"/g) ?? []).length > 120));
  assert.deepEqual(big, []);
});

test("브라우저로 가는 담은 학교 표는 명부 대신 서버가 넘긴 제한 값만 받는다", () => {
  const c = read("src/app/reports/me/csat-picked.tsx");
  assert.doesNotMatch(c, /personal-restrictions/);
  assert.match(c, /limits\[it\.offering_id\]/);
  for (const f of ["src/app/reports/me/final/page.tsx", "src/app/reports/me/print/page.tsx"]) assert.match(read(f), /limits=\{limitsOf\(/, f);
});

test("하태성 님 결정 1: 연도별 근거 비교는 숨기지 않는다(차이+각주, 지표가 다른 줄만 사유)", () => {
  const y = read("src/app/admissions/possibilities/p1-year-cell.tsx");
  assert.doesNotMatch(y, /비교 집단 다름/);
  assert.match(y, /mine: suppress \|\| !l\.mine \|\| !l\.cmp \? <span className="na">\{noCmpReason\(suppress, !!l\.mine\)\}<\/span> : cmpCell\(l\),/);
  const p = read("src/app/admissions/possibilities/parts.tsx");
  assert.doesNotMatch(p, /차이를 계산하지 않습니다/);
  assert.match(p, /두 위치는 비교 집단이 달라 차이는 대략적인 값입니다\./);
  // 가톨릭 1750: 평균·70%컷 따로, 95% 다시 곱하지 않음(고정 값 그대로)
  assert.match(y, /const pairs = year===2025 \? \[657\.7,656\.5\] : \[667\.7,666\.5\];/);
  assert.doesNotMatch(y, /\* ?0\.95/);
});

test("연세 미래 7403 비교점 스위치는 기본 닫힘, 원광 공식 통계도 기본 닫힘", () => {
  const p = read("src/app/admissions/possibilities/parts.tsx");
  assert.match(p, /process\.env\.NEXT_PUBLIC_JUNGSI_REGIONAL_POINT_CONTRACT !== "eq12-qualified-v1"/);
  const w = read("wrangler.jsonc");
  assert.doesNotMatch(w, /JUNGSI_REGIONAL_POINT_CONTRACT|JUNGSI_WK26_PUBLIC_STATS/);
  assert.match(read("src/lib/wk-result.server.ts"), /process\.env\.JUNGSI_WK26_PUBLIC_STATS==="approved"/);
});

test("서비스 제외 2곳(대전가톨릭 2877·수원가톨릭 3931)과 수능 검색에서만 빠지는 6곳", async () => {
  const { outside, outsideSearch } = await import("../src/lib/personal-access.ts");
  assert.equal(outside("2027:1000002877"), true);
  assert.equal(outside("1000003931"), true);
  assert.equal(outside("2027:1000003145"), false);
  assert.equal(outsideSearch("2027:1000002509"), true);
  assert.equal(outside("2027:1000002509"), false);
});
