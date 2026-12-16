import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// 2026-12-16 하태성 님 결정(서버 dep_r144·dep_pro_r114): 성적표에 없는 점수 같은 내용 거절은 저장하지 않고 입력·정정 횟수도 쓰지 않는다
const V = await import("../src/lib/score-validity.ts");
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("거절 문구: 저장하지 않음·횟수 그대로", () => {
  assert.equal(V.CONTENT_REJECTED, "성적표에 나올 수 없는 점수가 있어 저장하지 않았습니다. 성적표와 다시 대조해 입력해 주세요. 입력 횟수는 그대로입니다.");
  assert.doesNotMatch(V.unattainableSecond("홍길동"), /차감|1회/);
  assert.doesNotMatch(V.unattainablePages(), /차감|1회/);
  assert.doesNotMatch(V.unattainablePages("홍길동"), /차감|1회/);
});

test("422 내용 거절은 입력 값을 남긴 채 입력 화면에 머문다(성공·부정확 입력 화면으로 넘어가지 않음)", () => {
  for (const f of ["src/app/reports/me/actions.ts", "src/app/reports/me/provisional-actions.ts"]) {
    const s = read(f);
    assert.match(s, /if \(profile\.status === 422 && CONTENT_REJECTIONS\.has\(profile\.code\)\) return fail\(`\$\{CONTENT_REJECTED\} \(문의 번호 \$\{profile\.code\}\)`\);/, f);
    assert.doesNotMatch(s, /rejectedTo|let rejected/, f);
    assert.match(s, /const fail = \(error: string, field\?: string\): \w+ => \(\{ error, field, values,/, f);
  }
  const pro = read("src/app/pro/actions.ts");
  assert.equal((pro.match(/if \(saved\.status === 422 && CONTENT_REJECTIONS\.has\(saved\.code\)\) return fail\(`\$\{CONTENT_REJECTED\} \(문의 번호 \$\{saved\.code\}\)`\);/g) ?? []).length, 2);
});

test("화면·주석 어디에도 '거절해도 1회 사용·차감' 문구가 없다", () => {
  const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
  const bad = /(성적표에 없는|받을 수 없는|정상 거절)[^\n]*(1회가 (사용|차감)|1회 사용|1회 소모|1회를 쓴)/;
  const hits = walk(new URL("../src", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")).filter((p) => bad.test(readFileSync(p, "utf8")));
  assert.deepEqual(hits, []);
});

test("옛 거절 기록(last_attempt_outcome rejected)은 그대로 '부정확 입력' 표시, 저장 전 사전 확인은 그대로", () => {
  assert.equal(V.isInaccurate({ stage: "final", last_attempt_outcome: "rejected" }), true);
  assert.equal(V.isInaccurate({ stage: "final", last_attempt_outcome: "accepted" }), false);
  assert.match(read("src/app/reports/me/score-form.tsx"), /unobservedStandard/);
  assert.match(read("src/app/reports/me/score-form.tsx"), /nextStep\(/);
});
