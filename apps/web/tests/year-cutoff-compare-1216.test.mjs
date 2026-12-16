import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 하태성 님 지적(건국대 건축학부): '내 위치와 비교'는 방향을 말로(상위 %는 작을수록 앞)
const { cutoffLine } = await import("../src/lib/year-cutoffs.ts");
const c = (p) => ({ academic_year: 2026, published_metric: "50%컷", cutoff_top_percent: p });

test("내 위치가 합격선보다 숫자가 크면 뒤", () => {
  assert.deepEqual(cutoffLine(c("4.10"), "9.78").cmp, { dir: "behind", gap: "5.68" });
});
test("숫자가 작으면 앞, 같으면 같음", () => {
  assert.deepEqual(cutoffLine(c("9.78"), "4.10").cmp, { dir: "ahead", gap: "5.68" });
  assert.deepEqual(cutoffLine(c("4.10"), "4.1").cmp, { dir: "same", gap: null });
});
test("범위: 걸치면 비슷, 아니면 폭도 범위", () => {
  assert.equal(cutoffLine(c("5.00"), "4.00", "6.00").cmp.dir, "overlap");
  assert.deepEqual(cutoffLine(c("3.00"), "4.00", "6.00").cmp, { dir: "behind", gap: "1.00~3.00" });
});
test("표 머리·안내 줄·카드 문구", () => {
  const p = readFileSync(new URL("../src/app/admissions/possibilities/parts.tsx", import.meta.url), "utf8");
  assert.match(p, /<th scope="col" className="r">내 위치와 비교<\/th>/);
  assert.match(p, /상위 %는 숫자가 작을수록 앞입니다\. 내 위치: /);
  assert.equal((p.match(/<p className="rk-dir">숫자가 작을수록 앞<\/p>/g) ?? []).length, 2);
  const y = readFileSync(new URL("../src/app/admissions/possibilities/p1-year-cell.tsx", import.meta.url), "utf8");
  assert.match(y, /`\$\{c\.gap\}%p 뒤`/);
});
