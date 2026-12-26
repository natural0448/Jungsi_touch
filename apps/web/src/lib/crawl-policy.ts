/** Cooperative indexing directives; authentication and result authorization remain independent. */
export const CRAWL_ROBOTS = "noindex, nofollow, noarchive, nosnippet";
/** 분석 결과 화면(3~5페이지·리포트·인쇄본)의 meta robots. 인공지능 학습 수집 거부를 더한다(2026-12-27 이용약관 제10조) */
export const RESULT_ROBOTS = `${CRAWL_ROBOTS}, noai, noimageai`;
