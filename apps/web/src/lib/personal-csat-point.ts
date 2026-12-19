import type { ReferenceBandDto } from "./dto";

type Score = { central: string | null; low: string; high: string };
type Rank = NonNullable<ReferenceBandDto["school_rank"]>;

/** Retain the central value of a comparison while keeping its existing component type. */
export function personalCsatScore<T extends Score>(value: T | null | undefined): T | null {
  if (!value) return null;
  const { central } = value;
  if (typeof central !== "string" || !/^[+-]?\d+(?:\.\d+)?$/.test(central) || !Number.isFinite(Number(central))) return null;
  return { ...value, central, low: central, high: central };
}

function personalCsatRank(value: Rank | undefined): Rank | undefined {
  const central = value?.central;
  if (typeof central !== "string" || !/^(?:\d{1,2}(?:\.\d+)?|100(?:\.0+)?|<0\.01)$/.test(central)) return undefined;
  return { central, best: central, worst: central, ...(value?.scope === "national" ? { scope: "national" as const } : {}) };
}

/** Only the producer's central verdict can be displayed or selected as a single category. */
export function personalCsatPoint(band: ReferenceBandDto | null | undefined): ReferenceBandDto | null {
  if (!band) return null;
  const { edgeView: _edgeView, final_display_edge: _edge, upper_code, upper_label: _upperLabel, range_codes: _rangeCodes, position, school_score, school_rank, school_gain, gain_tone, rank_bucket, position_share, ...rest } = band;
  // 서버(jungsi-api v332~)는 범위로만 정해진 행에 judgment_basis "interval" 을 싣고, 가운데로 확정된 행에는 칸을 싣지 않는다
  // (3페이지 응답 크기 상한 때문에 2026-11-24 화면팀). upper_code 가 있으면 범위 판정이다
  const central = band.source === "g" && !band.held && upper_code == null && band.judgment_basis !== "interval";
  return {
    ...rest,
    held: !central,
    school_score: personalCsatScore(school_score) ?? undefined,
    school_rank: central ? personalCsatRank(school_rank) : undefined,
    school_gain: central ? personalCsatScore(school_gain) ?? undefined : undefined,
    position: central ? position : undefined,
    // 무료 공개 응답의 대체 칸도 가운데로 확정된 행에서만 쓴다(숫자 칸과 같은 규칙)
    gain_tone: central ? gain_tone : undefined,
    rank_bucket: central ? rank_bucket : undefined,
    position_share: central ? position_share : undefined,
  };
}

/* 2026-12-18 담당자 회신 D안(서버 dep_r169 final_display_edge): 개인 실채점 4·5페이지 표시 전용.
 * 한 단계 판정인데 위치·유불리 central 이 없으면 위치는 school_rank.worst, 유불리는 school_gain.low 를 한 값으로 '보수 추정'.
 * 원래 school_rank·school_gain 은 서버 값 그대로 두고 edgeView 만 더한다. 선택·추천 경로는 personalCsatPoint 그대로 */
function decimalEdge(x: unknown, signed = false): x is string {
  return typeof x === "string" && (signed ? /^[+-]?\d{1,3}(?:\.\d+)?$/ : /^\d{1,3}(?:\.\d+)?$/).test(x) && Math.abs(Number(x)) <= 100;
}
export function finalDisplayPoint(raw: ReferenceBandDto | null | undefined): ReferenceBandDto | null {
  if (!raw) return null;
  const permit = raw.final_display_edge;
  if (!permit || raw.held || !raw.code || raw.source !== "g" || raw.upper_code != null || raw.judgment_basis === "interval" || raw.school_record_note === "two_lanes_differ") return raw;
  const r = raw.school_rank, g = raw.school_gain;
  const worst = permit.rank === true && r && r.central === null && decimalEdge(r.best) && decimalEdge(r.worst) && Number(r.best) <= Number(r.worst) ? r.worst : undefined;
  const low = permit.gain === true && !raw.gain_note && g && g.central === null && decimalEdge(g.low, true) && decimalEdge(g.high, true) && Number(g.low) <= Number(g.high) ? g.low : undefined;
  if (!worst && !low) return raw;
  return { ...raw, edgeView: { worst, low, cross: !!low && !!g && Number(g.low) < 0 && Number(g.high) > 0 } };
}
