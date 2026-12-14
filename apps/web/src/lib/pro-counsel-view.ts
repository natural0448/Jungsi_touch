import { isCsatHeld } from "./csat-held";
import { blockedCandidateIds, confirmedIneligibleIds, type CandidateReport } from "./candidate-eligibility";
import type { BandCode, CandidatesDto, OfferingDto, ReferenceBandDto, ShortlistEntryDto } from "./dto";
import type { CounselSchool, CounselYear } from "./pro-counsel";
import type { ReferencePointDto } from "./reference-display";

/*
  전문가용 리포트(고정 판) → 상담 팁 입력(CounselSchool). 판정은 서버 값 그대로 옮기기만 한다(화면이 계산하지 않는다).
  - 수능(가채점·실채점): candidates.reference_university_groups 의 source "g" 행(서버 dep_pro_r27, position 포함).
    실채점도 서버는 같은 판정 함수(runCsatJudgmentActual)로 같은 자리에 담는다(2026-12-10: 실채점이 9월 경로로 가서 위치·판정이 빠지던 것)
  - 9월: analyses[id].band(7단계), 없으면 참고 판정 reference_band. 유불리는 analyses[id].advantage
  시험이 tsx 없이 읽도록 상대 경로 타입만 가져온다.
*/

const CODES: readonly BandCode[] = ["stable", "downward", "target", "aspirational", "upward", "challenge", "outside"];
const code = (v: unknown): BandCode | null => (typeof v === "string" && (CODES as readonly string[]).includes(v) ? (v as BandCode) : null);

export interface CsatRow {
  offering: OfferingDto;
  band: ReferenceBandDto;
}

/** 가채점 판정 행(source g · 문턱 판정 · 7단계 코드)만. 9모 참고 행이 섞여 와도 쓰지 않는다 */
export function csatRows(c: CandidatesDto | null | undefined, report?: CandidateReport): CsatRow[] {
  const blocked = blockedCandidateIds(c);
  if (report) for (const id of confirmedIneligibleIds(report)) blocked.add(id);
  const out: CsatRow[] = [];
  for (const g of c?.reference_university_groups ?? []) {
    for (const it of g.offerings ?? []) {
      const b = it.reference_band;
      if (!b || b.held || b.basis !== "reference_threshold" || b.source !== "g" || !code(b.code) || !it.offering || blocked.has(it.offering.offering_id) || isCsatHeld(it.offering.offering_id)) continue;
      out.push({ offering: it.offering, band: b });
    }
  }
  return out;
}

/**
 * 수능 판정 행의 2027 비교점(reference_point). 판정 보류 행(held)에도 서버가 싣는다(2026-12-10 상담 팁 연결).
 * 지원 불가·조건 미충족·화면 보류 학교는 읽지 않는다
 */
export function csatRefPoints(c: CandidatesDto | null | undefined, report?: CandidateReport): Map<string, ReferencePointDto> {
  const blocked = blockedCandidateIds(c);
  if (report) for (const id of confirmedIneligibleIds(report)) blocked.add(id);
  const out = new Map<string, ReferencePointDto>();
  for (const g of c?.reference_university_groups ?? []) {
    for (const it of g.offerings ?? []) {
      const b = it.reference_band, r = b?.reference_point;
      if (!b || !r || b.source !== "g" || !it.offering || blocked.has(it.offering.offering_id) || isCsatHeld(it.offering.offering_id)) continue;
      if (typeof r.score !== "string" || out.has(it.offering.offering_id)) continue;
      out.set(it.offering.offering_id, r);
    }
  }
  return out;
}

/** 고정 판에서 모집단위 이름을 찾는다(정식 후보·와일드카드·참고 묶음) */
export function offeringIndex(c: CandidatesDto | null | undefined): Map<string, OfferingDto> {
  return new Map(
    [...(c?.basic_university_groups.flatMap((g) => g.offerings) ?? []), ...(c?.wildcards ?? []), ...(c?.reference_university_groups?.flatMap((g) => g.offerings) ?? [])].map((it) => [it.offering.offering_id, it.offering]),
  );
}

export const pickedIds = (shortlist: Record<string, ShortlistEntryDto> | null | undefined) =>
  Object.entries(shortlist ?? {}).filter(([, e]) => e?.selected).map(([id]) => id);

const position = (b: ReferenceBandDto | null | undefined) => {
  const p = b?.position;
  return p && typeof p.score === "string" ? { score: p.score, better_gap: p.better_gap ?? null, worse_gap: p.worse_gap ?? null, share_pct: typeof p.share_pct === "number" ? p.share_pct : null } : null;
};

/**
 * 담은 학교마다 상담 입력. years/quotas 는 화면 서버가 따로 읽은 1페이지 학년도 값·2027 모집인원(없으면 비운다).
 * 이름을 찾지 못한 모집단위는 넣지 않는다(이름 없이 문장을 만들지 않는다).
 */
export function counselSchools(
  report: CandidateReport & { shortlist?: Record<string, ShortlistEntryDto> },
  provisional: boolean,
  ids: readonly string[] = pickedIds(report.shortlist),
  years: Record<string, CounselYear[] | null> = {},
  quotas: Record<string, number | null> = {},
  /** 수능 판정 성적(가채점·실채점). 생략하면 provisional 과 같다 */
  csatJudged: boolean = provisional,
  /** 2026-12-14: 학교별 상세 판정(proP4). 저장된 ② 후보에는 school_rank·school_gain 이 없어 여기서 읽는다 */
  detail: Record<string, ReferenceBandDto> = {},
): CounselSchool[] {
  const names = offeringIndex(report.candidates);
  const csat = new Map(csatRows(report.candidates, report).map((r) => [r.offering.offering_id, r.band]));
  const refs = provisional || csatJudged ? csatRefPoints(report.candidates, report) : new Map<string, ReferencePointDto>();
  const out: CounselSchool[] = [];
  for (const id of ids) {
    const o = names.get(id);
    if (!o) continue;
    let band: CounselSchool["band"] = null;
    let pos: CounselSchool["position"] = null;
    let advantage: CounselSchool["advantage"] = null;
    let rank: string | null = null;
    if (provisional || csatJudged) {
      const b = csat.get(id);
      const c = code(b?.code);
      if (b && c) {
        band = { code: c, upper: code(b.upper_code) };
        pos = band.upper ? null : position(b);
        // 실채점 한 값 판정: 대학 안 위치·환산 유불리(서버 school_rank·school_gain 가운데 값). 보류 행·범위 판정은 넣지 않는다
        if (!band.upper && !b.held && !provisional) {
          const d = detail[id];
          rank = d?.school_rank?.central ?? b.school_rank?.central ?? null;
          const g = d?.school_gain?.central ?? b.school_gain?.central ?? null;
          const n = g === null ? NaN : Number(g);
          if (Number.isFinite(n)) advantage = { delta_pp: g!, status: n > 0 ? "favorable" : n < 0 ? "unfavorable" : "neutral" };
        }
      }
    } else {
      const a = report.analyses?.[id];
      const c = a?.status === "ready" ? code(a.band?.code) : null;
      const r = !c && a && a.status !== "ineligible" ? a.reference_band : null;
      if (c) band = { code: c, upper: null };
      else if (r && code(r.code)) band = { code: r.code, upper: code(r.upper_code) };
      if (a?.advantage) advantage = { delta_pp: a.advantage.delta_pp, status: a.advantage.status };
    }
    out.push({
      offering_id: id,
      university_name: o.university_name,
      department: o.department,
      group: o.group,
      track: o.track,
      campus: o.campus,
      band,
      provisional,
      position: pos,
      advantage,
      rank,
      quota2027: quotas[id] ?? null,
      years: years[id] ?? null,
      ref: refs.get(id) ?? null,
    });
  }
  return out;
}
