import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const parts = readFileSync(new URL("../src/app/admissions/possibilities/parts.tsx", import.meta.url), "utf8");

test("전국 분모 행: 환산 유불리 아래 전국 기준 한 줄(학교 위치 + 유불리, 개인·전문가 같은 CsatDetail)", () => {
  assert.match(parts, /rkNational && compare && !sameGroup && <p className="sub num">유불리 계산 기준 전체 위치 상위 \{compare\.total\}% \(전국 \{NATIONAL_GAIN_TOTAL\}명 기준\)<\/p>/);
  assert.match(parts, /total: \(Math\.round\(\(school \+ g\) \* 100\) \/ 100\)\.toFixed\(2\)/);
  assert.match(readFileSync(new URL("../src/lib/terms.ts", import.meta.url), "utf8"), /NATIONAL_GAIN_TOTAL = "488,134"/);
});

test("예: 강원대(강릉) 사학과 72.20 − 7.61 = 64.59", () => {
  assert.equal((Math.round((72.2 + -7.61) * 100) / 100).toFixed(2), "64.59");
});
