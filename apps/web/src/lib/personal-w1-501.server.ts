import "server-only";
import type { ReportDto, ReferenceBandDto } from "./dto";
import type { CampusRecommendationDto as Campus } from "./p4-campus-recommendation.dto";
import { personalCampus } from "./personal-quota.server";
import { W1_GROUP, W1_HOLD } from "./personal-private.server";

/*
  2026-12-19 담당자 후속(판정231·캠퍼스501, 서버 dep_r186 대조 끝): 개인용 실채점 W1·캠퍼스 카드 이중 차단.
  agreeFinalCampus 다음, personalCampus(모집인원·명부) 앞에서 명부 501행만 본다. 새 추천을 만들거나 순위·빈자리를 다시 셈하지 않는다.
  - 보류·자동 제외·두 단계·W1 밖 단계(적정·소신·상향 아님)·3페이지 단계와 다른 카드는 다시 통과시키지 않는다
  - 3페이지 목록이 일부만 올 수 있으니 목록에 없다는 것만으로 막지 않는다
  - 같은 학과 카드가 두 번 오면 둘 다 뺀다, 분류가 명부와 다르거나 유불리·점수 값이 이상하면 뺀다
  - 명부 학과는 일반 캠퍼스 카드에 들어가지 않는다
  - 수업지 안내: 0131 도계 모집·삼척 수업, 5428 서산(임시)
  명부는 비공개 파일에만(배포 때 주입). 공개 저장소의 빈 값이면 아무것도 바꾸지 않는다.
*/
const W1_CODES = new Set(["target", "aspirational", "upward"]);
const NUM = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const gainOk = (n: unknown) => typeof n === "string" && NUM.test(n) && Number.isFinite(Number(n)) && Math.abs(Number(n)) <= 100;
const scoreOk = (n: unknown) => typeof n === "string" && NUM.test(n) && Number.isFinite(Number(n));
export const W1_CAMPUS_HINT: Record<string, string> = {
  "2027:1000000131": "도계 모집 · 2학년부터 삼척에서 수업",
  "2027:1000005428": "주 수업지 서산(임시 안내)",
};

export async function personalFinalCampus501(r: ReportDto, base: Campus) {
  const group = new Map(Object.entries(W1_GROUP));
  if (!group.size) return personalCampus(base);
  const block = new Set(W1_HOLD);
  const stage = new Map<string, string>();
  const seen = (id: string | undefined | null, b?: ReferenceBandDto | null) => {
    if (!id || !group.has(id) || !b) return;
    if (b.automatic_candidate === false || b.held || (b.upper_code != null && b.upper_code !== b.code)) { block.add(id); return; }
    if (b.basis !== "reference_threshold") return;
    if (!W1_CODES.has(b.code) || (stage.has(id) && stage.get(id) !== b.code)) block.add(id);
    stage.set(id, b.code);
  };
  for (const g of r.candidates?.reference_university_groups ?? []) for (const row of g?.offerings ?? []) seen(row?.offering?.offering_id, row?.reference_band);
  const stale = new Set(r.stale_analysis_ids ?? []);
  for (const [id, a] of Object.entries(r.analyses ?? {})) if (a && !stale.has(id)) seen(id, a.reference_band);

  const items = base.items.flatMap((item) => {
    if (group.has(item.offering_id)) return [];
    const target_offerings = item.target_offerings.filter((t) => !group.has(t.offering_id));
    return target_offerings.some((t) => !t.p3_member) ? [{ ...item, target_offerings }] : [];
  });
  const wild = base.wildcards;
  const input = wild?.state === "ready" && Array.isArray(wild.cards) ? wild.cards : [];
  const dup = new Set<string>(), once = new Set<string>();
  for (const w of input) {
    if (!w || !group.has(w.offering_id)) continue;
    if (once.has(w.offering_id)) dup.add(w.offering_id);
    once.add(w.offering_id);
  }
  const cards = input.filter((w) => {
    if (!w) return false;
    const id = w.offering_id, expected = group.get(id);
    if (expected === undefined) return true;
    return !block.has(id) && !dup.has(id) && expected === w.wildcard_group && W1_CODES.has(w.band_code)
      && (!stage.has(id) || stage.get(id) === w.band_code) && (w.school_score === null || scoreOk(w.school_score)) && gainOk(w.school_gain);
  });
  const screened: Campus = {
    ...base, items,
    ...(base.state === "ready" && !items.length ? { state: "unavailable" as const, reason: "comparison_unavailable" as const, eligible_campuses: 0, lower_percent: null, upper_percent: null } : {}),
    ...(wild ? { wildcards: { ...wild, cards, ...(input.length && !cards.length ? { state: "unavailable" as const } : {}) } } : {}),
  };
  const result = await personalCampus(screened);
  const campus = result.campus;
  if (!campus?.wildcards) return result;
  const kept = campus.wildcards.cards;
  // 서버 총수는 보이는 카드 수가 아니다. 대신 채울 학과를 만들지 않는다
  if (input.some((w) => w && group.has(w.offering_id)) && !kept.length)
    return { ...result, campus: { ...campus, wildcards: { ...campus.wildcards, state: "unavailable" as const } } };
  const notes = { ...result.notes };
  for (const w of kept) {
    const hint = W1_CAMPUS_HINT[w.offering_id];
    if (hint) notes[w.offering_id] = [notes[w.offering_id], hint].filter(Boolean).join(" · ");
  }
  return { ...result, notes };
}
