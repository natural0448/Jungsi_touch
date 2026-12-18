import "server-only";
// 개인용·전문가용 공통 명부(2026-12-18 하태성 님 결정). 자동 추천 제외(SKIP)·비교 제한(COMPONENT·UNALIGNED)
import { COMPONENT, SKIP, UNALIGNED } from "./personal-private.server";
const skip = new Set<string>(SKIP);
const component = new Set<string>(COMPONENT);
const unaligned = new Set<string>(UNALIGNED);
export function limited(id: string) {
  return component.has(id) ? "component" : unaligned.has(id) ? "axis" : undefined;
}
export function allowAuto(id: string) { return /^2027:[0-9]{10}$/.test(id) && !skip.has(id); }
/** 담은 학교들의 비교 제한(화면에 넘길 몫만). 브라우저 묶음으로 가는 화면은 이것만 받는다 */
export function limitsOf(ids: readonly string[]): Record<string, "component" | "axis"> {
  const out: Record<string, "component" | "axis"> = {};
  for (const id of ids) { const v = limited(id); if (v) out[id] = v; }
  return out;
}
