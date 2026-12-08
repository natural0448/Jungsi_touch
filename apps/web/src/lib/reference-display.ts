/*
  2026-12-08 회신59 후속(담당자 정책반영): 판정과 따로 보이는 수능 비교 표시(서버 reference_display.ts, v3ah 판).
  - reference_point: 2027 수능 기준점(여섯 문턱이 한 점수로 겹친 8개 모집단위). 서버가 분수 그대로 비교한 위·같음·아래만 쓴다.
    표시 점수는 소수 둘째 자리, 누백은 동점 포함 상위누백(2027 가채점 모형).
  - historical_refs: 과거 공식 입결(한양대 2026 공개 70%컷 53·원광대 인문 치의예·한의예 2025). 연도·출처와 함께 비교 영역에만.
    과거 값이라 2027 판정 문턱·합격선이 아니다.
  서버 응답 값만 옮긴다(이 파일은 계산하지 않는다).
*/
export type ReferencePointDto = {
  label: string;
  score: string;
  compare: "above" | "equal" | "below" | null;
  top_percent?: string;
  source_year: number;
  source_cut50: string;
  source_cut70: string;
};
export type HistoricalRefDto = {
  year: number;
  statistic: string;
  score: string;
  top_percent?: string | null;
  kind: "reference" | "conditional";
  cohort: string | null;
  source: string;
};
export const COMPARE_WORD: Record<"above" | "equal" | "below", string> = { above: "기준점보다 높음", equal: "기준점과 같음", below: "기준점보다 낮음" };
export const COMPARE_SHORT: Record<"above" | "equal" | "below", string> = { above: "기준점 위", equal: "기준점 동점", below: "기준점 아래" };
export const REFERENCE_POINT_NOTE = "지난 공식 컷 두 개가 2027 가채점 곡선에서 같은 점수에 걸려 여섯 단계 경계가 한 점수로 모였습니다. 이 점수를 '수능 기준점' 하나로 보이고, 내 점수가 그보다 높은지·같은지·낮은지를 반올림 전 값으로 비교했습니다.";
export const HISTORY_NOTE = "대학이 공개한 지난 입시결과(공식 70%컷)입니다. 2027 합격선이 아니며, 판정·자동 추천에는 쓰지 않습니다.";
export const HISTORY_CONDITIONAL_NOTE = "이 모집단위는 지난해 반영 방식이 조건부여서 올해와 그대로 견주기 어렵습니다. 올해 합격선과 같은 기준으로 보지 마세요.";
