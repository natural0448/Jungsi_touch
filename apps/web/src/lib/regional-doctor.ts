/*
  2026-12-22 하태성 님 지시(서버 세션 전달): 지역의사 전형(전형명에 '지역의사', 전국 138행)은
  성적 입력에 거주지 칸이 없어 화면 판정이 거주·출신 요건을 확인하지 않는다. 단계는 그대로 두고 안내만 붙인다.
*/
export const REGIONAL_DOCTOR_TAG = "거주·출신 요건";
export const REGIONAL_DOCTOR_NOTICE = "해당 권역 거주·출신 요건을 갖춘 경우에만 지원 가능. 판정은 수능 점수 기준이며 요건 충족 여부는 확인하지 않음.";
export const isRegionalDoctor = (track: string | null | undefined) => typeof track === "string" && track.includes("지역의사");
