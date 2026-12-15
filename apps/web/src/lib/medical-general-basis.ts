/*
  2026-11-27 대표님 결정: 지난 입시결과가 없는 의예과 47곳·약학·치의예 4곳(2027 신설 지역의사선발전형, 지역인재 등)은
  같은 대학 같은 학과 일반전형의 합격선을 기준으로 판정한다(서버 dep_r54 · 판정 묶음 v3o). 화면은 이 판정에 '일반전형 기준'을 함께 적는다.
  목록은 2027 PK 번호 - 1000000000.
*/
// 실채점의 별도 참조는 가채점의 일반전형 표시 목록에서 분리한다.
const LEGACY_REFERENCE = new Set([10255, 10340, 10341, 10342, 10343, 10344, 10345, 10743, 10744, 10745, 10746, 10747, 10748, 10749, 10865, 10866, 10867]);
const MEDICAL_GENERAL = new Set([1125, 1141, 1194, 3057, 7403, 8002, 10269, 10270, 10271, 10272, 10273, 10274, 10275, 10421, 10422, 10423, 10424, 10425, 10771, 10774]);
/*
  2026-12-06 회신53(담당자 R52·R53): 지역인재 4행(강원대 7954, 동국대(WISE) 8502, 우석대 9780·9781)은
  지역인재 자체 컷을 판정판에 두지 않고 같은 모집단위 일반전형 기준점을 빌려 판정한다. 화면은 '동일 모집단위 일반전형 기준'.
*/
const REGIONAL_SAME_UNIT = new Set([7954, 8502, 9780, 9781]);
function pkNo(offeringId: string | null | undefined): number | null {
  const m = /^2027:(\d+)$/.exec(offeringId ?? "");
  return m ? Number(m[1]) - 1000000000 : null;
}
export const MEDICAL_GENERAL_TAG = "일반전형 기준";
export const MEDICAL_GENERAL_NOTE = "이 전형은 지난 입시결과가 없어(2027학년도 신설 등), 같은 대학 같은 학과 일반전형의 합격선을 기준으로 판정했습니다. 이 전형의 실제 합격선과는 다를 수 있습니다.";
export const REGIONAL_SAME_UNIT_TAG = "동일 모집단위 일반전형 기준";
export const REGIONAL_SAME_UNIT_NOTE = "이 지역인재 전형은 같은 모집단위 일반전형의 합격선을 기준으로 판정했습니다. 지역인재 전형 자체의 합격선과는 다를 수 있습니다.";
/*
  2026-12-08 회신59 후속(담당자 정책반영, 서버 v3ah): 자기 행 문턱으로 판정하되 지원 자격(권역·지역)은 따로 확인하는 행.
  - 강원대(강릉) 치의예 지역인재 0030: 같은 곡선의 일반전형 0029 기준선(출처 전형 '수능(다군 일반)')
  - 지역의사 20행(대구가톨릭 10088~10094·연세 미래 10735~10741·전북 10858~10863): 같은 학과 지역인재 기준 + 안정~도전 폭의 10%
  - 동아대 지역의사제 6행(10465~10470): 승인된 수능 기준값
  자격을 확인하지 못해 자동 추천에는 넣지 않는다(서버 medical_auto_guard.ts).
*/
const REGIONAL_TALENT_GENERAL = new Set([30]);
const REGIONAL_DOCTOR = new Set([10088, 10089, 10090, 10091, 10092, 10093, 10094, 10735, 10736, 10737, 10738, 10739, 10740, 10741, 10858, 10859, 10860, 10861, 10862, 10863]);
const DONGA_REGIONAL = new Set([10465, 10466, 10467, 10468, 10469, 10470]);
// 2026-12-09 회신61(담당자 v30 78): 인하대 지역의사 10805~10810·아주대 지역의사 9755~9760 — 권역 자격·양수 이월이 확인되기 전까지 자동 추천 후보 아님(서버 가드), 화면은 권역 자격 확인 안내
const INHA_AJOU_REGIONAL = new Set([9755, 9756, 9757, 9758, 9759, 9760, 10805, 10806, 10807, 10808, 10809, 10810]);
export const REGIONAL_TALENT_GENERAL_TAG = "일반전형 기준 · 수능 비교";
export const REGIONAL_TALENT_GENERAL_NOTE = "이 지역인재 전형은 자체 근거가 없어 같은 대학·캠퍼스·학과 일반전형(출처 전형: 수능(다군 일반), 2026 공개 50%컷 980.25·70%컷 979.75)의 2027 수능 기준선을 같은 곡선에서 그대로 썼습니다. 지역인재 지원 자격은 따로 확인하세요.";
export const REGIONAL_DOCTOR_TAG = "지역의사 수능 기준";
export const REGIONAL_DOCTOR_NOTE = "2027학년도 신설 지역의사 전형이라, 같은 대학 같은 학과 지역인재 전형 기준에서 안정~도전 위치(상위 %) 폭의 10%만큼 넓힌 뒤 이 전형의 2027 곡선에서 점수로 읽은 수능 기준입니다. 권역·지역 지원 자격은 따로 확인하세요.";
export const DONGA_REGIONAL_TAG = "지역의사제 수능 기준";
export const DONGA_REGIONAL_NOTE = "승인된 지역의사제 수능 기준으로 수능 점수만 비교했습니다. 권역 지원 자격은 따로 확인하세요.";
export const REGIONAL_ELIGIBILITY_NOTE = "권역·지역 지원 자격은 성적으로 확인할 수 없어 모집요강에서 직접 확인해야 합니다. 확인되지 않은 자격을 충족으로 보지 않아 자동 추천에는 넣지 않았습니다(검색·비교에서는 위 수능 판정을 그대로 볼 수 있습니다).";
export function regionalEligibilityNote(id: string): string {
  if (id === "2027:1000010255") return "이 권역의 최종 이월 인원이 1명 이상이고 권역·지원 요건까지 확인된 경우에만 비교합니다. 자동 추천에는 포함하지 않습니다.";
  return REGIONAL_ELIGIBILITY_NOTE;
}
/** 수능 판정과 별도로 권역·지역 자격 확인이 필요한 행인가(회신59 후속) */
export function needsRegionalEligibility(offeringId: string | null | undefined): boolean {
  const n = pkNo(offeringId);
  return n != null && (LEGACY_REFERENCE.has(n) || REGIONAL_TALENT_GENERAL.has(n) || REGIONAL_DOCTOR.has(n) || DONGA_REGIONAL.has(n) || INHA_AJOU_REGIONAL.has(n));
}
/** 일반전형 합격선을 빌려 판정한 행이면 꼬리표·설명, 아니면 null */
/** ref: 판정 행의 비교점(reference_point). eq11 지역의사 16행 구분에 쓴다 */
export function generalBasis(offeringId: string | null | undefined, final?: boolean, ref?: { label?: string | null; source_year?: number | null } | null): { tag: string; note: string } | null {
  const n = pkNo(offeringId);
  if (n == null) return null;
  if (LEGACY_REFERENCE.has(n) && n !== 10255 && ref?.label === REGIONAL_SELF_LABEL) return { tag: REGIONAL_SELF_TAG, note: regionalSelfNote(ref.source_year) };
  if (LEGACY_REFERENCE.has(n)) {
    if (final === false) return { tag: MEDICAL_GENERAL_TAG, note: MEDICAL_GENERAL_NOTE };
    if (final === true && n === 10255) return {
      tag: "지역인재 입시결과 기준 · 수능 비교",
      note: "경상국립대 의예과 지역인재 입시결과를 기준으로 안정부터 도전까지의 위치(상위 %) 구간 폭의 10%만큼 하향 이동했습니다. 지역의사 전형의 수능 성분만 비교합니다."
    };
    return { tag: "지역의사 수능 비교", note: "신설 전형의 수능 성분 비교입니다. 권역별 모집인원과 지원 자격을 확인하세요." };
  }
  if (REGIONAL_TALENT_GENERAL.has(n)) return { tag: REGIONAL_TALENT_GENERAL_TAG, note: REGIONAL_TALENT_GENERAL_NOTE };
  if (REGIONAL_DOCTOR.has(n)) return { tag: REGIONAL_DOCTOR_TAG, note: REGIONAL_DOCTOR_NOTE };
  if (DONGA_REGIONAL.has(n)) return { tag: DONGA_REGIONAL_TAG, note: DONGA_REGIONAL_NOTE };
  if (MEDICAL_GENERAL.has(n)) return { tag: MEDICAL_GENERAL_TAG, note: MEDICAL_GENERAL_NOTE };
  if (REGIONAL_SAME_UNIT.has(n)) return { tag: REGIONAL_SAME_UNIT_TAG, note: REGIONAL_SAME_UNIT_NOTE };
  return null;
}
/*
  2026-12-15 판정판 eq11(서버 dep_r127·dep_pro_r94): 지역의사 16행(고신 10340~10345·영남 10743~10749·제주 10865~10867)은
  일반전형 행을 빌리지 않고 같은 대학 지역인재 입시결과 기준 자기 행 경계로 판정한다(자동 추천·W1 제외).
  판 버전은 판정 행에 따로 오지 않아, eq11 판만 보내는 비교점 이름(reference_point.label)으로 가른다. eq10 으로 되돌리면 옛 꼬리표
*/
export const REGIONAL_SELF_LABEL = "같은 대학 지역인재 입결 기준 수능 비교";
export const REGIONAL_SELF_TAG = "지역인재 입시결과 기준";
export function regionalSelfNote(year: number | null | undefined): string {
  return `2027학년도 신설 지역의사 전형이라 일반전형 합격선을 빌리지 않고, 같은 대학 지역인재 전형의 지난 입시결과${year ? `(${year}학년도)` : ""}를 기준으로 판정했습니다. 권역·지역 지원 자격은 따로 확인하세요. 자동 추천과 와일드카드에는 넣지 않습니다.`;
}

export function isMedicalGeneralBasis(offeringId: string | null | undefined): boolean {
  return generalBasis(offeringId) != null;
}
