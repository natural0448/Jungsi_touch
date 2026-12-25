// 2026-12-26 하태성 님 A안: 분리 학과 19곳의 지난 학년도 칸에 분리 전 학과 결과를 표시와 함께
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const url = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(url))) return next(url.href, context);
  }
  return next(specifier, context);
} });
const { splitUnit, splitYear, splitNotice, splitFootnote, yearsText } = await import("../src/lib/split-history.ts");
const { schoolCounsel } = await import("../src/lib/pro-counsel.ts");
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("목록 19곳·34개 연도, 번호는 접두사가 있어도 찾는다", () => {
  const pks = [...src("lib/split-history.ts").matchAll(/^ {2}\["(\d{10})"/gm)].map((m) => m[1]);
  assert.equal(new Set(pks).size, 19);
  assert.equal(pks.reduce((n, p) => n + splitUnit(p).years.length, 0), 34);
  assert.equal(splitYear("2027:1000010544", 2026).from_unit, "의생명융합공학부");
  assert.equal(splitYear("1000007584", 2025), null);
  assert.equal(splitUnit("2027:1"), null);
});
test("'2027학년도에 새로 생긴'은 2026 결과까지 옛 학과 것인 곳에만", () => {
  const text = (n) => n.lead + n.fromUnit + n.tail;
  assert.equal(text(splitNotice("1000010544", [2024, 2025, 2026])), "데이터사이언스학부는 2027학년도에 새로 생긴 학과입니다. 아래 2024~2026 결과는 분리 전 의생명융합공학부의 결과입니다. 새 학과의 합격선은 이와 다를 수 있습니다.");
  assert.equal(text(splitNotice("1000007584", [2024])), "아래 2024 결과는 분리 전 인문과학계열의 결과입니다. 철학과의 합격선은 이와 다를 수 있습니다.");
  assert.equal(splitNotice("1000010544", []), null);
  assert.equal(yearsText([2025, 2024]), "2024·2025");
  assert.equal(splitFootnote([2024], "인문과학계열"), "2024 결과는 분리 전 인문과학계열의 결과입니다.");
});
test("옛 행은 그해 자기 행이 없고 정확히 하나일 때만, 표시를 붙여 빌린다", () => {
  const s = src("lib/p1-snapshot.ts");
  assert.match(s, /if \(linked\.some\(r => r\.y === s\.year\)\) continue;/);
  assert.match(s, /r\.pk === s\.from_pk && r\.c === s\.campus && r\.t === s\.track && r\.g === s\.group/);
  assert.match(s, /if \(old\.length === 1\) linked\.push\(\{ \.\.\.old\[0\], split:/);
  assert.match(src("lib/p1-years.ts"), /split: r\.split\.from_unit/);
  assert.match(src("lib/pro-counsel-data.ts"), /split: r\.split\.from_unit/);
  assert.match(src("app/admissions/possibilities/parts.tsx"), /<SplitNotice pk=[\s\S]*<YearEvidence[\s\S]*<SplitFootnote pk=/);
});
test("상담 문장: 옛 학과 인원과 올해 인원을 견주지 않고, 섞인 해의 오르내림을 적지 않는다", () => {
  const stat = (value) => ({ label: "70%컷", value, unit: "점" });
  const y = (year, quota, ratio, cut, split) => ({ year, quota, ratio, fill: 5, first: null, second: stat(cut), ...(split ? { split } : {}) });
  const base = { offering_id: "2027:1", university_name: "가대학교", department: "새학과", group: "가", band: null, provisional: false, quota2027: 20 };
  const all = schoolCounsel({ ...base, years: [y(2025, 33, "2.9", "674.5", "옛학부"), y(2026, 42, "3.2", "671.3", "옛학부")] });
  const t = JSON.stringify(all);
  assert.doesNotMatch(t, /줄었습니다|합격선이 오를 수/);
  assert.match(t, /2025·2026 결과는 분리 전 옛학부의 결과입니다/);
  const mix = JSON.stringify(schoolCounsel({ ...base, years: [y(2024, 13, "2.0", "670.0", "옛학부"), y(2025, 11, "3.0", "672.0", "옛학부"), y(2026, 5, "4.0", "674.0")] }));
  assert.doesNotMatch(mix, /해마다/);
  assert.match(mix, /5명에서 2027학년도 20명/);
  const plain = JSON.stringify(schoolCounsel({ ...base, years: [y(2024, 13, "2.0", "670.0"), y(2025, 11, "3.0", "672.0"), y(2026, 42, "4.0", "674.0")] }));
  assert.match(plain, /해마다 올랐습니다/);
  assert.match(plain, /줄었습니다/);
  assert.doesNotMatch(plain, /분리 전/);
});
