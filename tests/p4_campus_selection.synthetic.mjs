import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCampusRecommendations, prepareCampusBaseline } from "../supabase/functions/_shared/jungsi/application/p4_campus_selection.ts";

const hash = (digit) => digit.repeat(64);
const binding = {
  exam_id: "synthetic-2027", pack_version: "fixture", population_id: "fixture",
  distribution_sha256: hash("1"), guide_sha256: hash("2"), catalog_sha256: hash("3"),
  wildcard_sha256: hash("4"), denominator: 100, scenario: "central",
  score_axis: "korean_math_two_inquiry_standard_score_sum", tie_policy: "include_equal",
};
const scopeRow = (id, campus, flags = {}) => ({
  offering_id: id, campus_key: campus, campus_name: campus, department_id: id,
  ordinary: true, medical: false, wildcard: false, ...flags,
});
const mean = (key, value) => ({
  campus_key: key, mean_top_percent_exact: value, included_department_count: 5,
});
const means = (rows, fields = {}) => ({
  release_id: "fixture-means", sha256: hash("5"), binding,
  metric_id: "ordinary_department_admission_mean_top_percent", rows, ...fields,
});
const a = scopeRow("2027:9000001", "A/서울");
const a2 = scopeRow("2027:9000002", "A/서울");
const b = scopeRow("2027:9000003", "A/세종");
const c = scopeRow("2027:9000004", "B");
const med = scopeRow("2027:9000005", "A/서울", { medical: true });
const wild = scopeRow("2027:9000006", "A/세종", { wildcard: true });
const d = scopeRow("2027:9000007", "C");
const e = scopeRow("2027:9000008", "D");
const data = [mean(a.campus_key, "5"), mean(b.campus_key, "20"), mean(c.campus_key, "21"), mean(d.campus_key, "12")];
const scope = [a, a2, b, c, med, wild, d, e];
const prepare = (rows = data, fields = {}) => prepareCampusBaseline({ binding, scope, published_means: means(rows, fields) });
const comp = (row, delta, central_judgment = "target", more = {}) => ({
  offering_id: row.offering_id, department_name: row.offering_id, eligible: true,
  auto_candidate_allowed: true, same_comparison_cohort: true, central_judgment,
  advantage: delta === null ? null : { status: "favorable", delta_pp: delta }, ...more,
});
function build(comparisons, overrides = {}) {
  return buildCampusRecommendations({
    active_binding: binding, active_campus_release_id: "fixture-means", active_campus_release_sha256: hash("5"),
    active_judgment_sha256: hash("6"), comparisons_judgment_sha256: hash("6"),
    baseline: prepare(), student: { binding, top_percent_exact: "10" },
    comparisons_complete: true, comparisons, ...overrides,
  });
}

test("published campus mean fixes the band and splits campuses of the same university", () => {
  const r = build([comp(a, "3", "aspirational"), comp(b, "1"), comp(c, "20"), comp(e, "40")]);
  assert.deepEqual([r.lower_percent, r.upper_percent], ["5.0000", "20.0000"]);
  assert.deepEqual(r.items.map((x) => [x.campus_key, x.mean_top_percent]), [["A/서울","5.0000"], ["A/세종","20.0000"]]);
});

test("sort by conversion gain and display only actual central target codes", () => {
  const r = build([comp(a, "3", "stable"), comp(a2, null, "aspirational"), comp(b, "1", "target"), comp(d, "4", "outside")]);
  assert.deepEqual(r.items.map((x) => [x.offering_id, x.target_offerings.map((y) => y.offering_id)]),
    [[a.offering_id, [a2.offering_id]], [b.offering_id, [b.offering_id]]]);
});

test("keeps all target stages and orders them within a campus", () => {
  const upward = scopeRow("2027:9000009", a.campus_key);
  const baseline = prepareCampusBaseline({ binding, scope: [...scope, upward], published_means: means(data) });
  const r = build([comp(upward, "1", "upward"), comp(a2, "2", "aspirational"), comp(a, "3")], { baseline });
  assert.deepEqual(r.items[0].target_offerings.map((x) => x.judgment), ["target","aspirational","upward"]);
});

test("fixed 4% window and inclusive 20% cutoff, then clipped expanded window", () => {
  const cases = [
    ["1","0.0000","5.0000"], ["4","2.0000","8.0000"], ["4.1","2.0500","8.2000"],
    ["20","10.0000","40.0000"], ["20.1","10.1000","40.1000"], ["90","80.0000","100.0000"],
  ];
  for (const [top_percent_exact, lower, upper] of cases) {
    const r = build([], { student: { binding, top_percent_exact } });
    assert.deepEqual([r.lower_percent, r.upper_percent], [lower, upper]);
  }
});

test("eligibility and auto-candidate flags apply before ranking", () => {
  const r = build([comp(a, "5", "target", { eligible: false }), comp(a2, "9", "upward", { auto_candidate_allowed: false }), comp(b, "1")]);
  assert.deepEqual(r.items.map((x) => x.offering_id), [b.offering_id]);
});

test("medical and wildcard candidates affect neither targets nor ranking", () => {
  const r = build([comp(a, "2"), comp(med, "99"), comp(wild, "99"), comp(b, "1")]);
  assert.deepEqual(r.items.map((x) => [x.offering_id, x.target_offerings.map((o) => o.offering_id)]),
    [[a.offering_id, [a.offering_id]], [b.offering_id, [b.offering_id]]]);
});

test("noncentral and coarse category rows cannot qualify as target offerings", () => {
  const r = build([comp(a, "9", null), comp(b, "4", "core"), comp(d, "3", "challenge")]);
  assert.equal(r.state, "no_match");
});

test("skip conversion gains with incompatible cohort, neutral value or invalid exact value", () => {
  const r = build([comp(a, "9", "target", { same_comparison_cohort: false }), comp(a2, "0"), comp(b, "NaN"), comp(d, "1")]);
  assert.deepEqual(r.items.map((x) => x.offering_id), [d.offering_id]);
});

test("exact rational sort happens before display rounding", () => {
  const r = build([comp(b, "1/3"), comp(a, "33334/100000")]);
  assert.deepEqual(r.items.map((x) => x.offering_id), [a.offering_id,b.offering_id]);
  assert.deepEqual(r.items.map((x) => x.advantage_delta_pp), ["0.3333","0.3333"]);
});

test("data release or student comparison basis mismatch makes the list unavailable", () => {
  for (const override of [
    { active_campus_release_id: "stale" },
    { active_campus_release_sha256: hash("7") },
    { student: { binding: { ...binding, denominator: 99 }, top_percent_exact: "10" } },
    { baseline: prepare([]) },
  ]) {
    assert.equal(build([comp(a, "3")], override).reason, "basis_unavailable");
  }
});

test("partial scan, wrong judgment SHA and duplicate PK do not produce rankings", () => {
  for (const override of [{ comparisons_complete: false }, { comparisons_judgment_sha256: hash("8") }]) {
    assert.equal(build([comp(a, "3")], override).reason, "comparison_unavailable");
  }
  assert.equal(build([comp(a, "3"), comp(a, "5")]).reason, "comparison_unavailable");
});

test("reject malformed, duplicate and unrelated fixed campus averages", () => {
  for (const rows of [[data[0],data[0]], [mean("missing","10")], [mean(a.campus_key,"-1")], [mean(a.campus_key,"101")]]) {
    assert.throws(() => prepare(rows), /campus admissions mean/);
  }
  assert.throws(() => prepare(data, { binding: { ...binding, tie_policy: "exclude_equal" } }), /release binding/);
});
