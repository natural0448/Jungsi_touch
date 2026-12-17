import type { ReferenceBandDto, ReportDto } from "./dto";
import { blockedCandidateIds, confirmedIneligibleIds } from "./candidate-eligibility";
import { isCsatHeld } from "./csat-held";
import { CAMPUS_RULES, type CampusRecommendationDto as Campus } from "./p4-campus-recommendation.dto";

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
  const stage = new Map<string, Code>();
  const seen = (id: string | null | undefined, b: ReferenceBandDto | null | undefined) => {
    if (!id || !b || b.basis !== "reference_threshold" || b.held) return;
    if (b.upper_code != null && b.upper_code !== b.code) return;
    if (!isCode(b.code)) return;
    if (stage.has(id) && stage.get(id) !== b.code) deny.add(id);
    stage.set(id, b.code);
  };
  for (const g of c?.reference_university_groups ?? []) for (const row of g?.offerings ?? []) seen(row?.offering?.offering_id, row?.reference_band);
  const stale = new Set(r.stale_analysis_ids ?? []);
  for (const [id, a] of Object.entries(r.analyses ?? {})) if (a && !stale.has(id)) seen(id, a.reference_band);
  const agrees = (id: string, code: string) => !stage.has(id) || stage.get(id) === code;
  const ok = (id: unknown): id is string => validId(id) && !isCsatHeld(id) && !deny.has(id);

  const items = value.items.flatMap((card) => {
    if (!ok(card.offering_id)) return [];
    const rows = card.target_offerings.filter((t) => ok(t.offering_id) && isCode(t.judgment) && agrees(t.offering_id, t.judgment)
      && (t.judgment !== "stable" || value.widened === true));
    return rows.length ? [{ ...card, target_offerings: rows }] : [];
  });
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
