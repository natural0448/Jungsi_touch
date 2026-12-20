import type { AssessmentDto, OverallResultDto, YearCutoffDto } from "./dto";

/**
 * 연도별 근거(대표님 결정 2026-11-15): 지난 학년도 합격선의 위치(그해 수능 응시자 모형 기준)와 내 위치를 나란히 보인다.
 * 2026-12-14 회신20: 연도마다 모형·산식·분모가 달라 두 값을 빼지 않는다. 숫자는 문자열 정수로 계산한다.
 */
// 내 누적 백분위는 서버가 정확한 소수(6자리 넘음)로 보낸다. 12자리까지 반올림해 견준다(11-16 운영: 6자리 초과를 버려 '내 누적 백분위 없음'으로 나옴)
// 2026-12-16 담당자 회신28 후속 09-7: 차이는 원래 정밀도로 뺀 뒤 표시 단위(소수 둘째 자리)로 반올림한다(6자리 → 12자리)
const DEC = /^(\d{1,3})(?:\.(\d+))?$/;
const DIGITS = 12;
const SCALE = BigInt(10) ** BigInt(DIGITS), ZERO = BigInt(0), TWO = BigInt(2), HUNDRED = BigInt(100);

function micro(s: string | null | undefined): bigint | null {
  const m = typeof s === "string" ? DEC.exec(s.trim()) : null;
  if (!m) return null;
  const frac = m[2] ?? "";
  const up = frac.length > DIGITS && frac[DIGITS] >= "5" ? BigInt(1) : ZERO;
  return BigInt(m[1]) * SCALE + BigInt(frac.slice(0, DIGITS).padEnd(DIGITS, "0")) + up;
}
/** 소수 둘째 자리(셋째 자리에서 반올림)한 값을 1/100 단위 정수로 */
function hund(v: bigint): bigint {
  return (v * HUNDRED + SCALE / TWO) / SCALE;
}
/** 1/100 단위 정수 → '2.08' */
function fmt2(h: bigint): string {
  return `${h / HUNDRED}.${String(h % HUNDRED).padStart(2, "0")}`;
}

const COMPONENT: Record<string, string> = { csat_converted: "수능 환산점수", selection_total: "전형 총점" };
/** 평균은 점수 성분이 있으면 '수능 환산점수 평균'·'전형 총점 평균'으로 나눠 부른다(두 값을 합치지 않음) */
function metricName(c: YearCutoffDto): string {
  const part = c.score_component ? COMPONENT[c.score_component] : undefined;
  return part ? `${part} ${c.published_metric}` : c.published_metric;
}

export interface CutoffLine {
  publishedMetric?: string;
  sourcePercent?: string;
  publishedValue?: string;
  /** 2026-12-20 서버 source_note(값 출처 단서). 수치 옆에 붙인다 */
  sourceNote?: string;
  metric: string;
  /** 전형 통합 발표면 '전형 통합 발표', 아니면 null */
  scope: string | null;
  cutoff: string; // 소수 둘째 자리(2026-12-14: 학교별 상세 '대학 안 내 위치'와 같은 자릿수)
  /** 2026-12-14 회신20 뒤로 늘 null(차이를 보이지 않음). 옛 호출 모양을 위해 남김 */
  gap: string | null;
  /** 2026-12-14 하태성 님 요청: 견준 내 누적 백분위(소수 첫째 자리, 범위면 '하한~상한'). 내 값이 없으면 없음 */
  mine?: string;
  side: "above" | "below" | "same" | null;
  /**
   * 2026-12-16 하태성 님 지적(건국대 건축학부): 표에서 두 '상위 %'를 나란히 두면 큰 숫자를 좋은 쪽으로 거꾸로 읽는다.
   * 내 위치를 지난 합격선 위치와 견준 방향(상위 %는 작을수록 앞). 범위가 합격선에 걸치면 overlap.
   * 같은 날 정정(회신20과 맞춤): 두 위치는 비교 집단이 달라 차이(%p)는 만들지 않고 방향만
   * 같은 날 절충안(하태성 님 결정): 차이(%p)를 다시 보이되 각주에 '대략적인 값'. 범위면 가까운 끝과의 차이, 걸치면 없음
   */
  cmp?: { dir: "ahead" | "behind" | "same" | "overlap"; gap?: string };
  /** 내 위치의 잣대. school = 이 학과 환산 기준, overall = 국·수·탐 표준점수 합 전체 위치(참고, 대표님 결정 2026-11-17 2-나) */
  basis?: "school" | "overall";
}

/**
 * 합격선 하나와 내 누적 백분위(같은 기준)를 견준 줄.
 * 내 값이 범위(하한~상한, 대표님 결정 2026-11-16)면 차이도 범위로 보인다. 범위가 합격선에 걸치면 '비슷한 위치'.
 */
export function cutoffLine(c: YearCutoffDto, mine: string | null, mineUpper: string | null = null): CutoffLine | null {
  const cut = micro(c.cutoff_top_percent);
  if (cut === null || cut > HUNDRED * SCALE) return null;
  const me = micro(mine);
  const cutH = hund(cut);
  const base = { metric: metricName(c), scope: c.published_scope === "combined_tracks" ? "전형 통합 발표" : null, cutoff: fmt2(cutH) };
  if (me === null) return { ...base, gap: null, side: null };
  const up = micro(mineUpper);
  const hi = up !== null && up > me ? up : me;
  const meH = hund(me), hiH = hund(hi);
  const mineText = hiH === meH ? fmt2(meH) : `${fmt2(meH)}~${fmt2(hiH)}`;
  // 2026-12-16 담당자 회신28 후속 09-7: 방향·차이는 원래 정밀도 값으로 정하고, 차이만 표시 단위로 반올림한다(표시값 0 이면 '같은 수준')
  const dir: NonNullable<CutoffLine["cmp"]>["dir"] = hi < cut ? "ahead" : me > cut ? "behind" : me === cut && hi === cut ? "same" : "overlap";
  const gapX = dir === "ahead" ? cut - hi : dir === "behind" ? me - cut : dir === "same" ? ZERO : null;
  const cmp: NonNullable<CutoffLine["cmp"]> = gapX === null ? { dir } : { dir, gap: fmt2(hund(gapX)) };
  const withMine = (l: CutoffLine): CutoffLine => ({ ...l, mine: mineText, cmp });
  // 2026-12-14 회신20: 연도마다 모형·산식·분모가 달라 두 위치의 차이를 만들지 않는다(차이 문장·색 없음)
  return withMine({ ...base, gap: null, side: null });
}

/**
 * 2026-12-16 담당자 회신28 후속 09-6: 합격선 위치는 있는데 내 위치와 견주지 않는 줄은 '—' 대신 까닭을 적는다(대학 발표 값은 그대로).
 * suppress: 지표가 다른 줄(전체 성적 잣대·전형 총점·환산점수 기준 70%컷)
 */
export function noCmpReason(suppress: boolean, hasMine: boolean): string {
  return suppress ? "지표가 달라 비교 안 함" : hasMine ? "비교 자료 없음" : "내 위치 없음";
}

/** 학년도별 합격선 줄(최신 학년도부터). 자료가 없으면 빈 배열 */
/** schoolMine: 수능(실채점) 상세의 대학 안 내 위치(서버 school_rank, 같은 점수 포함 상위누백). 주면 이 값과 견준다(2026-12-12) */
export function yearCutoffLines(a: AssessmentDto, overall: OverallResultDto | null = null, schoolMine: { lo: string; hi: string | null } | null = null): { year: number; lines: CutoffLine[] }[] {
  const r = a.reference_percentile;
  let mine = schoolMine ? schoolMine.lo : r && r.status === "reference_estimated" ? r.estimated_upper_cumulative_percent_all_examinees : null;
  let mineUpper = schoolMine ? schoolMine.hi : r && r.status === "reference_estimated" ? r.estimated_upper_cumulative_percent_upper_bound ?? null : null;
  let basis: CutoffLine["basis"] = mine !== null ? "school" : undefined;
  // 이 학과 환산 기준 내 위치가 없으면 국·수·탐 표준점수 합 전체 위치를 참고로 쓴다(대표님 결정 2026-11-17 2-나).
  // 전체 위치가 범위(같은 점수 학생 구간)면 범위 그대로 견준다.
  if (mine === null && overall && (overall.status === "observed" || overall.status === "estimated")) {
    const lo = overall.exclusive_top_percent ?? overall.top_percent, hi = overall.inclusive_top_percent ?? overall.top_percent;
    if (lo !== null && lo !== undefined) {
      mine = lo; mineUpper = hi ?? null; basis = "overall";
    }
  }
  const by = new Map<number, CutoffLine[]>();
  // 같은 발표가 관측 두 개로 들어온 경우(학년도·지표·값이 모두 같음) 한 줄만 보인다(2026-11-16)
  const seen = new Set<string>();
  for (const c of a.year_cutoffs ?? []) {
    const found = cutoffLine(c, mine, mineUpper);
    if (found) {
      found.publishedMetric = c.published_metric;
      found.sourcePercent = c.cutoff_top_percent;
      if (typeof c.published_value === "string" && c.published_value.trim()) found.publishedValue = c.published_value.trim();
      if (typeof c.source_note === "string" && c.source_note.trim()) found.sourceNote = c.source_note.trim().slice(0, 80);
    }
    if (!found) continue;
    const line: CutoffLine = found.mine !== undefined && basis ? { ...found, basis } : found;
    const key = `${c.academic_year}|${line.metric}|${line.scope ?? ""}|${c.cutoff_top_percent}`;
    if (seen.has(key)) continue;
    seen.add(key);
    by.set(c.academic_year, [...(by.get(c.academic_year) ?? []), line]);
  }
  return [...by.entries()].sort((x, y) => y[0] - x[0]).map(([year, lines]) => ({ year, lines }));
}
