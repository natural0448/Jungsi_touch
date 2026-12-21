// 2026-12-22 지역의사 전형 거주·출신 요건 안내(4P 행·상세, 3P 수능 성분 비교)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { isRegionalDoctor, REGIONAL_DOCTOR_NOTICE, REGIONAL_DOCTOR_TAG } = await import("../src/lib/regional-doctor.ts");

test("전형명에 지역의사가 있으면 대상", () => {
  assert.equal(isRegionalDoctor("지역의사선발전형"), true);
  assert.equal(isRegionalDoctor("일반전형"), false);
  assert.equal(isRegionalDoctor(null), false);
  assert.doesNotMatch(REGIONAL_DOCTOR_NOTICE + REGIONAL_DOCTOR_TAG, /\uCC38\uACE0|\uC785\uACB0|\uB204\uBC31/);
});

test("4P 행·상세와 3P 수능 성분 비교에 붙는다", () => {
  assert.match(read("src/app/admissions/possibilities/catalog-browse.tsx"), /isRegionalDoctor\(o\.track\) && <small className="rd-tag"/);
  assert.match(read("src/app/admissions/possibilities/mine-detail.tsx"), /isRegionalDoctor\(props\.o\.track\) && <p className="sv-note rd-note"/);
  assert.match(read("src/app/admissions/favorable/csat-comparison.tsx"), /isRegionalDoctor\(x\.track\)/);
});
