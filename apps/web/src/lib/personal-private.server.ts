import "server-only";
// 담당자 비공개 배포 자료(회신28 후속 개인용 v4, 2026-12-16). 공개 저장소에는 빈 값만 두고, 배포 때 이 자리에 비공개 파일을 넣는다(ship 스크립트 b 단계)
export type WkTuple = [string, string, number, number | null, string | null, number | null, number, string, string, string | null, string | null, "small" | "cut" | "zero", string];
export const PRIVATE_LOADED: boolean = false;
export const SKIP: readonly string[] = [];
export const COMPONENT: readonly string[] = [];
export const UNALIGNED: readonly string[] = [];
export const BY_SCHOOL: Record<string, string[]> = {};
export const WK_MAP: Record<string, WkTuple> = {};
// 2026-12-19 담당자 후속(판정231·캠퍼스501): W1 분류 명부·보류(배포 때 비공개 파일로 채움)
export const W1_GROUP: Record<string, string> = {};
export const W1_HOLD: readonly string[] = [];
// 2026-12-21: 4페이지 직접 조회 상세에서만 가림을 푸는 행(배포 때 비공개 파일로 채움)
export const P4_OPEN: readonly string[] = [];
