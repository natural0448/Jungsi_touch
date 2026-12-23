// 2026-12-23 하태성 님 지적: 성적 정정 버튼이 찾기 어렵고 관리자 계정에는 안 보인다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { correctionEntry } from "../src/lib/correction-entry.ts";

const B = { limitMode: "stage_rights", stageOpen: true, can: true, latest: null, initialRemaining: 0, granted: 0, used: 0, exhausted: false };
test("정정 칸 상태", () => {
  assert.equal(correctionEntry(B), "request");
  assert.equal(correctionEntry({ ...B, latest: "returned" }), "returned");
  assert.equal(correctionEntry({ ...B, can: false, latest: "pending" }), "pending");
  assert.equal(correctionEntry({ ...B, can: false, latest: "approved", granted: 1 }), "granted");
  assert.equal(correctionEntry({ ...B, can: false, latest: "approved", granted: 1, used: 1, exhausted: true }), "used");
  assert.equal(correctionEntry({ ...B, can: false, initialRemaining: 1 }), null);
  assert.equal(correctionEntry({ ...B, stageOpen: false }), null);
  assert.equal(correctionEntry({ ...B, can: false }), null);
});
test("관리자·미리보기 계정에도 칸이 보이고 요청은 보내지 못한다", () => {
  assert.equal(correctionEntry({ ...B, limitMode: "preview_exempt", can: false, initialRemaining: 1 }), "preview");
  const f = readFileSync(new URL("../src/app/reports/me/correction-form.tsx", import.meta.url), "utf8");
  assert.match(f, /disabled=\{pending \|\| preview\}/);
  assert.match(f, /if\(preview \|\| submitted/);
});
test("칸은 과목별 결과보다 위에 있다", () => {
  const p = readFileSync(new URL("../src/app/reports/me/page.tsx", import.meta.url), "utf8");
  assert.ok(p.indexOf("<CorrectionEntry") > 0 && p.indexOf("<CorrectionEntry") < p.indexOf("<OverallCard"));
});
