/*
  '성적 입력' 화면 과목별 결과 위의 '성적 정정' 칸(2026-12-23 하태성 님 지적: 버튼을 찾기 어렵고 관리자 계정에는 안 보인다).
  어떤 칸을 보일지만 정한다. 요청 가능 여부는 lib/correction canRequestCorrection, 횟수의 최종 판단은 서버다.
*/
export type CorrectionEntryKind = "request" | "pending" | "returned" | "granted" | "used" | "preview";

export function correctionEntry(x: {
  limitMode: "stage_rights" | "preview_exempt"; stageOpen: boolean; can: boolean; latest: "pending" | "returned" | "approved" | null;
  initialRemaining: number; granted: number; used: number; exhausted: boolean;
}): CorrectionEntryKind | null {
  if (!x.stageOpen) return null;
  if (x.limitMode === "preview_exempt") return "preview";
  if (x.initialRemaining > 0) return null;
  if (x.granted > x.used) return "granted";
  if (x.exhausted) return "used";
  if (x.latest === "pending") return "pending";
  if (x.can) return x.latest === "returned" ? "returned" : "request";
  return null;
}
