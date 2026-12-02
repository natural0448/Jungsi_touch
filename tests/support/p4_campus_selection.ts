// Owner server application layer. All inputs come from already authorized services.
type Fraction = { n: bigint; d: bigint };
type Percent = string;

export type ScopeBinding = {
  exam_id: string;
  pack_version: string;
  distribution_sha256: string;
  population_id: string;
  denominator: number;
  scenario: "central";
  score_axis: "korean_math_two_inquiry_standard_score_sum";
  tie_policy: "include_equal";
  guide_sha256: string;
  catalog_sha256: string;
  wildcard_sha256: string;
};

export type OfferingScope = {
  offering_id: string;
  campus_key: string;
  campus_name: string;
  department_id: string;
  ordinary: boolean;
  medical: boolean;
  wildcard: boolean;
};

type PublishedCampusMean = {
  campus_key: string;
  mean_top_percent_exact: Percent;
  included_department_count: number;
};

export type PublishedCampusMeans = {
  release_id: string;
  sha256: string;
  binding: ScopeBinding;
  metric_id: "ordinary_department_admission_mean_top_percent";
  rows: readonly PublishedCampusMean[];
};

type Campus = { name: string; mean: Fraction | null };
export type Baseline = {
  binding: ScopeBinding;
  release_id: string;
  sha256: string;
  campuses: ReadonlyMap<string, Campus>;
  offerings: ReadonlyMap<string, OfferingScope>;
};

const TARGET_ORDER = { target: 0, aspirational: 1, upward: 2 } as const;
type TargetCode = keyof typeof TARGET_ORDER;
type TargetOffering = { offering_id: string; department_name: string; judgment: TargetCode };

function isTargetCode(code: unknown): code is TargetCode {
  return typeof code === "string" && Object.hasOwn(TARGET_ORDER, code);
}

type AdvantageRow = {
  offering_id: string;
  department_name: string;
  eligible: boolean;
  auto_candidate_allowed: boolean;
  same_comparison_cohort: boolean;
  // Only the currently bound representative judgment for this offering/profile.
  central_judgment: string | null;
  advantage: { status: string; delta_pp: string } | null;
};

export type CampusRecommendation = {
  state: "ready" | "no_match" | "unavailable";
  reason: "basis_unavailable" | "comparison_unavailable" | null;
  lower_percent: string | null;
  upper_percent: string | null;
  eligible_campuses: number;
  items: {
    campus_key: string;
    campus_name: string;
    mean_top_percent: string;
    offering_id: string;
    department_name: string;
    advantage_delta_pp: string;
    target_offerings: TargetOffering[];
  }[];
};

const ZERO = { n: 0n, d: 1n };
const MAX = { n: 100n, d: 1n };
const whole = (n: number): Fraction => ({ n: BigInt(n), d: 1n });
const compare = (a: Fraction, b: Fraction) => a.n * b.d - b.n * a.d;
const sortFraction = (a: Fraction, b: Fraction) => compare(a, b) < 0n ? -1 : compare(a, b) > 0n ? 1 : 0;

function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

function fraction(n: bigint, d: bigint): Fraction {
  const factor = gcd(n, d);
  return { n: n / factor, d: d / factor };
}

function numeric(text: string): Fraction | null {
  if (typeof text !== "string" || text.length > 96) return null;
  if (/^-?\d+\/[1-9]\d*$/.test(text)) {
    const [n, d] = text.split("/");
    return fraction(BigInt(n), BigInt(d));
  }
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return null;
  const places = text.split(".")[1]?.length ?? 0;
  return fraction(BigInt(text.replace(".", "")), 10n ** BigInt(places));
}

function percent(text: Percent): Fraction | null {
  const n = numeric(text);
  return n && compare(n, ZERO) >= 0n && compare(n, MAX) <= 0n ? n : null;
}

const add = (a: Fraction, b: Fraction) => fraction(a.n * b.d + b.n * a.d, a.d * b.d);
function display(n: Fraction) {
  const scale = 10_000n;
  const rounded = (n.n * 2n * scale + n.d) / (2n * n.d);
  return (rounded / scale).toString() + "." + (rounded % scale).toString().padStart(4, "0");
}

const sha = (s: string) => /^[a-f0-9]{64}$/.test(s);
function validBinding(value: ScopeBinding) {
  return Boolean(value.exam_id && value.pack_version && value.population_id)
    && value.scenario === "central" && value.tie_policy === "include_equal"
    && value.score_axis === "korean_math_two_inquiry_standard_score_sum"
    && Number.isSafeInteger(value.denominator) && value.denominator > 0
    && [value.distribution_sha256, value.guide_sha256, value.catalog_sha256, value.wildcard_sha256].every(sha);
}
const keys = [
  "exam_id", "pack_version", "distribution_sha256", "population_id", "denominator",
  "scenario", "score_axis", "tie_policy", "guide_sha256", "catalog_sha256", "wildcard_sha256",
] as const;
const equalBinding = (a: ScopeBinding, b: ScopeBinding) => keys.every((key) => a[key] === b[key]);
const ordinary = (row: OfferingScope) => row.ordinary && !row.medical && !row.wildcard;

/** Reuse the fixed campus averages loaded from the authenticated release. */
export function prepareCampusBaseline(input: {
  binding: ScopeBinding;
  scope: readonly OfferingScope[];
  published_means: PublishedCampusMeans;
}): Baseline {
  const { binding, scope, published_means: means } = input;
  if (!means.release_id || !sha(means.sha256) || !validBinding(binding)
    || !equalBinding(means.binding, binding)
    || means.metric_id !== "ordinary_department_admission_mean_top_percent") {
    throw new Error("invalid campus admissions mean release binding");
  }

  const offerings = new Map<string, OfferingScope>();
  const campuses = new Map<string, Campus>();
  const ordinaryCampuses = new Set<string>();
  for (const row of scope) {
    if (!/^2027:\d+$/.test(row.offering_id) || offerings.has(row.offering_id)
      || !row.campus_key || !row.campus_name
      || (campuses.has(row.campus_key) && campuses.get(row.campus_key)?.name !== row.campus_name)) {
      throw new Error("invalid or duplicated campus scope");
    }
    offerings.set(row.offering_id, row);
    campuses.set(row.campus_key, { name: row.campus_name, mean: null });
    if (ordinary(row)) ordinaryCampuses.add(row.campus_key);
  }

  for (const row of means.rows) {
    const campus = campuses.get(row.campus_key);
    const mean = percent(row.mean_top_percent_exact);
    if (!campus || campus.mean !== null || !ordinaryCampuses.has(row.campus_key) || mean === null
      || !Number.isSafeInteger(row.included_department_count) || row.included_department_count < 1) {
      throw new Error("invalid or duplicated campus admissions mean");
    }
    campus.mean = mean;
  }
  return { binding, release_id: means.release_id, sha256: means.sha256, campuses, offerings };
}

function windowFor(p: Fraction): [Fraction, Fraction] {
  if (compare(p, whole(4)) <= 0n) {
    const lower = add(p, whole(-2));
    return [compare(lower, ZERO) < 0n ? ZERO : lower, add(p, whole(4))];
  }
  if (compare(p, whole(20)) <= 0n) return [fraction(p.n, 2n * p.d), fraction(2n * p.n, p.d)];
  const upper = add(p, whole(20));
  return [add(p, whole(-10)), compare(upper, MAX) > 0n ? MAX : upper];
}

const lex = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const empty = (reason: "basis_unavailable" | "comparison_unavailable"): CampusRecommendation => ({
  state: "unavailable", reason, lower_percent: null, upper_percent: null, eligible_campuses: 0, items: [],
});

/** Request-time selection before existing candidates pagination or projection. */
export function buildCampusRecommendations(input: {
  active_binding: ScopeBinding;
  active_campus_release_id: string | null;
  active_campus_release_sha256: string | null;
  active_judgment_sha256: string;
  comparisons_judgment_sha256: string;
  student: { binding: ScopeBinding; top_percent_exact: Percent } | null;
  baseline: Baseline | null;
  comparisons_complete: boolean;
  comparisons: readonly AdvantageRow[];
}): CampusRecommendation {
  const { student, baseline, active_binding: active } = input;
  if (!student || !baseline || !validBinding(active)
    || baseline.release_id !== input.active_campus_release_id
    || baseline.sha256 !== input.active_campus_release_sha256
    || !equalBinding(baseline.binding, active) || !equalBinding(student.binding, active)) return empty("basis_unavailable");
  const p = percent(student.top_percent_exact);
  if (!p) return empty("basis_unavailable");
  const [lower, upper] = windowFor(p);
  const eligible = new Map<string, { name: string; mean: Fraction }>();
  let hasPublishedMean = false;
  for (const [key, campus] of baseline.campuses) {
    if (!campus.mean) continue;
    hasPublishedMean = true;
    if (compare(lower, campus.mean) <= 0n && compare(campus.mean, upper) <= 0n) {
      eligible.set(key, { name: campus.name, mean: campus.mean });
    }
  }
  if (!hasPublishedMean) return empty("basis_unavailable");
  if (eligible.size > 0 && (!input.comparisons_complete || !sha(input.active_judgment_sha256)
    || input.active_judgment_sha256 !== input.comparisons_judgment_sha256)) return empty("comparison_unavailable");

  const best = new Map<string, { row: AdvantageRow; delta: Fraction }>();
  const targets = new Map<string, TargetOffering[]>();
  const seen = new Set<string>();
  for (const row of input.comparisons) {
    const scope = baseline.offerings.get(row.offering_id);
    if (!scope || !ordinary(scope) || !eligible.has(scope.campus_key)) continue;
    if (seen.has(row.offering_id)) return empty("comparison_unavailable");
    seen.add(row.offering_id);
    if (!row.eligible || !row.auto_candidate_allowed) continue;

    const key = scope.campus_key;
    if (isTargetCode(row.central_judgment)) {
      const offerings = targets.get(key) ?? [];
      offerings.push({
        offering_id: row.offering_id,
        department_name: row.department_name,
        judgment: row.central_judgment,
      });
      targets.set(key, offerings);
    }

    if (!row.same_comparison_cohort || row.advantage?.status !== "favorable") continue;
    const delta = numeric(row.advantage.delta_pp);
    if (!delta || compare(delta, ZERO) <= 0n || compare(delta, MAX) > 0n) continue;
    const held = best.get(key);
    if (!held || compare(delta, held.delta) > 0n
      || (compare(delta, held.delta) === 0n && lex(row.offering_id, held.row.offering_id) < 0)) {
      best.set(key, { row, delta });
    }
  }
  const items = [...best.entries()].filter(([key]) => targets.has(key)).sort(([a, x], [b, y]) =>
    sortFraction(y.delta, x.delta) || lex(a, b)).map(([key, candidate]) => {
    const campus = eligible.get(key)!;
    return {
      campus_key: key, campus_name: campus.name, mean_top_percent: display(campus.mean),
      offering_id: candidate.row.offering_id, department_name: candidate.row.department_name,
      advantage_delta_pp: display(candidate.delta),
      target_offerings: targets.get(key)!.sort((a, b) =>
        TARGET_ORDER[a.judgment] - TARGET_ORDER[b.judgment] || lex(a.offering_id, b.offering_id)),
    };
  });
  return {
    state: items.length ? "ready" : "no_match", reason: null, lower_percent: display(lower),
    upper_percent: display(upper), eligible_campuses: eligible.size, items,
  };
}
