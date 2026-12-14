/*
  가톨릭관동대 2026 공식 입결(담당자 회신 11-30, 관동대 8PK v3y 정정). 4페이지 수능 상세·리포트(같은 상세 카드)에
  '2026학년도 최종등록자 대학 수능 환산 70%컷'을 원문 쪽과 함께 보인다. 판정 보류 중이어도 출처와 함께 보인다.
  지역의사 6행은 2027 신규 전형이라 같은 전형의 2026 입결이 없다(998.00은 지역인재 관측값이며 지역의사 값이 아니다).
*/
const SRC = "https://ipsi.cku.ac.kr/bbs/iphak/1060/150802/download.do";
export type CkuHistory = { score: string | null; page: number | null; url: string | null; reason: string | null };
const NEW_TRACK = "신규 전형 · 같은 전형의 과거 입시결과 없음";
const ROWS: Record<string, CkuHistory> = {
  "1000002495": { score: "1,003.56", page: 36, url: `${SRC}#page=36`, reason: null },
  "1000008211": { score: "998.00", page: 38, url: `${SRC}#page=38`, reason: null },
  ...Object.fromEntries(["1000010193", "1000010194", "1000010195", "1000010196", "1000010197", "1000010198"].map((pk) => [pk, { score: null, page: null, url: null, reason: NEW_TRACK }])),
};
/** 2027 모집행 PK(2027:… 또는 숫자만)로 찾는다. 다른 학년도·다른 학교는 null */
export function ckuOfficialHistory(offeringId: string): CkuHistory | null {
  if (!offeringId.startsWith("2027:")) return null;
  return ROWS[offeringId.slice(5)] ?? null;
}
