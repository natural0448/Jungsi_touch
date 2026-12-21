// 2026-12-17 담당자 요청: 전국 실채점 3P 판정·4P 추천·W1 일치(서버 dep_r158·dep_pro_r125, 규칙 판 6)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith(".") && !/\.(ts|js|mjs)$/.test(spec) && ctx.parentURL?.endsWith(".ts")) return { url: new URL(spec + ".ts", ctx.parentURL).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
const { CAMPUS_RULES, proCampusRefind } = await import("../src/lib/p4-campus-recommendation.dto.ts");
const { agreeFinalCampus } = await import("../src/lib/final-campus-agreement.ts");

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const A = "2027:0000000001", B = "2027:0000000002", C = "2027:0000000003", W = "2027:0000000009";
const t = (id, judgment) => ({ offering_id: id, judgment, department_name: "학과" });
const campus = (o = {}) => ({
  state: "ready", reason: null, lower_percent: "3", upper_percent: "8", eligible_campuses: 2, rules: 8,
  items: [{ campus_key: "k", campus_name: "가대학", mean_top_percent: "5.1", offering_id: A, department_name: "학과", advantage_delta_pp: "1.2", target_offerings: [t(A, "target"), t(B, "upward")] }],
  wildcards: { state: "ready", eligible: 1, roster_size: 1, cards: [{ offering_id: W, wildcard_group: "nursing", band_code: "aspirational", band_label: "소신", school_gain: "0.5", school_score: null, university_name: null, campus: null, department: null, group: null, track: null }] },
  ...o,
});
const report = (o = {}) => ({ report_id: "r", profile_id: "p", report_version: 3, overall: { score_basis: "actual_csat" }, candidates: { reference_university_groups: [] }, analyses: {}, ...o });
const band = (code, o = {}) => ({ basis: "reference_threshold", code, ...o });

test("규칙 판 6", () => {
  assert.equal(CAMPUS_RULES, 8); // 2026-12-22 dep_r219·dep_pro_r165
});

test("옛 규칙 판 저장본은 카드 보류(불러오지 못함), 지금 판은 그대로", () => {
  const old = agreeFinalCampus(report(), campus({ rules: 5 }));
  assert.equal(old.state, "unavailable");
  assert.equal(old.items.length, 0);
  assert.equal(old.wildcards, undefined);
  const now = agreeFinalCampus(report(), campus());
  assert.equal(now.state, "ready");
  assert.equal(now.items[0].target_offerings.length, 2);
  assert.equal(now.wildcards.cards.length, 1);
  assert.equal(agreeFinalCampus(report(), null), null);
});

test("정상 0건(no_match)은 그대로", () => {
  const v = agreeFinalCampus(report(), campus({ state: "no_match", items: [], wildcards: undefined }));
  assert.equal(v.state, "no_match");
});

test("3페이지 단계와 다르거나 지원 조건 미충족·보류인 학과는 뺀다, 다 빠지면 불러오지 못함", () => {
  const r = report({ candidates: { csat_condition_unmet: [W], reference_university_groups: [{ offerings: [{ offering: { offering_id: B }, reference_band: band("aspirational") }] }] } });
  const v = agreeFinalCampus(r, campus());
  assert.deepEqual(v.items[0].target_offerings.map((x) => x.offering_id), [A]);
  assert.equal(v.wildcards.cards.length, 0);
  assert.equal(v.wildcards.state, "unavailable");
  const all = agreeFinalCampus(report({ analyses: { [A]: { reference_band: band("stable") }, [B]: { reference_band: band("target") } } }), campus());
  assert.equal(all.state, "unavailable");
  // 범위로 갈린 단계(upper_code 다름)는 비교하지 않는다
  const range = agreeFinalCampus(report({ analyses: { [B]: { reference_band: band("target", { upper_code: "upward" }) } } }), campus());
  assert.equal(range.items[0].target_offerings.length, 2);
});

test("넓히기 없는 안정·의약 밖 와일드카드 안정은 뺀다, 카드를 더하지 않는다", () => {
  const c = campus();
  c.items[0].target_offerings.push(t(C, "stable"));
  c.wildcards.cards.push({ ...c.wildcards.cards[0], offering_id: C, band_code: "stable", band_label: "안정" });
  const v = agreeFinalCampus(report(), c);
  assert.deepEqual(v.items[0].target_offerings.map((x) => x.offering_id), [A, B]);
  assert.deepEqual(v.wildcards.cards.map((x) => x.offering_id), [W]);
});

test("전문가 ②: 옛 판은 다시 찾는 동안·실패해도 옛 카드 감춤, 읽기 전용은 감춤만", () => {
  assert.deepEqual(proCampusRefind({ ...campus({ rules: 5 }) }, { final: true, canEdit: true, enabled: true }), { refind: true, hideOld: true });
  assert.deepEqual(proCampusRefind({ ...campus({ rules: 5 }) }, { final: true, canEdit: false, enabled: true }), { refind: false, hideOld: true });
  assert.deepEqual(proCampusRefind(campus(), { final: true, canEdit: true, enabled: true }), { refind: false, hideOld: false });
  const p = read("src/app/pro/students/[studentId]/favorable/page.tsx");
  assert.match(p, /proCampusRefind\(rawCampus,/);
  assert.match(p, /agreeFinalCampus\(report, rawCampus\)/);
  assert.match(read("src/app/admissions/favorable/page.tsx"), /personalFinalCampus501\(report, agreeFinalCampus\(report, base\) \?\? campusUnavailable\(\)\)/);
  const ops = read("src/lib/report-ops.ts");
  assert.match(ops, /\(hit\.rules \?\? 0\) < CAMPUS_RULES/);
  assert.match(ops, /"final-v4-member-w1-501-r6-whole050", CAMPUS_RULES/);
});

test("첫 열기 비교 실패면 한 번만 다시 불러오고, 뺀 건수를 기록한다", () => {
  const r = read("src/app/admissions/favorable/campus-retry.tsx");
  assert.match(r, /sessionStorage\.getItem\(key\)\) return;/);
  assert.match(r, /setTimeout\(\(\) => router\.refresh\(\), 1500\)/);
  const p = read("src/app/admissions/favorable/page.tsx");
  assert.match(p, /campus\.reason === "comparison_unavailable" \? <CampusRetry k=\{`\$\{report\.report_id\}:\$\{report\.report_version\}`\} \/>/);
  assert.equal((p.match(/\{retry\}<CampusRecommendationPanel/g) ?? []).length, 2);
  assert.match(read("src/lib/final-campus-agreement.ts"), /\[jungsi-campus\] agree state=/);
});
