/*
  2026-12-08 회신59 후속(담당자 정책반영): 판정과 따로 보이는 수능 비교 표시(서버 reference_display.ts, v3ah 판).
  - reference_point: 2027 수능 기준점(여섯 문턱이 한 점수로 겹친 8개 모집단위). 서버가 분수 그대로 비교한 위·같음·아래만 쓴다.
    표시 점수는 소수 둘째 자리, 누백은 동점 포함 상위누백(2027 가채점 모형).
  - historical_refs: 과거 공식 입결(한양대 2026 공개 70%컷 53·원광대 인문 치의예·한의예 2025). 연도·출처와 함께 비교 영역에만.
    과거 값이라 2027 판정 문턱·합격선이 아니다.
  2026-12-09 회신61(담당자 v30, 서버 v3ai): 참고점·참고 범위 10행(basis=past_cut) — 지난 공식 컷을 2027 가채점 곡선으로 옮긴 점수.
    50%·70%컷이 다른 점수로 옮겨지면 범위(score~score_high, compare=within 가능). pct_basis strict 는 '그 점수 초과' 누백.
    누백은 소수 넷째 자리까지(회신59 기준점 누백이 100배로 보이던 것 고침).
  서버 응답 값만 옮긴다(이 파일은 계산하지 않는다).
*/
export type RefCompare = "above" | "equal" | "below" | "within";
export type ReferencePointDto = {
  label: string;
  basis?: "coincide" | "past_cut";
  score: string;
  score_high?: string;
  compare: RefCompare | null;
  top_percent?: string;
  top_percent_high?: string;
  pct_basis?: "inclusive" | "strict";
  source_year: number;
  source_cut50: string | null;
  source_cut70: string | null;
  note?: string | null;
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
export const COMPARE_WORD: Record<RefCompare, string> = { above: "기준점보다 높음", equal: "기준점과 같음", below: "기준점보다 낮음", within: "비교 범위 안" };
export const COMPARE_SHORT: Record<RefCompare, string> = { above: "기준점 위", equal: "기준점 동점", below: "기준점 아래", within: "비교 범위 안" };
/** 비교점·비교 범위(basis=past_cut) 비교 문구. 대표님 결정(11-22)대로 화면에 '참고'를 쓰지 않는다 */
/** 2026-12-13 서버 dep_r104: 실채점 판의 공식 입결 비교점(전남대 치의학 일반 1008) */
/** 서버가 보내는 라벨 값(비교용). 화면에는 FINAL_OFFICIAL_TEXT 를 보인다 */
export const FINAL_OFFICIAL_LABEL = "공식 입결 기준 수능 비교점";
export const FINAL_OFFICIAL_TEXT = "공식 입시결과 기준 수능 비교점";
/**
 * 2026-12-16 판정판 eq12(서버 dep_r135·dep_pro_r106): 이 학과 자체 컷이 아닌 비교점은 서버 label 을 제목으로 그대로 보인다('입결'만 바꿈).
 *  - new_unit_same_campus_department: 신설 모집단위(경북대 AI자율 10251 → 같은 캠퍼스 전자공학부)
 *  - regional_talent_same_university: eq11 지역의사 16행(같은 대학 지역인재)
 */
export const NEW_UNIT_NOTE = "new_unit_same_campus_department";
export const REGIONAL_TALENT_NOTE = "regional_talent_same_university";
const SERVER_LABEL_NOTES = new Set([NEW_UNIT_NOTE, REGIONAL_TALENT_NOTE]);
export function serverLabelText(label: string): string {
  return label.replace(/입결/g, "입시결과");
}
export function referenceNewUnitNote(year: number | null | undefined): string {
  return `신설 모집단위라 이 학과의 지난 입시결과가 없습니다. 같은 캠퍼스 비교 학과의 ${year ? `${year}학년도 ` : ""}70%컷 위치를 2027 수능 곡선에서 점수로 옮긴 비교값입니다. 이 학과의 지난 실적이 아니며, 판정 문턱·합격선이 아니고 자동 추천에는 쓰지 않습니다.`;
}
/** 근거 줄 머리. 신설 모집단위는 비교 학과의 컷임을 밝힌다 */
export function referenceSourceHead(p: Pick<ReferencePointDto, "note">): string {
  return p.note === NEW_UNIT_NOTE ? "근거(비교 학과)" : "근거";
}
export function referenceLabel(p: Pick<ReferencePointDto, "basis" | "score_high" | "label"> & { note?: string | null }): string {
  if (p.label === FINAL_OFFICIAL_LABEL) return FINAL_OFFICIAL_TEXT;
  if (p.note && SERVER_LABEL_NOTES.has(p.note) && p.label) return serverLabelText(p.label);
  // 2026-12-15 eq11 지역의사 16행 '같은 대학 지역인재 입결 기준 수능 비교' 등: 화면에는 '입결'을 쓰지 않는다(용어 통일 12-14)
  return p.basis !== "past_cut" ? p.label.replace(/입결/g, "입시결과") : p.score_high ? "2027 수능 비교 범위" : "2027 수능 비교점";
}
/** 비교 문구 */
export function compareWord(p: Pick<ReferencePointDto, "basis" | "score_high">, c: RefCompare): string {
  if (p.basis !== "past_cut") return COMPARE_WORD[c];
  const what = p.score_high ? "비교 범위" : "비교점";
  return c === "within" ? "비교 범위 안" : c === "above" ? `${what}보다 높음` : c === "below" ? `${what}보다 낮음` : `${what}과 같음`;
}
export function compareShort(p: Pick<ReferencePointDto, "basis" | "score_high">, c: RefCompare): string {
  if (p.basis !== "past_cut") return COMPARE_SHORT[c];
  return c === "within" ? "비교 범위 안" : c === "above" ? "비교점 위" : c === "below" ? "비교점 아래" : "비교점 동점";
}
export const REFERENCE_POINT_NOTE = "지난 공식 컷 두 개가 2027 가채점 곡선에서 같은 점수에 걸려 여섯 단계 경계가 한 점수로 모였습니다. 이 점수를 '수능 기준점' 하나로 보이고, 내 점수가 그보다 높은지·같은지·낮은지를 반올림 전 값으로 비교했습니다.";
export const REFERENCE_FINAL_OFFICIAL_NOTE = "대학이 공개한 지난해 최종등록 수능 70%컷을 그해 수능 곡선에서 상위 몇 %인지로 읽고, 같은 위치를 2027 수능 곡선에서 점수로 옮긴 값입니다. 이 학과의 판정은 이 비교점을 기준으로 나눈 7단계이며, 자동 추천과 와일드카드에는 넣지 않습니다.";
export const REFERENCE_PAST_NOTE = "대학이 공개한 지난 공식 컷을 그해 수능 곡선에서 상위 몇 %인지로 읽고, 같은 위치를 2027 가채점 곡선에서 점수로 옮긴 비교값입니다. 판정 문턱·합격선이 아니며 자동 추천에는 쓰지 않습니다.";
/**
 * 2026-12-09 회신61 합본(611PK): 근거 컷이 그해 대학 환산 만점(예: 1,000점)으로 적혀 있고 2027 비교점은 다른 척도(예: 100점 수능 반영분)인 행이 35곳이다.
 * 누백으로 옮긴 값이라 계산은 맞지만, 두 숫자를 나란히 두면 크기를 직접 견주게 된다. 크기가 5배 넘게 다르면 한 줄로 알린다(세명대처럼 꼬리표가 이미 설명하는 행은 뺀다)
 */
export const REFERENCE_SCALE_NOTE = "근거의 공개 컷은 그해 대학 환산 방식(만점이 다름)으로 적힌 값이라 위 비교점과 크기를 직접 견줄 수 없습니다. 비교점은 같은 위치(상위 %)를 2027 점수로 옮긴 값입니다.";
export function referenceScaleDiffers(p: { score: string; source_cut50?: string | null; source_cut70?: string | null; note?: string | null }): boolean {
  if (p.note === "scale_100_times_10") return false;
  const s = Number(p.score), c = Number(p.source_cut70 ?? p.source_cut50 ?? NaN);
  if (!(s > 0) || !(c > 0)) return false;
  const r = s / c;
  return r > 5 || r < 0.2;
}
/**
 * 2026-12-09 회신61 후속(611PK v13): 비교 범위의 두 누백은 레인마다 다른 곡선에서 읽은 값이라 위 점수 쪽 누백이 더 클 수도 있다.
 * 작은 값부터 보이고, 두 값이 같으면 한 값만 보인다(값은 이미 퍼센트 단위, 다시 곱하지 않음)
 */
export function rangePercentText(a: string, b: string): string {
  const v = (s: string) => (s.startsWith("<") ? 0 : Number(s));
  if (a === b) return `${a}%`;
  return v(a) <= v(b) ? `${a}%~${b}%` : `${b}%~${a}%`;
}
export const REFERENCE_NOTE_TEXT: Record<string, string> = {
  provisional_older_year: "최근 해 공개 컷이 없어 그 전 해(2024학년도) 공개 컷으로 만든 임시 비교값입니다.",
  csat_95_of_1000: "대학 공개 점수(1,000점) 중 수능 반영분(95%)만 옮겼습니다.",
  csat_excluding_attendance: "출결 등 수능 밖 점수를 뺀 수능 점수로 옮겼습니다.",
  scale_100_times_10: "대학 공개 점수(100점 척도)를 1,000점 척도로 바꿔 옮겼습니다.",
  // 2026-12-09 회신61 합본(담당자 전국 611PK, 서버 dep_r91): 비교점 235행 중 이 모집단위 자체 컷이 아닌 것
  same_campus_prior_track: "이 모집단위의 공개 컷이 없어 같은 대학 다른 전형의 지난 공개 컷을 옮긴 비교값입니다. 이 모집단위의 지원 자격·조건은 따로 확인하세요.",
  previous_group: "근거 연도에는 이 모집단위를 다른 모집군에서 선발했습니다. 그때의 공개 컷을 옮긴 비교값입니다.",
  // 2026-12-09 회신61 후속(611PK v13): 2027학년도에 두 모집단위가 합쳐진 행(우송대 AI·컴퓨터공학과)
  prior_merger: "이 모집단위는 2027학년도에 통합되었습니다. 통합 전 모집단위의 지난 공개 컷을 옮긴 비교값입니다.",
};
export const HISTORY_NOTE = "대학이 공개한 지난 입시결과(공식 70%컷)입니다. 2027 합격선이 아니며, 판정·자동 추천에는 쓰지 않습니다.";
export const HISTORY_CONDITIONAL_NOTE = "이 모집단위는 지난해 반영 방식이 조건부여서 올해와 그대로 견주기 어렵습니다. 올해 합격선과 같은 기준으로 보지 마세요.";
