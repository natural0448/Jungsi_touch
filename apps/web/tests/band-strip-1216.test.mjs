import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 하태성 님 제안: 7단계 띠(왼쪽 불가 → 오른쪽 안정)와 내 위치
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const s = src("../src/app/admissions/possibilities/band-strip.tsx");

test("순서·같은 폭·내 단계만 진하게", () => {
  assert.match(s, /STRIP_ORDER: readonly BandCode\[\] = \["outside", "challenge", "upward", "aspirational", "target", "downward", "stable"\]/);
  assert.match(s, /className=\{`bs-c \$\{BAND\[c\]\.cls\}\$\{i === m\.idx \? " on" : ""\}`\}/);
  const css = src("../src/app/admissions/possibilities/possibilities.css");
  assert.match(css, /\.bs-row\{display:grid;grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
  assert.match(css, /\.bstrip\{[^}]*print-color-adjust:exact/);
});

test("share_pct 로 칸 안 위치, null 이면 가운데와 방향 글", () => {
  assert.match(s, /at: \(\(idx \+ \(s === null \? 50 : s\) \/ 100\) \/ STRIP_ORDER\.length\) \* 100/);
  assert.match(s, /`\$\{better\} 경계까지 \$\{pos\.better_gap\}점 →`/);
  assert.match(s, /`← \$\{worse\} 경계보다 \$\{pos\.worse_gap\}점 위`/);
  assert.match(s, /칸 폭은 단계 구분용이며 점수 간격과 같지 않습니다\./);
});

test("범위 판정·위치 없는 행은 띠 없음", () => {
  assert.match(src("../src/app/admissions/possibilities/parts.tsx"), /\{!upper && pos && <BandStrip missing=\{empty\} code=\{judged\.code\} pos=\{pos\} \/>\}/);
});
