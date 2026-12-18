import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("수능 저장 뒤 돌아가는 주소에 scored=1(개인·전문가)", () => {
  assert.match(read("src/app/reports/me/actions.ts"), /redirect\(viaJs \? "\/reports\/me\?scored=1" : "\/jeongsi\/reports\/me\?scored=1"\)/);
  assert.match(read("src/app/pro/actions.ts"), /`\$\{key\}:candidates`[\s\S]*?&scored=1`\);\r?\n\}/);
});

test("알림 창은 입력 칸이 열려 있고 값이 빈 학교만, 0곳이면 안 띄움", () => {
  const s = read("src/app/reports/me/school-records.tsx");
  assert.match(s, /f\.input_open && \(f\.value === null \|\| String\(f\.value\)\.trim\(\) === ""\)/);
  assert.match(s, /pending\.length > 0 && <SchoolRecordNotice/);
  assert.match(read("src/app/reports/me/page.tsx"), /scored=\{sp\.scored === "1"\}/);
  assert.match(read("src/app/pro/students/[studentId]/student-view.tsx"), /scored=\{sp\.scored === "1"\}/);
});

test("알림 문구·단추·주소 정리", () => {
  const n = read("src/app/reports/me/school-record-notice.tsx");
  assert.ok(n.includes("아래 대학은 학생부 점수를 함께 반영합니다. 대학 어디가(adiga.kr) &lsquo;대학성적분석&rsquo;의 학생부 산출점수(2027 내점수)를 그대로 넣으면 그 점수로 다시 판정합니다."));
  assert.ok(n.includes("내신 점수 입력하기"));
  assert.match(n, /외 \$\{rest\}곳/);
  assert.match(n, /searchParams\.delete\("scored"\)/);
  assert.ok(!/참고|입결|누백|드립니다/.test(n));
});
