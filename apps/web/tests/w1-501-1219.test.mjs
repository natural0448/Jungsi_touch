// 2026-12-19 담당자 후속(판정231·캠퍼스501): 개인용 실채점 W1 이중 차단. 명부는 시험용 가짜 값
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

const data = (code) => "data:text/javascript," + encodeURIComponent(code);
const G = "2027:1000000131", H = "2027:1000000500", X = "2027:1000009001", D = "2027:1000000600", HOLD = "2027:1000000700";
const mocks = new Map([
  ["server-only", data("export {}")],
  ["./personal-private.server", data(`export const W1_GROUP = ${JSON.stringify({ [G]: "education", [H]: "nursing", [D]: "health", [HOLD]: "nursing" })}; export const W1_HOLD = ${JSON.stringify([HOLD])};`)],
  ["./personal-quota.server", data("export async function personalCampus(c){ return { campus: c, notes: {} }; }")],
]);
registerHooks({
  resolve(spec, ctx, next) {
    if (mocks.has(spec)) return next(mocks.get(spec), ctx);
    if (spec.startsWith(".") && !/\.(ts|js|mjs)$/.test(spec) && ctx.parentURL?.endsWith(".ts")) return { url: new URL(spec + ".ts", ctx.parentURL).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const { personalFinalCampus501 } = await import("../src/lib/personal-w1-501.server.ts");

const w = (id, wildcard_group, band_code, o = {}) => ({ offering_id: id, wildcard_group, band_code, band_label: "", school_gain: "0.5", school_score: null, university_name: null, campus: null, department: null, group: null, track: null, ...o });
const t = (id, judgment = "target") => ({ offering_id: id, judgment, department_name: "학과" });
const campus = (cards, items) => ({
  state: "ready", reason: null, lower_percent: "3", upper_percent: "8", eligible_campuses: 1, rules: 8,
  items: items ?? [{ campus_key: "k", campus_name: "가", mean_top_percent: "5", offering_id: X, department_name: "학과", advantage_delta_pp: "1", target_offerings: [t(X)] }],
  wildcards: { state: "ready", eligible: cards.length, roster_size: cards.length, cards },
});
const band = (code, o = {}) => ({ basis: "reference_threshold", code, ...o });
const report = (bands = {}) => ({ report_id: "r", candidates: { reference_university_groups: [{ offerings: Object.entries(bands).map(([id, b]) => ({ offering: { offering_id: id }, reference_band: b })) }] }, analyses: {} });

test("명부 카드: 분류·단계·3P 단계 일치만 통과, 보류·자동 제외·두 단계·중복·이상값은 뺀다", async () => {
  const ok = await personalFinalCampus501(report({ [G]: band("target") }), campus([w(G, "education", "target"), w(X, "medical", "stable")]));
  assert.deepEqual(ok.campus.wildcards.cards.map((c) => c.offering_id), [G, X]); // 명부 밖(X)은 그대로
  assert.equal(ok.notes[G], "도계 모집 · 2학년부터 삼척에서 수업");
  const cases = [
    [report({ [G]: band("aspirational") }), w(G, "education", "target")], // 3P 단계 다름
    [report({ [G]: band("target", { automatic_candidate: false }) }), w(G, "education", "target")],
    [report({ [G]: band("target", { held: true }) }), w(G, "education", "target")],
    [report({ [G]: band("target", { upper_code: "aspirational" }) }), w(G, "education", "target")],
    [report({ [G]: band("stable") }), w(G, "education", "stable")], // W1 밖 단계
    [report(), w(G, "nursing", "target")], // 분류 다름
    [report(), w(G, "education", "target", { school_gain: "250" })],
    [report(), w(G, "education", "target", { school_score: "x" })],
    [report(), w(HOLD, "nursing", "target")], // 보류 명부
  ];
  for (const [r, card] of cases) {
    const out = await personalFinalCampus501(r, campus([card, w(X, "medical", "stable")]));
    assert.deepEqual(out.campus.wildcards.cards.map((c) => c.offering_id), [X], JSON.stringify(card));
  }
  const dup = await personalFinalCampus501(report(), campus([w(H, "nursing", "target"), w(H, "nursing", "target"), w(X, "medical", "stable")]));
  assert.deepEqual(dup.campus.wildcards.cards.map((c) => c.offering_id), [X]);
});

test("3P 목록에 없다는 것만으로는 막지 않고, 명부 카드가 다 빠지면 와일드카드 불러오지 못함", async () => {
  const absent = await personalFinalCampus501(report(), campus([w(H, "nursing", "upward")]));
  assert.deepEqual(absent.campus.wildcards.cards.map((c) => c.offering_id), [H]);
  const lost = await personalFinalCampus501(report({ [H]: band("target", { held: true }) }), campus([w(H, "nursing", "target")]));
  assert.equal(lost.campus.wildcards.state, "unavailable");
});

test("명부 학과는 일반 캠퍼스 카드에 안 들어가고, 카드가 다 빠지면 추천 불러오지 못함", async () => {
  const items = [{ campus_key: "k", campus_name: "가", mean_top_percent: "5", offering_id: X, department_name: "학과", advantage_delta_pp: "1", target_offerings: [t(X), t(D)] },
    { campus_key: "m", campus_name: "나", mean_top_percent: "6", offering_id: D, department_name: "학과", advantage_delta_pp: "1", target_offerings: [t(D)] }];
  const out = await personalFinalCampus501(report(), campus([], items));
  assert.equal(out.campus.items.length, 1);
  assert.deepEqual(out.campus.items[0].target_offerings.map((x) => x.offering_id), [X]);
  const gone = await personalFinalCampus501(report(), campus([], [items[1]]));
  assert.equal(gone.campus.state, "unavailable");
});

test("명부 원문은 공개 저장소에 없다(빈 값), 개인용 4페이지가 이 단계를 거친다", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  assert.match(read("src/lib/personal-private.server.ts"), /export const W1_GROUP: Record<string, string> = \{\};/);
  assert.match(read("src/lib/personal-private.server.ts"), /export const W1_HOLD: readonly string\[\] = \[\];/);
  assert.match(read("src/app/admissions/favorable/page.tsx"), /personalFinalCampus501\(report, agreeFinalCampus\(report, base\) \?\? campusUnavailable\(\)\)/);
  assert.match(read("src/lib/report-ops.ts"), /"final-v4-member-w1-501-r6-whole050"/);
});
