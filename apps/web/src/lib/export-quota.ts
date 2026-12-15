import type { ExportQuotaDto } from "@/lib/dto";

/*
  일반 회원 리포트 출력 횟수(2026-12-16 하태성 님 결정, 서버 dep_r131q).
  2027 시즌 5번, 다시 채워지지 않는다. 같은 리포트의 같은 판을 다시 출력하면 세지 않는다(printed).
  서버가 기록을 못 읽으면 export_quota 가 없다 — 그때는 안내만 빼고 출력은 그대로.
  전문가용은 해당 없다
*/
export function quotaOf(x: unknown): ExportQuotaDto | null {
  if (!x || typeof x !== "object") return null;
  const q = x as Record<string, unknown>;
  const n = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  if (!n(q.limit) || !n(q.used) || !n(q.remaining) || (q.limit as number) < 1) return null;
  return { limit: q.limit as number, used: q.used as number, remaining: Math.min(q.remaining as number, q.limit as number), printed: q.printed === true, charged: q.charged === true };
}

/** 지금 판을 새로 출력할 수 없다(다 썼고 이미 출력한 판도 아님) */
export const exportBlocked = (q: ExportQuotaDto) => q.remaining <= 0 && !q.printed;
export const exportUsedUp = (q: { limit: number }) => `리포트 출력 ${q.limit}번을 모두 사용했습니다.`;
/** 출력 버튼 확인 창 문구 */
export function exportConfirmText(q: ExportQuotaDto): string {
  if (q.printed) return `이미 출력한 내용입니다. 다시 출력해도 횟수가 줄지 않습니다. (${q.limit}번 중 ${q.remaining}번 남음)`;
  if (exportBlocked(q)) return exportUsedUp(q);
  return `리포트 출력은 ${q.limit}번 중 ${q.remaining}번 남았습니다. 출력하면 ${q.remaining - 1}번 남습니다.`;
}
/** 출력 버튼 옆 상시 표시 */
export const exportBadge = (q: ExportQuotaDto) => `출력 ${q.limit}번 중 ${q.remaining}번 남음`;
/** 인쇄 화면(화면 전용): 이번에 센 출력 */
export const exportChargedText = (q: ExportQuotaDto) => `이번 출력으로 ${q.limit}번 중 ${q.remaining}번 남았습니다`;
