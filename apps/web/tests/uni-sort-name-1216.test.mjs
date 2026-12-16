import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16: 4페이지 학교 정렬은 이름 앞 '국립'을 빼고(서버 dep_r141·dep_pro_r111과 같은 기준)
const s = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");

test("도우미와 두 정렬 자리", () => {
  assert.match(s, /return n\.replace\(\/\^국립\/, ""\);/);
  assert.match(s, /groups\.sort\(\(x, y\) => uniSortName\(x\.rows\[0\]\.university_name\)\.localeCompare\(uniSortName\(y\.rows\[0\]\.university_name\), "ko"\)/);
  assert.match(s, /\.sort\(\(a, b\) => uniSortName\(a\.university_name\)\.localeCompare\(uniSortName\(b\.university_name\), "ko"\)/);
  assert.doesNotMatch(s, /\.university_name\.localeCompare\(/);
});

test("순서 예: 국립부경대는 백석대 다음·부산대 앞", () => {
  const key = (n) => n.replace(/^국립/, "");
  const got = ["부산대학교", "국립부경대학교", "백석대학교"].sort((a, b) => key(a).localeCompare(key(b), "ko"));
  assert.deepEqual(got, ["백석대학교", "국립부경대학교", "부산대학교"]);
});
