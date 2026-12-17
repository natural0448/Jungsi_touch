export type CampusTargetOfferingDto = {
  offering_id: string;
  department_name: string;
  /** stable: 2026-12-14 최상위권 넓힌 범위(widened)에서만 */
  judgment: "target" | "aspirational" | "upward" | "stable";
  /** 2026-12-02 서버 dep_r71: 계열 묶음·학과 줄용(학과명·모집군 가/나/다·전형). 이전 응답에는 없다 */
  department?: string;
  group?: string | null;
  track?: string | null;
};

/** 2026-12-12 서버 dep_r100: 실채점 와일드카드(W1). 실채점 성적에만 온다 */
export type FinalWildcardsDto = {
  state: "ready" | "unavailable";
  eligible: number;
  roster_size: number;
  cards: {
    offering_id: string;
    wildcard_group: string;
    /** stable: 2026-12-14 적정·소신·상향이 4장이 안 될 때 채운 의약 계열 안정 학과 */
    band_code: "target" | "aspirational" | "upward" | "stable";
    band_label: string;
    school_gain: string;
    school_score: string | null;
    university_name: string | null;
    campus: string | null;
    department: string | null;
    group: string | null;
    track: string | null;
  }[];
};

export type CampusRecommendationDto = {
  state: "ready" | "no_match" | "unavailable";
  reason: "basis_unavailable" | "comparison_unavailable" | null;
  lower_percent: string | null;
  upper_percent: string | null;
  eligible_campuses: number;
  items: {
    campus_key: string;
    campus_name: string;
    mean_top_percent: string;
    offering_id: string;
    department_name: string;
    advantage_delta_pp: string;
    target_offerings: CampusTargetOfferingDto[];
    /** 2026-12-04 서버 dep_r78: 일반 평균인지 메디컬 계열(의학·치의학·한의학·약학·수의학) 평균인지. 이전 응답에는 없다 */
    scope?: string;
    scope_label?: string;
  }[];
  wildcards?: FinalWildcardsDto;
  /** 2026-12-12 서버 dep_r101: 환산이 유리한 캠퍼스가 없으면 덜 불리한 순(least_unfavorable) */
  order_basis?: "favorable" | "least_unfavorable";
  /** 2026-12-14 서버 dep_r116(하태성 님 결정): 최상위권이 기본 범위에서 0곳이라 범위를 넓히고 안정 학과까지 찾은 결과 */
  widened?: boolean;
  /** 2026-12-14 서버 dep_r118: 추천·와일드카드 고르는 규칙 판(2: 위쪽 경계가 빈 판정은 자동 추천에서 뺌) */
  rules?: number;
  /** 2026-12-13 서버 dep_r104(대표 승인): 학교별 곡선으로 평균을 낸 일반 캠퍼스(가나다순). 추천·순위에 안 들어가고 이름·검색 연결만 */
  reference_campuses?: { campus_key: string; campus_name: string; search_department?: string }[];
};

/**
 * 2026-12-02 대표 결정: 응답에 캠퍼스 추천 칸이 오면(서버 스위치가 이 회원에게 켜짐) 기본 추천 자리는 이것으로 바뀐다.
 * 형식이 어긋나거나 일부만 온 값은 기존 도전·핵심·여유로 대신하지 않고 '불러오지 못함'(unavailable)으로 돌린다.
 * 칸이 아예 없으면(스위치 꺼짐) null — 화면은 지금까지의 목록 그대로.
 */
/** 화면이 아는 지금 규칙 판. 저장된 결과가 이보다 옛 판이면 전문가용 ②가 한 번 다시 찾는다 */
export const CAMPUS_RULES = 6; // 2026-12-17 서버 dep_r158·dep_pro_r125(전국 실채점 3P 판정·4P 추천·W1 일치). 5: 12-15 dep_r128 G04

/** 추천 범위 문구. 2026-12-15 서버 dep_r128(G04): 상위권은 아래쪽이 0이 되므로 '상위 0%~'가 아니라 '상위 x% 이내' */
export function campusRangeText(lower: string, upper: string): string {
  const pp = (v: string) => v.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  return pp(lower) === "0" ? `상위 ${pp(upper)}% 이내` : `상위 ${pp(lower)}%~${pp(upper)}%`;
}

export function currentCampusRecommendation(value: CampusRecommendationDto | null | undefined): CampusRecommendationDto | null {
  if (value === undefined || value === null) return null;
  const broken: CampusRecommendationDto = { state: "unavailable", reason: "comparison_unavailable", lower_percent: null, upper_percent: null, eligible_campuses: 0, items: [] };
  if (typeof value !== "object" || !Array.isArray(value.items)) return broken;
  if (value.state === "unavailable" || value.state === "no_match") {
    return value.items.length === 0 ? value : broken;
  }
  if (value.state !== "ready" || value.items.length === 0) return broken;
  return value.items.every((item) =>
    item !== null && Array.isArray(item.target_offerings) && item.target_offerings.length > 0 &&
    item.target_offerings.every((offering) => offering !== null &&
      (offering.judgment === "target" || offering.judgment === "aspirational" || offering.judgment === "upward" ||
        (offering.judgment === "stable" && value.widened === true))))
    ? value : broken;
}

/**
 * 2026-12-16 담당자 회신28 후속 09-1~4: 전문가용 ② 저장본을 열 때 다시 찾을지·옛 추천을 보일지.
 * - 옛 규칙 판(rules < CAMPUS_RULES)이고 담당 교사면 한 번 다시 찾는다(no_match·unavailable 포함). 2026-12-17 규칙 6부터는 다시 찾는 동안·실패해도 옛 추천·카드를 감춘다
 * - 옛 규칙 판인데 읽기 전용(담당 교사 아님·전문가 실채점 꺼짐)이면 다시 찾지 않고 옛 추천·카드도 감춘다
 * - 지금 판이면(widened 와 상관없이) 다시 찾지 않는다
 * 다시 찾기 횟수(성적·규칙 판마다 한 번)는 AutoFind 가 sessionStorage 로 막는다
 */
export function proCampusRefind(campus: CampusRecommendationDto | null, o: { final: boolean; canEdit: boolean; enabled: boolean }, rulesNow: number = CAMPUS_RULES): { refind: boolean; hideOld: boolean } {
  if (!o.final || !campus || (campus.rules ?? 0) >= rulesNow) return { refind: false, hideOld: false };
  if (!o.canEdit || !o.enabled) return { refind: false, hideOld: true };
  return { refind: true, hideOld: true };
}
