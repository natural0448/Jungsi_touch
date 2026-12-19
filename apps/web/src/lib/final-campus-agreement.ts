import type { ReferenceBandDto, ReportDto } from "./dto";
import { blockedCandidateIds, confirmedIneligibleIds } from "./candidate-eligibility";
import { isCsatHeld } from "./csat-held";
import { CAMPUS_RULES, cbnu26Id, verifiedMember, type CampusRecommendationDto as Campus } from "./p4-campus-recommendation.dto";

/*
  2026-12-17 담당자 요청(전국 실채점 3P 판정·4P 추천·W1 일치, 서버 dep_r158·dep_pro_r125, 규칙 판 6).
  4페이지 추천·와일드카드는 서버가 3페이지와 같은 판정으로 만든다(rules 6). 화면은 판정을 새로 만들거나 카드를 더하지 않고,
  응답 안에서 어긋남이 보이는 학과만 뺀다(지원 조건 미충족·판정 보류·3페이지 단계와 다른 단계).
  - 규칙 판이 6보다 옛것(저장본·갱신 실패)이면 카드를 보이지 않는다(unavailable) — 예전 계산 카드 재사용 금지
  - 정상 0건(no_match)은 그대로, 뺀 뒤 남은 학과가 없으면 계산 실패(unavailable)로 본다
*/
const LABEL = { stable: "안정", target: "적정", aspirational: "소신", upward: "상향" } as const;
type Code = keyof typeof LABEL;
const isCode = (c: unknown): c is Code => typeof c === "string" && Object.prototype.hasOwnProperty.call(LABEL, c);
const validId = (id: unknown): id is string => typeof id === "string" && /^2027:[0-9]{10}$/.test(id);

export const campusUnavailable = (): Campus => ({ state: "unavailable", reason: "comparison_unavailable", lower_percent: null, upper_percent: null, items: [], eligible_campuses: 0 });

/** 저장본·캐시의 규칙 판이 지금 화면이 아는 판보다 옛것인가 */
export const campusRulesStale = (c: Campus | null | undefined) => !!c && (c.rules ?? 0) < CAMPUS_RULES;

export function agreeFinalCampus(r: ReportDto, value: Campus | null): Campus | null {
  if (!value) return null;
  if (campusRulesStale(value)) return campusUnavailable();
  if (value.state !== "ready" && !value.wildcards) return value;
  const c = r.candidates;
  const deny = blockedCandidateIds(c);
  for (const id of confirmedIneligibleIds(r)) deny.add(id);
  for (const w of c?.csat_withheld ?? []) if (w && typeof w.offering_id === "string") deny.add(w.offering_id);
  // 3페이지 단계(한 단계로 정해진 것만)와 다른 단계로 추천되면 뺀다
  // 2026-12-19 충북26 덧붙임 행(p3_member)은 하향도 받는다. 3페이지 단계가 보류·두 단계·다른 기준이면 그 행은 뺀다
  const stage = new Map<string, Code | "downward">();
  const rejectMember = new Set<string>();
  const seen = (id: string | null | undefined, b: ReferenceBandDto | null | undefined) => {
    if (id && cbnu26Id(id) && b && (b.held || b.basis !== "reference_threshold" ||
        (b.upper_code != null && b.upper_code !== b.code) || (!isCode(b.code) && b.code !== "downward"))) rejectMember.add(id);
    if (!id || !b || b.basis !== "reference_threshold" || b.held) return;
    if (b.upper_code != null && b.upper_code !== b.code) return;
    if (!isCode(b.code) && !(b.code === "downward" && cbnu26Id(id))) return;
    if (stage.has(id) && stage.get(id) !== b.code) deny.add(id);
    stage.set(id, b.code);
  };
  for (const g of c?.reference_university_groups ?? []) for (const row of g?.offerings ?? []) seen(row?.offering?.offering_id, row?.reference_band);
  const stale = new Set(r.stale_analysis_ids ?? []);
  for (const [id, a] of Object.entries(r.analyses ?? {})) if (a && !stale.has(id)) seen(id, a.reference_band);
  const agrees = (id: string, code: string) => !stage.has(id) || stage.get(id) === code;
  const ok = (id: unknown): id is string => validId(id) && !isCsatHeld(id) && !deny.has(id);

  // 2026-12-19 충북26 덧붙임 행이 빠진 사유(건수만, 학과 번호·성적 없음)
  const mWhy: Record<string, number> = {};
  let mIn = 0, mOut = 0;
  const why = (k: string) => { mWhy[k] = (mWhy[k] ?? 0) + 1; return false; };
  const items = value.items.flatMap((card) => {
    if (!ok(card.offering_id)) return [];
    const rows = card.target_offerings.filter((t) => {
      const member = t.p3_member !== undefined || t.p3_parent !== undefined;
      if (member) mIn++;
      if (!ok(t.offering_id)) return member ? why(!validId(t.offering_id) ? "id" : isCsatHeld(t.offering_id) ? "held" : "deny") : false;
      if (!agrees(t.offering_id, t.judgment)) return member ? why("stage_differs") : false;
      // 덧붙임 행: 3페이지 단계가 있으면 같아야 한다(다르면 위 agrees 에서 뺌). 3페이지 목록은 일부만 올 수 있어(complete=false)
      // 목록에 없다는 것만으로는 빼지 않는다 — 2026-12-19 운영 확인에서 26행 중 25행이 목록 밖이라 빠져 담당자 패치 규칙으로 되돌림
      if (t.p3_member !== undefined || t.p3_parent !== undefined)
      {
        if (!verifiedMember(t, card)) return why("verify");
        if (rejectMember.has(t.offering_id)) return why("p3_band");
        if (stale.has(t.offering_id)) return why("stale");
        mOut++;
        return true;
      }
      return isCode(t.judgment) && (t.judgment !== "stable" || value.widened === true);
    });
    // 원래 학과가 하나도 안 남으면 덧붙임 행만으로 카드를 세우지 않는다
    return rows.some((t) => !t.p3_member) ? [{ ...card, target_offerings: rows }] : [];
  });
  const rawMembers = Array.isArray(value.p3_members) ? value.p3_members.reduce((n, g) => n + (Array.isArray(g?.items) ? g.items.length : 0), 0) : -1;
  if (rawMembers > 0 || mIn > 0) {
    try {
      console.info(`[jungsi-campus] members raw=${rawMembers} merged=${mIn} kept=${mOut} why=${JSON.stringify(mWhy)} cards=${value.items.length}->${items.length}`);
    } catch { /* 기록 실패는 화면에 영향 없음 */ }
  }
  const wild = value.wildcards;
  const raw = wild?.state === "ready" && Array.isArray(wild.cards) ? wild.cards : [];
  const cards = raw.filter((w) => !!w && ok(w.offering_id) && isCode(w.band_code) && LABEL[w.band_code] === w.band_label && agrees(w.offering_id, w.band_code)
    && (w.band_code !== "stable" || w.wildcard_group === "medical" || w.wildcard_group === "pharmacy"));
  const lost = value.state === "ready" && items.length === 0;
  // 2026-12-17 화면팀 확인: 첫 열기 '비교를 끝내지 못함' 원인 구분용(학과 번호·성적 없이 건수만)
  const rowsIn = value.items.reduce((n, x) => n + x.target_offerings.length, 0), rowsOut = items.reduce((n, x) => n + x.target_offerings.length, 0);
  if (rowsIn !== rowsOut || raw.length !== cards.length || value.state !== "ready") {
    try {
      console.info(`[jungsi-campus] agree state=${value.state} reason=${value.reason ?? "-"} rules=${value.rules ?? 0} items=${value.items.length}->${lost ? 0 : items.length} rows=${rowsIn}->${rowsOut} cards=${raw.length}->${cards.length} deny=${deny.size} stages=${stage.size}`);
    } catch { /* 기록 실패는 화면에 영향 없음 */ }
  }
  return {
    ...(lost ? { ...value, ...campusUnavailable() } : { ...value, items }),
    ...(wild ? { wildcards: { ...wild, cards, ...(raw.length > 0 && cards.length === 0 ? { state: "unavailable" as const } : {}) } } : {}),
  };
}
