import type { Cell, Row } from "./p1-shape";

/*
  1페이지 학년도 표의 '대학 발표 성적 ①·②' 두 칸(2026-10-28 사용자 결정).
  대학마다 발표 통계가 달라(50·70%컷, 평균·75%컷 등) 한 학년도 행에서 두 개만 골라 보인다. 열은 새로 만들지 않는다.
  - 대상: 최종등록자(입학자·최종입학생 등 같은 뜻) → 최초합격자 → 그 밖(최종합격자 등) 순으로 한 집단만 쓴다. 대상은 화면에 쓰지 않는다
  - 기준: 같은 집단 안에서 대학 환산점수를 먼저 쓰고, 두 값은 같은 기준끼리만 짝짓는다
  - 칸 자리는 통계마다 고정(2026-10-28 사용자 정정): ① 칸은 50%컷 자리, ② 칸은 70%컷 자리.
    ① 50%컷 → 평균
    ② 70%컷 → 다른 %컷(작은 비율부터) → 평균(① 이 50%컷일 때) → 최저 → 최고
    70%컷만 있으면 ①은 비우고 ②에 둔다. 학년도마다 같은 통계가 같은 칸에 서도록 하기 위해서다
  - 이름: '85% 컷'·'85%cut'·'85_percent_cut' 은 학교 표기 차이일 뿐이라 모두 '85%컷'. 최상위·최대 → 최고, 최하위 → 최저
  - 숨김(담당자 확인 대기): 영어 mean·best·worst, 뜻이 애매한 이름(상위80% 집단 평균 등), 기준 '대학 발표 성적 · 기준 확인 중',
    같은 이름·기준·대상에 값이 둘 이상인 통계(예: 평균 553 과 631.3)
  - 발표 용도가 실제 입결이 아닌 값(시뮬레이션·다른 학년도 산식 재환산 참고값·미확인)은 대학 발표 성적 칸에 쓰지 않는다
    (2026-10-28 사용자 결정: 한국항공대 2025 는 2025 산식 평균 631.3 이 실제 입결, 2026 산식 553.0 은 참고값). 용도 표시가 없는 기존 자료는 그대로
  자료(c50·c70·alt)는 그대로 두고 고르기만 한다. 값을 만들거나 다른 집단·기준의 값을 섞지 않는다.
*/

/**
 * 선택한 발표 성적 칸의 null 표시(2026-10-29 사용자 결정).
 * 숫자·원문 사유는 그대로 보존하며 원문이 3인 이하라고 새로 판정하지 않는다.
 * 참고·미확인 발표 용도와 숨김 점수 기준에는 대체 문구를 붙이지 않는다.
 */
export function publishedScoreNullLabel(c: Cell): string | null {
  if (c.v !== null || c.b === UNKNOWN_BASIS ||
      (c.pr !== undefined && c.pr !== "actual_result")) return null;
  // 검증된 칸별 사유는 서버가 아직 공급하지 않는다. 공급 전에는 10-29 결정 표시를 유지한다(2026-11-03 사용자 결정).
  // 공급되면 그 사유만 쓴다. 일반 사유 코드·모집인원·단순 null은 근거가 아니다.
  const reasons = c.verified_score_null_reasons;
  if (reasons === undefined) return "3인 이하 미발표";
  if (!Array.isArray(reasons) || reasons.length < 1 || reasons.length > 2 ||
      reasons.some(r => r !== "other_statistic_only" && r !== "three_or_fewer") ||
      new Set(reasons).size !== reasons.length) return null;
  if (reasons.includes("three_or_fewer")) return "3인 이하 미발표";
  if (reasons.includes("other_statistic_only")) return "해당 조건 미발표";
  return null;
}

export type PublishedStat = { label: string; cell: Cell; schoolRecord: boolean };

const UNKNOWN_BASIS = "대학 발표 성적 · 기준 확인 중";
const BASIS_ORDER = [
  "대학 환산점수", "대학 반영 백분위", "대학 가중 백분위", "발표 영역 백분위 평균", "발표 선택영역 백분위 평균",
  "대학 수능 성분 점수", "대학 전형 총점", "대학 발표 총점", "발표 영역 평균등급", "발표 수능 평균등급", "학생부 등급",
];
const NAMED: Record<string, string> = { 평균: "평균", 최저: "최저", 최하위: "최저", 최고: "최고", 최상위: "최고", 최대: "최고", 최고점: "최고" };

/** 통계 이름을 화면 표기로 맞춘다. 모르는 이름(영어 mean 등)은 null → 보이지 않는다 */
export function statName(label: string | null): string | null {
  if (label === null) return null;
  const s = label.replace(/\s+/g, "");
  const m = /^(\d{1,3})(?:%컷|%cut|_percent_cut|%)$/i.exec(s);
  if (m) {
    const n = Number(m[1]);
    return n >= 1 && n <= 100 ? `${n}%컷` : null;
  }
  return NAMED[s] ?? null;
}

/** 대상 집단 순위: 1 최종등록자 계열, 2 최초합격자, 3 그 밖·미명시 */
export function cohortTier(c: Cell): number {
  const t = `${c.co ?? ""} ${c.cc ?? ""}`.replace(/\s+/g, "");
  if (/final_registrant|최종등록|최종입학|입학자|입학생|등록생|최종합격\(등록\)자/.test(t)) return 1;
  if (/^최초합격|initial_admit/.test(t)) return 2;
  return 3;
}

const basisRank = (b: string | null | undefined) => {
  const i = BASIS_ORDER.indexOf(b ?? "");
  return i < 0 ? BASIS_ORDER.length : i;
};
/** ② 칸 우선순위: 70%컷 → 다른 %컷(작은 비율부터) → 평균 → 최저 → 최고. 평균은 ① 이 50%컷일 때만 온다 */
const secondRank = (name: string) => {
  if (name === "70%컷") return 0;
  if (name.endsWith("%컷")) return 1 + Number(name.slice(0, -2)) / 1000;
  return SECOND_NAMED[name] ?? 9;
};
const SECOND_NAMED: Record<string, number> = { 평균: 2, 최저: 3, 최고: 4 };

/** 한 학년도 행의 발표 통계 [① 칸, ② 칸]. 맞는 통계가 없는 칸은 undefined */
export function publishedStats(r: Row): [PublishedStat | undefined, PublishedStat | undefined] {
  const all: { label: string; cell: Cell; i: number }[] = [];
  const add = (label: string | null, cell: Cell) => {
    if (label === null || cell.v === null || cell.v.trim() === "" || cell.b === UNKNOWN_BASIS || (cell.pr !== undefined && cell.pr !== "actual_result")) return;
    all.push({ label, cell, i: all.length });
  };
  add("50%컷", r.c50);
  add("70%컷", r.c70);
  for (const e of r.alt.e) add(statName(e.l), e);
  if (all.length === 0) return [undefined, undefined];
  const tier = Math.min(...all.map((x) => cohortTier(x.cell)));
  const inTier = all.filter((x) => cohortTier(x.cell) === tier);
  const basis = inTier.reduce((best, x) => (basisRank(x.cell.b) < basisRank(best) ? x.cell.b ?? null : best), inTier[0].cell.b ?? null);
  // 같은 이름·기준·대상에 값이 둘 이상이면 어느 쪽이 맞는지 화면이 정할 수 없어 그 통계는 숨긴다(10-28 사용자 결정, 담당자 확인 요청)
  const values = new Map<string, Set<string>>();
  for (const x of inTier.filter((y) => (y.cell.b ?? null) === basis)) values.set(x.label, (values.get(x.label) ?? new Set()).add(x.cell.v!));
  const same = inTier.filter((x) => (x.cell.b ?? null) === basis && values.get(x.label)!.size === 1);
  const stat = (x: { label: string; cell: Cell } | undefined): PublishedStat | undefined =>
    x && { label: x.label, cell: x.cell, schoolRecord: x.cell.b === "학생부 등급" };
  const first = same.find((x) => x.label === "50%컷") ?? same.find((x) => x.label === "평균");
  const second = same
    .filter((x) => x !== first && x.label !== "50%컷" && (x.label !== "평균" || first?.label === "50%컷"))
    .sort((a, b) => secondRank(a.label) - secondRank(b.label) || a.i - b.i)[0];
  return [stat(first), stat(second)];
}

/*
  1페이지 컷 없는 줄의 대체 발표값(2026-12-15 하태성 님 결정, 화면팀 요청).
  50·70%컷 둘 다 값이 없는 2024~2026 줄에서 alt 발표값을 최대 2개 골라 두 칸을 합쳐 보인다.
  mask('확인 중') 칸은 값이 있는 것으로 보고 대체하지 않는다. 1페이지 표시만: 4페이지 연도별 근거·리포트·학년도 차이 계산은 publishedStats 그대로.
  고르는 순서: 평균 → 85%컷 → 80%컷 → 75%컷 → 90%컷 → 최저(100%컷 포함, 하나만) → 최고 → 기타(원래 이름).
  같은 이름은 하나만(기준이 여럿이면 환산점수 먼저, 기준 확인 중은 뒤). 두 번째는 첫 번째와 점수 기준이 같은 것을 먼저 고른다.
  발표 용도가 실제 입결이 아닌 값(시뮬레이션·미확인)은 쓰지 않는다(10-28 결정 유지).
*/
export type AltStat = { label: string; cell: Cell; basis: string | null };

const ALT_NAMED: Record<string, string> = {
  평균: "평균", mean: "평균", 평균총점: "평균", 평균등급: "평균",
  최고: "최고", best: "최고", 최상위: "최고", 최고점: "최고", 최대: "최고",
  최저: "최저", worst: "최저", 최하위: "최저", "최저(80%)": "80%컷",
};
/** 대체 발표값 이름 정리. 모르는 이름은 원래 이름(앞뒤 공백만 정리) */
export function altName(label: string | null): string | null {
  if (label === null || !label.trim()) return null;
  const s = label.replace(/\s+/g, "");
  const m = /^(\d{1,3})(?:%컷|%cut|_percent_cut|%)$/i.exec(s);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 100) return `${Number(m[1])}%컷`;
  return ALT_NAMED[s] ?? ALT_NAMED[s.toLowerCase()] ?? label.trim();
}
const ALT_RANK: Record<string, number> = { 평균: 0, "85%컷": 1, "80%컷": 2, "75%컷": 3, "90%컷": 4, 최저: 5, "100%컷": 5, 최고: 6 };
const altRank = (name: string) => ALT_RANK[name] ?? 7;
/** 최저와 100%컷은 한 묶음(둘 다 있으면 하나만) */
const altGroup = (name: string) => (name === "100%컷" ? "최저" : name);

/** 점수 기준 짧은 이름. 대학 환산점수·기준 없음은 null(표시 안 함) */
export function basisShort(b: string | null | undefined): string | null {
  const s = (b ?? "").trim();
  if (!s || s === "대학 환산점수") return null;
  if (s === UNKNOWN_BASIS) return "기준 확인 중";
  if (s.includes("학생부")) return "학생부 등급";
  if (s.includes("백분위")) return "백분위";
  if (s.includes("표준점수")) return "표준점수";
  if (s.includes("등급")) return "등급";
  if (s.includes("총점")) return "총점";
  if (s.includes("성분")) return "수능 점수";
  return s;
}

/*
  학년도마다 컷 기준이 다른 학과의 기준 이름(2026-12-26 하태성 님 결정).
  서울과기대 건축학부 70%컷 2025 911.16(환산점수) · 2026 85.17(백분위 평균)처럼 같은 이름인데 기준이 달라 값이 뚝 떨어진 것처럼 보이던 것.
  같은 이름의 통계에 기준이 둘 이상인 학과만 값 옆에 기준을 적는다. 기준이 한 가지인 학과는 그대로. 값·위치·판정은 바꾸지 않는다.
*/
const BASIS_NAME: Record<string, string> = {
  "대학 환산점수": "환산점수", "대학 반영 백분위": "반영 백분위", "대학 가중 백분위": "가중 백분위",
  "발표 영역 백분위 평균": "백분위 평균", "발표 선택영역 백분위 평균": "선택영역 백분위 평균",
  "대학 수능 성분 점수": "수능 점수", "대학 전형 총점": "전형 총점", "대학 발표 총점": "발표 총점",
  "발표 영역 평균등급": "평균등급", "발표 수능 평균등급": "수능 평균등급",
};
export function basisName(b: string | null | undefined): string | null {
  const s = (b ?? "").trim();
  return s ? BASIS_NAME[s] ?? basisShort(s) : null;
}
/** 한 학과의 학년도 행들에서 같은 이름의 통계가 서로 다른 기준으로 발표됐는지 */
export function basisMixed(rows: readonly Row[]): boolean {
  const by = new Map<string, Set<string>>();
  for (const r of rows) {
    const alts = altStats(r);
    const shown = alts?.length ? alts : publishedStats(r).filter((s): s is PublishedStat => !!s);
    for (const s of shown) {
      const name = s.cell.b === UNKNOWN_BASIS || s.cell.h === "mask" ? null : basisName(s.cell.b);
      if (name) by.set(s.label, (by.get(s.label) ?? new Set()).add(name));
    }
  }
  return [...by.values()].some((v) => v.size > 1);
}

const hasValue = (c: Cell) => c.v !== null && c.v.trim() !== "";

/** 컷 없는 줄이면 대체 발표값 0~2개, 대상 줄이 아니면 null */
export function altStats(r: Row): AltStat[] | null {
  if (hasValue(r.c50) || hasValue(r.c70) || r.c50.h === "mask" || r.c70.h === "mask") return null;
  // 같은 이름(최저·100%컷은 한 묶음)은 하나만. 기준이 여럿이면 대학 환산점수 쪽을 먼저, 기준 확인 중은 맨 뒤, 그다음 원래 순서(2026-12-15 대구가톨릭대 평균 3개)
  const byGroup = new Map<string, { label: string; cell: Cell; i: number }>();
  const altBasisRank = (c: Cell) => (c.b === UNKNOWN_BASIS ? BASIS_ORDER.length + 1 : basisRank(c.b));
  r.alt.e.forEach((cell, i) => {
    if (!hasValue(cell) || (cell.pr !== undefined && cell.pr !== "actual_result")) return;
    const label = altName(cell.l);
    if (label === null) return;
    const had = byGroup.get(altGroup(label));
    if (!had || altBasisRank(cell) < altBasisRank(had.cell)) byGroup.set(altGroup(label), { label, cell, i: had ? Math.min(had.i, i) : i });
  });
  const list = [...byGroup.values()];
  const sorted = list.sort((a, b) => altRank(a.label) - altRank(b.label) || a.i - b.i);
  const first = sorted[0];
  if (!first) return [];
  const key = (c: Cell) => c.bc ?? c.b ?? null;
  const rest = sorted.slice(1);
  const second = rest.find((x) => key(x.cell) === key(first.cell)) ?? rest[0];
  return [first, second].filter((x): x is (typeof list)[number] => !!x).map((x) => ({ label: x.label, cell: x.cell, basis: basisShort(x.cell.b) }));
}
/*
  3·4페이지 연도별 근거·리포트·인쇄본에 쓰는 학년도 한 줄의 대학 발표 성적(lib/p1-years.ts p1Years).
  50·70%컷이 없는 해는 1페이지와 같은 대체 발표값(altStats, 최대 2개)을 kind:"alt" 로 넣는다(2026-12-15 하태성 님 결정).
  kind:"alt" 는 표시 전용: 위치 환산·학년도 차이·판정·리포트 문장 계산에 쓰지 않는다.
*/
/** fs: 그해 만점(채움 표 scale), nd: 학년도 간 차이 계산에서 뺌(채움 표 nodelta) */
export type P1YearStat = { label: string; value: string; unit: string | null; h?: "mask" | "nodiff"; kind?: "alt"; basis?: string | null; fs?: string; nd?: 1 };

/** mixed: 학년도마다 기준이 다른 학과(basisMixed)면 컷에도 기준 이름을 붙인다 */
export function yearStats(r: Row, mixed = false): P1YearStat[] {
  // 컷 없는 해(mask 칸은 값 있는 것으로 봄)는 1페이지와 같은 대체 값만 쓴다. 1페이지와 4페이지가 같은 값을 보이도록
  const alts = altStats(r);
  if (alts === null || alts.length === 0)
    return publishedStats(r).flatMap((s) => (s && s.cell.v ? [{ label: s.label, value: s.cell.v, unit: s.cell.u, ...(s.cell.h ? { h: s.cell.h } : {}), ...(s.cell.fs ? { fs: s.cell.fs } : {}), ...(s.cell.nd ? { nd: 1 as const } : {}), ...(mixed && basisName(s.cell.b) ? { basis: basisName(s.cell.b) } : {}) }] : []));
  return alts.map((s) => ({
    label: s.label, value: s.cell.v!, unit: s.cell.u, kind: "alt" as const, basis: s.basis ?? (mixed ? basisName(s.cell.b) : null),
    ...(s.cell.h === "mask" ? { h: "mask" as const } : {}),
    ...(s.cell.fs ? { fs: s.cell.fs } : {}),
  }));
}

const squash = (s: string) => s.replace(/\s/g, "");
/** 연도별 근거 지표 이름 비교(지난 합격선 줄과 발표 값 줄 맞추기) */
export function sameMetric(a: string, b: string): boolean {
  const x = squash(a), y = squash(b);
  return x.length > 0 && y.length > 0 && (x === y || x.endsWith(y) || y.endsWith(x));
}
/** 같은 해 지난 합격선 판에 같은 이름의 위치 줄이 있으면 대체 값 줄은 뺀다(중복 방지) */
export function dropAltDuplicates<T extends { label: string; kind?: "alt" }>(pubs: T[], lineNames: string[]): T[] {
  return pubs.filter((s) => s.kind !== "alt" || !lineNames.some((n) => sameMetric(s.label, n)));
}
/** 대체 값 줄의 위치 칸 문구 */
export const ALT_NO_POSITION = "위치 환산 없음";
/** 지난 합격선 줄에 발표 값이 없을 때 붙일 같은 이름의 대체 값(보류 칸·값 없는 항목 제외). 우송대 간호 2026 평균 191.4 */
export function altForLine<T extends { label: string; value: string | null; kind?: "alt"; h?: "mask" | "nodiff" }>(pubs: T[], lineName: string): T | undefined {
  return pubs.find((s) => s.kind === "alt" && !s.h && s.value !== null && sameMetric(s.label, lineName));
}
