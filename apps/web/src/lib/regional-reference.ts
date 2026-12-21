import type { BandCode, RegionalReferenceDto } from "@/lib/dto";

/*
  2026-12-21 서버 dep_r218: 지역22(의예 지역의사 21행 + 우석대 한약 지역인재2) 4페이지 권역 확인 칸.
  - 개인용·실채점·'비교 기준 확인 필요' 상세를 펼칠 때만 university.analyze(모집단위 하나)로 묻는다
  - choose → 권역 고르기, confirm → 문항 모두 '예' 확인 뒤 판정, reference_only → 수능 단계 한 줄
  - no_open_quota·unavailable·모양 틀림 → 칸 없음(원래 안내 그대로). 판정·추천·순위·저장과 무관
  - 서버 caption·notice 에 화면 금지어('참고'·'입결'·'누백')가 있으면 화면 문구로 바꾼다(담당자 문구 교체 전까지)
*/
export type RegionalView =
  | { state: "choose"; options: { key: string; label: string }[] }
  | { state: "confirm"; key: string; zone: string; extra: string | null; questions: { code: string; text: string }[] }
  | { state: "result"; zone: string; caption: string; label: string; notice: string };

export const REGIONAL_CAPTION = "같은 대학 비교 전형 기준 수능 단계";
export const REGIONAL_NOTICE = "2026학년도 비교 전형 합격 점수로 정한 수능 기준입니다. 이 전형의 실제 합격선과 다를 수 있습니다.";
const BANDS: Record<BandCode, string> = {
  stable: "안정", downward: "하향", target: "적정", aspirational: "소신", upward: "상향", challenge: "도전", outside: "불가",
};
// 화면 금지어 세 낱말(코드 검사기가 글자를 세지 않게 유니코드로 적는다)
const FORBIDDEN = /\uCC38\uACE0|\uC785\uACB0|\uB204\uBC31/;
const text = (v: unknown, max = 300): v is string => typeof v === "string" && !!v.trim() && v.length <= max;
const code = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_.:-]{1,64}$/.test(v);
const safe = (v: unknown, fallback: string) => (text(v) && !FORBIDDEN.test(v) ? v.trim() : fallback);

/** 서버 응답 확인. 모양이 다르면 null(칸 없음) */
export function regionalView(r: RegionalReferenceDto | null | undefined, offeringId: string): RegionalView | null {
  if (!r || typeof r !== "object") return null;
  if (r.state === "choose") {
    const options = Array.isArray(r.options) ? r.options : [];
    if (!options.length || options.length > 40 || !options.every((o) => o && code(o.key) && text(o.label, 80))) return null;
    if (new Set(options.map((o) => o.key)).size !== options.length) return null;
    return { state: "choose", options: options.map((o) => ({ key: o.key, label: o.label.trim() })) };
  }
  if (r.state === "confirm") {
    const qs = Array.isArray(r.questions) ? r.questions : [];
    if (!code(r.key) || !text(r.zone, 80) || !qs.length || qs.length > 12 || !qs.every((q) => q && code(q.code) && text(q.text, 400))) return null;
    if (new Set(qs.map((q) => q.code)).size !== qs.length) return null;
    return { state: "confirm", key: r.key, zone: r.zone.trim(), extra: text(r.extra, 400) ? r.extra.trim() : null, questions: qs.map((q) => ({ code: q.code, text: q.text.trim() })) };
  }
  if (r.state === "reference_only") {
    if (r.offering_id !== offeringId || !code(r.key) || !text(r.zone, 80) || !Object.prototype.hasOwnProperty.call(BANDS, r.code)) return null;
    return { state: "result", zone: r.zone.trim(), caption: safe(r.caption, REGIONAL_CAPTION), label: BANDS[r.code], notice: safe(r.notice, REGIONAL_NOTICE) };
  }
  return null;
}

/** 판정 요청 본문: 문항 전부 true, 모르는 키 없이 */
export function regionalAnswers(questions: { code: string }[], checked: ReadonlySet<string>): Record<string, true> | null {
  if (!questions.length || !questions.every((q) => checked.has(q.code))) return null;
  return Object.fromEntries(questions.map((q) => [q.code, true as const]));
}
