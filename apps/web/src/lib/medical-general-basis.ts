/*
  2026-11-27 대표님 결정: 지난 입시결과가 없는 의예과 47곳·약학·치의예 4곳(2027 신설 지역의사선발전형, 지역인재 등)은
  같은 대학 같은 학과 일반전형의 합격선을 기준으로 판정한다(서버 dep_r54 · 판정 묶음 v3o). 화면은 이 판정에 '일반전형 기준'을 함께 적는다.
  목록은 2027 PK 번호 - 1000000000.
*/
const MEDICAL_GENERAL = new Set([30, 1125, 1141, 1194, 3057, 7403, 8002, 10255, 10269, 10270, 10271, 10272, 10273, 10274, 10275, 10340, 10341, 10342, 10343, 10344, 10345, 10421, 10422, 10423, 10424, 10425, 10735, 10736, 10737, 10738, 10739, 10740, 10741, 10743, 10744, 10745, 10746, 10747, 10748, 10749, 10771, 10774, 10858, 10859, 10860, 10861, 10862, 10863, 10865, 10866, 10867]);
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
/** 일반전형 합격선을 빌려 판정한 행이면 꼬리표·설명, 아니면 null */
export function generalBasis(offeringId: string | null | undefined): { tag: string; note: string } | null {
  const n = pkNo(offeringId);
  if (n == null) return null;
  if (MEDICAL_GENERAL.has(n)) return { tag: MEDICAL_GENERAL_TAG, note: MEDICAL_GENERAL_NOTE };
  if (REGIONAL_SAME_UNIT.has(n)) return { tag: REGIONAL_SAME_UNIT_TAG, note: REGIONAL_SAME_UNIT_NOTE };
  return null;
}
export function isMedicalGeneralBasis(offeringId: string | null | undefined): boolean {
  return generalBasis(offeringId) != null;
}
