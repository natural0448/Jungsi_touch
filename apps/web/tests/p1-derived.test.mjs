import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
// p1-derived 가 확장자 없이 부르는 같은 폴더 모듈(./format 등)을 .ts 로 찾는다
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const url = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(fileURLToPath(url))) return next(url.href, context);
  }
  return next(specifier, context);
} });
const { derived, shownFillCount, fillNumber } = await import("../src/lib/p1-derived.ts");

const cell = (v, u, s = "verified_official") => ({ v, s, r: null, u, l: null });
const none = cell(null, null, "unpublished");
const row = (rc, cr, rk, ad = none) => ({ rc, cr, rk, ad });

test("estimated non-admits are applicants minus quota and actual additional admits", () => {
  const r = row(cell("10", "명"), cell("5.0999999999999996", "대1"), cell("17", "번"), cell("10", "명"));
  assert.deepEqual(derived(r), { applicants: 51, dropped: 31, fill: 10, rank: 17, heldA: false, heldD: false });
});

test("2026-12-15: estimated non-admits use the same number as the fill column (people, else final waitlist rank)", () => {
  const cap = cell("86", "명"), ratio = cell("3.3", "대1");
  for (const ad of [none, cell("7", null), cell("7", "번")]) {
    const d = derived(row(cap, ratio, cell("15", "번"), ad));
    assert.deepEqual([d.applicants, d.fill, d.rank, d.dropped], [284, 15, 15, 183]); // 284 − 86 − 15
  }
  const p = derived(row(cap, ratio, cell("15", "번"), cell("7", "명", "pending_metadata")));
  assert.deepEqual([p.fill, p.dropped], [7, 191]);
  assert.equal(derived(row(cap, ratio, none, none)).dropped, null); // 충원인원 칸이 비면 탈락자도 빈칸
  // 국민대 AI빅데이터융합경영학과(인문) 2025: 9명·11.11대1 → 100명, 충원 22 → 69명
  assert.deepEqual([derived(row(cell("9", "명"), cell("11.11", "대1"), none, cell("22", "명"))).applicants, derived(row(cell("9", "명"), cell("11.11", "대1"), none, cell("22", "명"))).dropped], [100, 69]);
});

test("additional-admit count exceeding available applicants leaves the estimate blank", () => {
  assert.equal(derived(row(cell("10", "명"), cell("2", "대1"), none, cell("15", "명"))).dropped, null);
});

test("a pending rank may be displayed without changing the estimate", () => {
  const d = derived(row(cell("22", "명"), cell("5.8", "대1"), cell("12", "번", "pending_metadata"), cell("8", "명")));
  assert.deepEqual([d.rank, d.fill, d.dropped, d.heldD], [12, 8, 98, false]);
});

test("verified zero and integer-valued count text retain count semantics", () => {
  const cap = cell("22", "명"), ratio = cell("5.8", "대1");
  assert.equal(derived(row(cap, ratio, none, cell("0", "명"))).dropped, 106);
  assert.equal(derived(row(cap, ratio, none, cell("12.0", "명"))).fill, 12);
  assert.equal(derived(row(cap, ratio, cell("12", "명"))).rank, null);
});

test("pending people counts show in the fill column and feed estimated non-admits (2026-12-15)", () => {
  const pending = cell("6", "명", "pending_metadata");
  const r = row(cell("5", "명"), cell("4.2", "대1"), cell("6", "번", "pending_metadata"), pending);
  assert.equal(shownFillCount(r), 6);
  assert.equal(derived(r).fill, 6);
  assert.equal(derived(r).dropped, 10); // 21 − 5 − 6
  assert.equal(shownFillCount(row(cell("5", "명"), cell("4", "대1"), none, cell("3", "명", "not_published"))), null);
  assert.equal(shownFillCount(row(cell("5", "명"), cell("4", "대1"), none, cell("12", "명"))), 12);
});

test("fill column shows one number: people, else final waitlist rank, else unit-pending '충원인원' value (2026-12-10)", () => {
  const cap = cell("5", "명"), ratio = cell("4", "대1");
  assert.equal(fillNumber(row(cap, ratio, cell("29", "번"))), 29);
  assert.equal(fillNumber(row(cap, ratio, cell("29", "번"), cell("12", "명"))), 12);
  const pending = { v: "7", s: "pending_metadata", r: "SOURCE_DEFINITION_UNIT_OR_QUALIFICATION_PENDING", u: null, l: "충원인원 / 충원인원" };
  assert.equal(fillNumber(row(cap, ratio, none, pending)), 7);
  assert.equal(fillNumber(row(cap, ratio, none, { ...pending, l: "충원율" })), null);
  assert.equal(fillNumber(row(cap, ratio, none, { ...pending, s: "not_published" })), null);
  assert.equal(derived(row(cap, ratio, none, pending)).fill, 7); // 2026-12-15: 탈락자 계산도 충원인원 열과 같은 값
});

test("2026-12-15: a ratio written as '9.5 : 1' still gives estimated applicants (영산대 간호 2026)", () => {
  const d = derived(row(cell("6", "명"), cell("9.5 : 1", "대1"), none, cell("5", "명")));
  assert.deepEqual([d.applicants, d.dropped], [57, 46]);
});
