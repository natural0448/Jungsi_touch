import type { HistoricalRefDto, ReferencePointDto } from "./reference-display";
import type { YearCutoffDto, YearCutoffRefDto, CandidatesDto, OverallAnalysisDto, ReferenceBandDto, ReportDto } from "./dto";

/*
  리포트를 읽기만 하는 작은 판단들. 서버 전용 report-ops 와 브라우저 화면(전문가용 인쇄 print-sheet 등)이 함께 쓴다.
  여기에는 서버 전용 모듈(@/lib/api·server-only·next/headers)을 import 하지 않는다 — 브라우저 묶음에 끌려 들어가면
  운영 빌드(next build)가 실패한다(2026-11-22 ship54). tests/client-boundary.test.mjs 가 지킨다.
*/

/** 담은 모집단위 번호(report.shortlist 의 selected). 이름(offering.read)이 없어도 담기 표시는 이것으로 그린다 */
export function pickedIds(report: ReportDto | null): Set<string> {
  return new Set(Object.entries(report?.shortlist ?? {}).filter(([, e]) => e.selected).map(([id]) => id));
}

/**
 * 수능 가채점 원점수 리포트(2026-11-23 전환, 서버 provisional_estimate)인가. 가채점은 university.analyze(4페이지 상세)를
 * 아직 계산하지 않는다(provisional_stage_unavailable) — 화면은 이 요청을 보내지 않는다.
 * candidates.build 는 보낸다(dep_r22): 판정 Secret 이 있으면 응답에만 학교별 가채점 7단계(source g 참고 묶음)가 실린다.
 * (lib/provisional-report 의 isProvisionalReport 와 같은 판단)
 */
export function provisionalOnly(r: ReportDto | null | undefined): boolean {
  return !!r?.overall && (r.overall.score_basis === "provisional_estimate" || r.overall.input_kind === "provisional_raw");
}
/** 수능 실채점 리포트(성적표 표준점수, 서버 score_basis actual_csat). 12-14 전환 뒤 */
export function csatFinalOnly(r: ReportDto | null | undefined): boolean {
  return !!r?.overall && r.overall.score_basis === "actual_csat";
}
/**
 * 학교별 수능 판정 화면(7단계·내 환산점수·대학 안 위치·유불리·필터·담은 학교 표)을 쓰는 리포트 — 가채점과 실채점.
 * 성적 표시(과목표·범위·위치 그래프)는 provisionalOnly 로 따로 가른다(실채점은 9월과 같은 표준점수 화면)
 */
export function csatJudged(r: ReportDto | null | undefined): boolean {
  return provisionalOnly(r) || csatFinalOnly(r);
}

/*
  가채점 4페이지 판정 결과가 '덜 찬' 것인지(2026-11-23 대표님 지적: 첫 요청에서 유불리가 빠짐).
  서버(dep_r30·r31)는 곡선·총점 분포를 시간 한도 안에서만 읽고, 못 읽은 것은 뒤에서 계속 읽어 다음 요청에 쓴다.
  그래서 첫 요청 결과에는 위치(school_rank)·유불리(school_gain)가 빠질 수 있다. 이런 결과는 화면이 오래 기억하지 않는다.
  - 환산점수는 있는데 위치가 없는 행이 있다(곡선을 못 읽었거나, 구간형이라 원래 없음)
  - 위치가 있는 행은 있는데 유불리가 있는 행이 하나도 없다(총점 분포를 못 읽음)
*/
export function csatBandsIncomplete(bands: Record<string, ReferenceBandDto> | null | undefined): boolean {
  const all = Object.values(bands ?? {});
  // 2026-11-26 무료 공개 응답은 위치·유불리 숫자 대신 구간(rank_bucket)·방향(gain_tone)만 온다. 같은 규칙을 그 칸으로 본다
  // (숫자가 없다고 덜 찬 결과로 보면 30초마다 다시 요청하게 된다)
  const rank = (b: ReferenceBandDto) => b.school_rank ?? (typeof b.rank_bucket === "number" ? b.rank_bucket : undefined);
  const gain = (b: ReferenceBandDto) => b.school_gain ?? b.gain_tone;
  if (all.some((b) => b?.school_score && rank(b) === undefined)) return true;
  return all.some((b) => b && rank(b) !== undefined) && !all.some((b) => b && gain(b) !== undefined);
}
/** 덜 찬 결과를 기억하는 시간 */
export const CSAT_INCOMPLETE_TTL_MS = 30_000;

/*
  환산 유불리 방향(가채점). 범위가 0 을 사이에 두면(한 끝 −0.1 이하, 다른 끝 +0.1 이상) 'split' — 화면은 '가채점에 따라 갈림'.
  2026-11-23 대표님 결정: 가야대 간호학과 −12.87~+4.09 가 가운데 값으로 '불리'로 보이던 것.
*/
export type CsatGainTone = "up" | "down" | "even" | "split";
export function csatGainTone(central: string | null | undefined, low: string, high: string): CsatGainTone | null {
  const lo = Math.min(Number(low), Number(high));
  const hi = Math.max(Number(low), Number(high));
  const mid = central != null ? Number(central) : (lo + hi) / 2;
  if (!Number.isFinite(mid)) return null;
  if (Number.isFinite(lo) && Number.isFinite(hi) && lo <= -0.1 && hi >= 0.1) return "split";
  return Math.abs(mid) < 0.1 ? "even" : mid > 0 ? "up" : "down";
}

/* 2026-11-24 담당자 v3: 서버 candidates.csat_withheld → 리포트 전체 분석의 provisional_school_display(개인용·전문가용 같이 쓴다) */
type SchoolDisplay = NonNullable<OverallAnalysisDto["provisional_school_display"]>;
/** 2026-11-24 담당자 v3: 서버가 7단계를 내지 않은 모집단위(candidates.csat_withheld) → 모집단위별 가운데 환산점수·사유 */
/** 2026-12-13 서버 dep_r105: 판정 응답의 연도별 합격선 누적 백분위를 모양 확인 뒤 꺼낸다 */
export function yearCutoffsOf(c: CandidatesDto | null | undefined, id: string): YearCutoffDto[] | undefined {
  const v = c?.csat_year_cutoffs?.[id];
  if (!Array.isArray(v)) return undefined;
  const ok = v.filter((x) => !!x && typeof x.academic_year === "number" && typeof x.published_metric === "string" && typeof x.cutoff_top_percent === "string" && typeof x.observation_id === "string");
  return ok.length ? ok : undefined;
}

/** 2026-12-15 회신26 답신(서버 dep_r126): 참고 모형 추정을 모양 확인 뒤 꺼낸다. 표시 전용(계산 함수는 year_cutoffs 만 읽는다) */
export function yearCutoffRefsOf(c: CandidatesDto | null | undefined, id: string): YearCutoffRefDto[] | undefined {
  const v = c?.csat_year_cutoff_references?.[id];
  if (!Array.isArray(v)) return undefined;
  const ok = v.filter((x) => !!x && typeof x.academic_year === "number" && typeof x.published_metric === "string" && x.published_metric.trim() !== ""
    && typeof x.reference_top_percent === "string" && /^(?:[0-9]{1,2}(?:\.[0-9]{1,12})?|100(?:\.0{1,12})?)$/.test(x.reference_top_percent)
    && typeof x.observation_id === "string" && (x.label === "참고 모형 추정" || x.label === "지정 과목 독립 추정") && (x.published_value == null || typeof x.published_value === "string"));
  return ok.length ? ok : undefined;
}
/** 판정 행에 연도별 합격선 누적 백분위와 참고 모형 추정을 함께 옮겨 담는다(둘 다 없으면 그대로) */
export function withYearCuts<T extends object>(b: T, c: CandidatesDto | null | undefined, id: string): T {
  const cuts = yearCutoffsOf(c, id), refs = yearCutoffRefsOf(c, id);
  return cuts || refs ? { ...b, ...(cuts ? { year_cutoffs: cuts } : {}), ...(refs ? { year_cutoff_refs: refs } : {}) } : b;
}

/**
 * 2026-12-17 서버 dep_r164: 보류 줄 참고 총점(부산대 의예·치의예). 모양이 다르면 undefined.
 * 비교축 보류는 그대로, 판정·추천에는 쓰지 않는다
 */
export function recordSupplementOf(v: unknown): { scope: "score_only"; component: string; assumed: string; total: string } | undefined {
  const x = v as { scope?: unknown; component?: unknown; assumed?: unknown; total?: unknown } | null | undefined;
  const ok = (t: unknown): t is string => typeof t === "string" && /^[0-9]{1,5}(?:\.[0-9]{1,2})?$/.test(t);
  if (!x || typeof x !== "object" || x.scope !== "score_only" || typeof x.component !== "string" || !x.component.trim()) return undefined;
  if (!ok(x.assumed) || !ok(x.total) || Number(x.assumed) > Number(x.total)) return undefined;
  return { scope: "score_only", component: x.component.trim(), assumed: x.assumed, total: x.total };
}

export function schoolDisplayOf(c: CandidatesDto | null | undefined): SchoolDisplay {
  const out: SchoolDisplay = {};
  for (const x of c?.csat_withheld ?? []) {
    if (!x || typeof x.offering_id !== "string") continue;
    // 모르는 사유는 건너뛴다(그 행은 판정 준비 중으로 보인다). 2026-12-17 서버 dep_r146: 학생부 정량 반영 행은 school_record_input_required
    if (x.reason !== "comparison_axis_unverified" && x.reason !== "non_csat_components_missing" && x.reason !== "final_cutoffs_pending" && x.reason !== "school_record_input_required") continue;
    const scoreKind = x.score_kind === "csat_component" ? "csat_component" : "university_score";
    const score = typeof x.central_score === "string" ? x.central_score : null;
    const rank = x.central_rank;
    const verifiedRank = score !== null && x.reason !== "final_cutoffs_pending" && x.reason !== "school_record_input_required" && rank?.basis === scoreKind
      && typeof rank.top_percent === "string" && /^(?:[0-9]{1,2}(?:\.[0-9]{1,12})?|100(?:\.0{1,12})?|<0\.01)$/.test(rank.top_percent)
      ? rank : undefined;
    const point = referencePointOf(x.reference_point), hist = historicalRefsOf(x.historical_refs);
    const cuts = yearCutoffsOf(c, x.offering_id), refs = yearCutoffRefsOf(c, x.offering_id);
    // 2026-12-17 서버 dep_r164: 부산대 의예·치의예 보류 줄 참고 총점(표시 전용)
    const sup = recordSupplementOf(x.record_supplement);
    out[x.offering_id] = { ...(sup ? { record_supplement: sup } : {}), ...(refs ? { year_cutoff_refs: refs } : {}), reason: x.reason, score_kind: scoreKind, central_score: score, ...(verifiedRank ? { central_rank: verifiedRank } : {}), ...(point ? { reference_point: point } : {}), ...(hist ? { historical_refs: hist } : {}), ...(cuts ? { year_cutoffs: cuts } : {}) };
  }
  // 2026-12-26 하태성 님 결정: 내 점수를 계산하지 못한 행(반영 과목 불일치·지원 조건 미충족 등)도 지난 합격선 위치는 보인다. 판정 행은 withYearCuts 가 옮긴다
  const banded = new Set((c?.reference_university_groups ?? []).flatMap((g) => (g.offerings ?? []).filter((it) => it.reference_band).map((it) => it.offering?.offering_id)));
  for (const id of new Set([...Object.keys(c?.csat_year_cutoffs ?? {}), ...Object.keys(c?.csat_year_cutoff_references ?? {})])) {
    if (out[id] || banded.has(id)) continue;
    const cuts = yearCutoffsOf(c, id), refs = yearCutoffRefsOf(c, id);
    if (cuts || refs) out[id] = { reason: "years_only", score_kind: "university_score", central_score: null, ...(cuts ? { year_cutoffs: cuts } : {}), ...(refs ? { year_cutoff_refs: refs } : {}) };
  }
  return out;
}
/** 서버가 판단을 마친 행이 있는가. 지난 합격선 위치만 담은 행(years_only)은 판단이 아니라 세지 않는다 */
export const hasJudgedDisplay = (d: SchoolDisplay | null | undefined): boolean => Object.values(d ?? {}).some((x) => x.reason !== "years_only");
/** 리포트 전체 분석(overall)에 보류 표시를 더한 사본. 더할 것이 없으면 그대로 */
export function withSchoolDisplay<T extends OverallAnalysisDto | null | undefined>(a: T, d: SchoolDisplay | null | undefined): T {
  if (!a || !d || Object.keys(d).length === 0) return a;
  return { ...a, provisional_school_display: { ...(a.provisional_school_display ?? {}), ...d } };
}

/* 2026-12-08 회신59 후속(서버 v3ah): csat_withheld·판정 행의 2027 수능 기준점·과거 공식 입결 모양 확인(lib/reference-display.ts 설명) */
const NUM = /^\d{1,5}(?:\.\d{1,6})?$/;
const PCT = /^(?:\d{1,3}\.\d{2,4}|<0\.01)$/;
const refObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export function referencePointOf(v: unknown): ReferencePointDto | undefined {
  if (!refObj(v) || typeof v.score !== "string" || !NUM.test(v.score) || typeof v.label !== "string") return undefined;
  const compare = v.compare === "above" || v.compare === "equal" || v.compare === "below" || v.compare === "within" ? v.compare : null;
  const high = typeof v.score_high === "string" && NUM.test(v.score_high) ? v.score_high : undefined;
  return {
    label: v.label,
    ...(v.basis === "coincide" || v.basis === "past_cut" ? { basis: v.basis } : {}),
    score: v.score,
    ...(high ? { score_high: high } : {}),
    compare: compare === "within" && !high ? null : compare,
    ...(typeof v.top_percent === "string" && PCT.test(v.top_percent) ? { top_percent: v.top_percent } : {}),
    ...(high && typeof v.top_percent_high === "string" && PCT.test(v.top_percent_high) ? { top_percent_high: v.top_percent_high } : {}),
    ...(v.pct_basis === "inclusive" || v.pct_basis === "strict" ? { pct_basis: v.pct_basis } : {}),
    source_year: typeof v.source_year === "number" ? v.source_year : 2026,
    source_cut50: typeof v.source_cut50 === "string" && NUM.test(v.source_cut50) ? v.source_cut50 : null,
    source_cut70: typeof v.source_cut70 === "string" && NUM.test(v.source_cut70) ? v.source_cut70 : null,
    ...(typeof v.note === "string" && /^[a-z0-9_]{1,40}$/.test(v.note) ? { note: v.note } : {}),
  };
}
export function historicalRefsOf(v: unknown): HistoricalRefDto[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: HistoricalRefDto[] = [];
  for (const h of v) {
    if (!refObj(h) || typeof h.year !== "number" || typeof h.score !== "string" || !NUM.test(h.score) || typeof h.statistic !== "string") continue;
    out.push({
      year: h.year,
      statistic: h.statistic,
      score: h.score,
      top_percent: typeof h.top_percent === "string" && PCT.test(h.top_percent) ? h.top_percent : null,
      kind: h.kind === "conditional" ? "conditional" : "reference",
      cohort: typeof h.cohort === "string" ? h.cohort : null,
      source: typeof h.source === "string" ? h.source : "university_published",
    });
  }
  return out.length ? out : undefined;
}
