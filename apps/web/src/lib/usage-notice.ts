/** 분석 결과 화면·인쇄본 아래의 이용 제한 안내(2026-12-27, 이용약관 제10조). 화면은 약관 링크, 인쇄본은 글자만 */
export const USAGE_NOTICE = "이 화면의 분석 결과는 회원 본인만 이용할 수 있습니다. 공유, 자동 수집, AI 학습·증류에 이용하는 것은 금지되며 법적 조치 대상이 됩니다";
/** 전문가용: 선생님이 학생 결과를 보고 학생용 인쇄본을 건네는 쓰임에 맞춘 문구(2026-12-27 사용자 결정) */
export const USAGE_NOTICE_PRO = "이 화면의 분석 결과는 담당 선생님과 해당 학생의 상담에만 이용할 수 있습니다. 그 밖의 공유, 자동 수집, AI 학습·증류에 이용하는 것은 금지되며 법적 조치 대상이 됩니다";
export const USAGE_TERMS = "이용약관 제10조";
export const USAGE_NOTICE_PRINT = `${USAGE_NOTICE}(${USAGE_TERMS}).`;
export const USAGE_NOTICE_PRO_PRINT = `${USAGE_NOTICE_PRO}(${USAGE_TERMS}).`;

/** 화면 아래 안내를 보일 주소인지. 인쇄 화면은 인쇄본 안에 따로 적으므로 뺀다 */
export function showsUsageNotice(pathname: string): boolean {
  const p = pathname.replace(/^\/jeongsi(?=\/|$)/, "").replace(/\/$/, "");
  if (p.endsWith("/print")) return false;
  return /^\/admissions\/(possibilities|favorable)$/.test(p) || /^\/reports\/me(\/final)?$/.test(p) || /^\/pro\/students\/[^/]+(\/(favorable|possibilities|report))?$/.test(p);
}

/** 화면에 보일 문구. 전문가용(/pro)만 따로 */
export function usageNoticeFor(pathname: string): string {
  return /^(\/jeongsi)?\/pro(\/|$)/.test(pathname) ? USAGE_NOTICE_PRO : USAGE_NOTICE;
}
