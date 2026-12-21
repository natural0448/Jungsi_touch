// 2026-12-19 담당자 충북26 '가'안(서버 dep_r186·판정판 eq15): 개신 일반 카드에 26행 덧붙임(p3_members)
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
const { currentCampusRecommendation, verifiedMember } = await import("../src/lib/p4-campus-recommendation.dto.ts");
const { agreeFinalCampus } = await import("../src/lib/final-campus-agreement.ts");
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const KEY = "155|충북|개신", MAIN = "2027:1000001402", AI = "2027:1000001377";
const M1 = "2027:1000001415", M2 = "2027:1000001391", M3 = "2027:1000001380";
const t = (id, judgment) => ({ offering_id: id, judgment, department_name: "학과" });
const m = (id, judgment, o = {}) => ({ ...t(id, judgment), p3_member: "cbnu26-20261219", p3_parent: KEY, ...o });
const card = (o = {}) => ({ campus_key: KEY, campus_name: "충북대학교 개신", mean_top_percent: "12", offering_id: MAIN, department_name: "학과", advantage_delta_pp: "1", scope: "general", target_offerings: [t(MAIN, "target"), t(AI, "aspirational")], ...o });
const campus = (o = {}) => ({
  state: "ready", reason: null, lower_percent: "10", upper_percent: "16", eligible_campuses: 3, rules: 8,
  items: [card()],
  p3_members: [{ campus_key: KEY, scope: "general", items: [m(M1, "target"), m(M2, "downward"), m(M3, "stable")] }],
  ...o,
});
const band = (code, o = {}) => ({ basis: "reference_threshold", code, ...o });
const report = (bands = {}) => ({ report_id: "r", profile_id: "p", report_version: 3, overall: { score_basis: "actual_csat" },
  candidates: { reference_university_groups: [{ offerings: Object.entries(bands).map(([id, b]) => ({ offering: { offering_id: id }, reference_band: b })) }] }, analyses: {} });

test("실채점 개인용만 덧붙인다 — 원래 학과 뒤에, 이미 있는 학과·검증 못 한 행은 빼고", () => {
  const v = currentCampusRecommendation(campus(), true);
  assert.equal(v.state, "ready");
  assert.deepEqual(v.items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI, M1, M2, M3]);
  // 개인용 실채점이 아니면 붙이지 않는다(전문가용·가채점)
  assert.deepEqual(currentCampusRecommendation(campus(), false).items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI]);
  // 26 밖 번호·다른 부모·표시 없음·이상한 단계는 버리고 추천 전체는 살린다
  const bad = campus({ p3_members: [{ campus_key: KEY, scope: "general", items: [m("2027:1000009999", "stable"), m(M1, "stable", { p3_parent: "x" }), t(M2, "downward"), m(M3, "challenge"), m(MAIN, "target")] }] });
  const b = currentCampusRecommendation(bad, true);
  assert.equal(b.state, "ready");
  assert.deepEqual(b.items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI]);
});

test("같은 campus_key·scope 카드가 정확히 하나일 때만", () => {
  const none = currentCampusRecommendation(campus({ items: [card({ campus_key: "다른" })] }), true);
  assert.equal(none.items[0].target_offerings.length, 2);
  const medical = currentCampusRecommendation(campus({ items: [card({ scope: "medical" })] }), true);
  assert.equal(medical.items[0].target_offerings.length, 2);
  const two = currentCampusRecommendation(campus({ items: [card(), card()] }), true);
  assert.equal(two.items[0].target_offerings.length, 2);
  assert.equal(two.items[1].target_offerings.length, 2);
});

test("덧붙임 행이 원래 target_offerings 안에 섞여 오면 개인용 실채점에서만 검증, 아니면 추천 전체 불러오지 못함", () => {
  const inline = { ...campus({ p3_members: undefined }), items: [card({ target_offerings: [t(MAIN, "target"), m(M1, "downward")] })] };
  assert.equal(currentCampusRecommendation(inline, true).state, "ready");
  assert.equal(currentCampusRecommendation(inline, false).state, "unavailable");
  // 표시 없는 하향·넓힘 없는 안정은 예전처럼 거절
  assert.equal(currentCampusRecommendation({ ...inline, items: [card({ target_offerings: [t(MAIN, "target"), t(M1, "downward")] })] }, true).state, "unavailable");
  assert.equal(verifiedMember(m(M1, "downward"), card({ offering_id: M2 })), false); // 카드 대표가 26 안이면 아님
});

test("3페이지 단계가 다르면 빼고(목록 밖은 남김), 덧붙임 행만 남은 카드는 세우지 않는다", () => {
  const base = currentCampusRecommendation(campus(), true);
  const ok = agreeFinalCampus(report({ [MAIN]: band("target"), [M1]: band("target"), [M2]: band("downward"), [M3]: band("stable") }), base);
  assert.deepEqual(ok.items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI, M1, M2, M3]);
  // 단계 다름·보류·두 단계 → 그 행만 뺌
  const r2 = agreeFinalCampus(report({ [M1]: band("stable"), [M2]: band("downward", { held: true }), [M3]: band("stable", { upper_code: "target" }) }), base);
  assert.deepEqual(r2.items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI]);
  // 3페이지 목록에 없는 행은 그대로(목록이 일부만 올 수 있다)
  const r3 = agreeFinalCampus(report({}), base);
  assert.deepEqual(r3.items[0].target_offerings.map((x) => x.offering_id), [MAIN, AI, M1, M2, M3]);
  // 원래 학과가 모두 빠지면(단계 불일치) 카드째 뺀다
  const r4 = agreeFinalCampus(report({ [MAIN]: band("upward"), [AI]: band("target"), [M1]: band("target") }), base);
  assert.equal(r4.items.length, 0);
});

test("화면: 카드 배지는 원래 학과로, 안내 한 줄, 개인용 실채점만 넘김, 캐시 키 새로", () => {
  const panel = read("src/app/admissions/favorable/campus-recommendation-panel.tsx");
  assert.match(panel, /<CsatBadge band=\{main\.bestBand\}/);
  assert.match(panel, /downward: "하향"/);
  assert.match(panel, /충북대 개신은 지원 조건을 충족한 일부 학과의 안정·하향 판정도 함께 보입니다\./);
  assert.match(read("src/app/admissions/favorable/page.tsx"), /currentCampusRecommendation\(report\.candidates\?\.campus_recommendation, csatFinalOnly\(report\)\)/);
  assert.match(read("src/lib/report-ops.ts"), /"final-v4-member-w1-501-r6-whole050"/);
  assert.match(read("src/lib/personal-quota.server.ts"), /target_offerings\.some\(t=>!t\.p3_member\)/);
});

test("전문가용 실채점도 개인용과 같게(dep_pro_r148): 덧붙임 행 합치기·W1 501 이중 차단", () => {
  const pro = read("src/app/pro/students/[studentId]/favorable/page.tsx");
  assert.match(pro, /currentCampusRecommendation\(report\.candidates\?\.campus_recommendation, true\)/);
  assert.match(pro, /await personalFinalCampus501\(report, agreed\)/);
});
