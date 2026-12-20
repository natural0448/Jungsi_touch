import "server-only";
// 개인용·전문가용 공통 명부(2026-12-18 하태성 님 결정). 자동 추천 제외(SKIP)·비교 제한(COMPONENT·UNALIGNED)
import { COMPONENT, P4_OPEN, SKIP, UNALIGNED } from "./personal-private.server";
const skip = new Set<string>(SKIP);
const component = new Set<string>(COMPONENT);
const unaligned = new Set<string>(UNALIGNED);
const p4Open = new Set<string>(P4_OPEN);
export function limited(id: string) {
  return component.has(id) ? "component" : unaligned.has(id) ? "axis" : undefined;
}
/** 2026-12-21 서버 dep_r208: 4페이지 직접 조회(개인용) 상세에서만 단계를 보이는 행. 수능 성분 행은 "csat"(성분 비교 안내 유지), 비교축 행은 "open"(조건 안내 유지) */
export function limitedP4(id: string): "axis" | "component" | "csat" | "open" | undefined {
  const v = limited(id);
  if (!v || !p4Open.has(id)) return v;
  return v === "component" ? "csat" : "open";
}
export function allowAuto(id: string) { return /^2027:[0-9]{10}$/.test(id) && !skip.has(id); }
/** 담은 학교들의 비교 제한(화면에 넘길 몫만). 브라우저 묶음으로 가는 화면은 이것만 받는다 */
export function limitsOf(ids: readonly string[]): Record<string, "component" | "axis"> {
  const out: Record<string, "component" | "axis"> = {};
  for (const id of ids) { const v = limited(id); if (v) out[id] = v; }
  return out;
}
