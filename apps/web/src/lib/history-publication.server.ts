import "server-only";
import type { HistoryExtra } from "./p1-years";
// 2026-12-14 담당자 회신17 답신 P5: 확인된 별도 입결(지난 학년도 전용 칸)을 학과 상세에 덧붙이는 서버 전용 표.
// 담당자 생성기가 운영 v14 판(지표 10개·같은 칸 중복 471개)과 형식이 달라 아직 만들지 못했다 → 빈 표(기존 표시 그대로).
// 생성물은 비공개 자료라 이 저장소에 넣지 않는다. 생성기가 맞춰지면 배포 직전에만 이 파일을 바꿔 끼운다.
type Entry = HistoryExtra & { portalNote?: HistoryExtra["extra"][number] };
const data: Record<string, Record<string, Entry>> = {};
export function verifiedHistory(pk: string): Record<string, Entry> {
  return data[pk] ?? {};
}
