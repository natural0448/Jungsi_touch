import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { heldGuide, HELD_GUIDE_COUNT } from "../src/lib/held-guide.ts";

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("보류 59행 보조 안내 — 화면 금지어 없음", () => {
  assert.equal(HELD_GUIDE_COUNT, 59);
  const body = src("lib/held-guide.ts").split("const GUIDE")[1];
  assert.doesNotMatch(body, /참고|입결|누백/);
  assert.equal(heldGuide("2027:1000002985"), "수능 성적 비교 · 학생부평가 100점 별도");
  assert.equal(heldGuide("2027:1000003003"), "2026년은 다군 모집 · 올해 나군");
});

test("경북대 미술 이월 2행 — '실기 포함' 안내 제거", () => {
  for (const id of ["2027:1000010243", "2027:1000010244"]) {
    assert.doesNotMatch(heldGuide(id), /실기/);
    assert.match(heldGuide(id), /수능 100%/);
  }
});

test("자격·인원 안내(conditions)가 있는 행은 덮지 않음, 목록에 없는 행은 빈 값", () => {
  assert.equal(heldGuide("2027:1000002985", true), "");
  assert.equal(heldGuide("2027:1000099999"), "");
});

test("목록·상세가 같은 값(csatNoJudgmentView.guide·heldGuide)을 읽는다", () => {
  assert.match(src("lib/csat-conditions.ts"), /HELD_GUIDE_LABELS\.has\(v0\.label\) \? heldGuide\(offeringId, !!conditions\(offeringId\)\)/);
  assert.match(src("app/admissions/possibilities/mine-parts.tsx"), /v\.guide && <small className="hg">/);
  assert.match(src("app/admissions/possibilities/mine-parts.tsx"), /denied && heldGuide\(id, !!conditions\(id\)\) && <small className="hg">/);
  assert.match(src("app/admissions/possibilities/parts.tsx"), /noJudgment\?\.guide && <p className="sub">/);
  assert.match(src("app/admissions/possibilities/parts.tsx"), /denied && heldGuide\(id, !!conditions\(id\)\) && <p className="note">/);
});

test("예외 표시 행(군사학과·안양대·이월 선발)도 목록·상세에 같은 보조 안내", () => {
  assert.match(src("app/admissions/possibilities/mine-parts.tsx"), /\{ex\.label\}<\/span>\{heldGuide\(id, !!conditions\(id\)\) && <small className="hg">/);
  assert.match(src("app/admissions/possibilities/parts.tsx"), /<p>\{ex\.desc\}<\/p>\n\s+\{heldGuide\(id, !!conditions\(id\)\) && <p className="sub">/);
  assert.match(heldGuide("2027:1000010568"), /군사학과|남자/);
  assert.ok(heldGuide("2027:1000008661"));
});
