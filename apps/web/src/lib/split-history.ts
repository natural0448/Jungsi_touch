/**
 * 분리 전 학과 결과(2026-12-26 하태성 님 A안): 옛 학과 하나가 나뉘어 생긴 학과 19곳은 서버 연결이 없어 지난 학년도 칸이 비었다.
 * 목록의 학년도에만 옛 학과의 1페이지 행을 보이고, 화면마다 '분리 전'을 붙인다. 공개 학과 이름만 담는다.
 */
export type SplitYear = { year: number; from_pk: string; from_unit: string; campus: string | null; track: string | null; group: string | null };
type SplitUnit = { unit27: string; years: SplitYear[] };
const BY_PK = new Map<string, SplitUnit>([
  // 국립군산대학교
  ["1000000467", { unit27: "법경찰학과", years: [{ year: 2024, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2025, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2026, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 국립군산대학교
  ["1000010123", { unit27: "행정학과", years: [{ year: 2024, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2025, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2026, from_pk: "1000011022", from_unit: "법행정경찰학부", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 국립창원대학교
  ["1000008035", { unit27: "첨단소재융합공학과", years: [{ year: 2024, from_pk: "1000008034", from_unit: "신소재공학부", campus: null, track: "수능(일반학생전형)", group: "가" }, { year: 2025, from_pk: "1000008034", from_unit: "신소재공학부", campus: null, track: "수능(일반학생전형)", group: "가" }] }],
  // 국립한국교통대학교
  ["1000010122", { unit27: "생명공학과", years: [{ year: 2024, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2025, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2026, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 국립한국교통대학교
  ["1000010121", { unit27: "식품영양학과", years: [{ year: 2024, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2025, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }, { year: 2026, from_pk: "1000001553", from_unit: "식품생명학부", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 대진대학교
  ["1000010414", { unit27: "스마트시티·환경공학과", years: [{ year: 2025, from_pk: "1000006992", from_unit: "스마트건설환경공학과", campus: null, track: "수능(일반학생전형)", group: "나" }, { year: 2026, from_pk: "1000006992", from_unit: "스마트건설환경공학과", campus: null, track: "수능(일반학생전형)", group: "나" }] }],
  // 배재대학교
  ["1000010485", { unit27: "공연예술학부(영화영상학 연기)", years: [{ year: 2025, from_pk: "1000008622", from_unit: "공연예술학과", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 배재대학교
  ["1000010484", { unit27: "공연예술학부(영화영상학 연출 및 스텝)", years: [{ year: 2025, from_pk: "1000008622", from_unit: "공연예술학과", campus: null, track: "수능(일반전형)", group: "다" }] }],
  // 부산대학교
  ["1000010544", { unit27: "데이터사이언스학부", years: [{ year: 2024, from_pk: "1000000708", from_unit: "의생명융합공학부", campus: null, track: "수능(수능전형)", group: "나" }, { year: 2025, from_pk: "1000000708", from_unit: "의생명융합공학부", campus: null, track: "수능(수능전형)", group: "나" }, { year: 2026, from_pk: "1000000708", from_unit: "의생명융합공학부", campus: null, track: "수능(수능전형)", group: "나" }] }],
  // 서울시립대학교
  ["1000006550", { unit27: "자유전공학부(자연)", years: [{ year: 2024, from_pk: "1000006549", from_unit: "자유전공학부", campus: null, track: "수능(일반전형)", group: "가" }] }],
  // 성신여자대학교
  ["1000010654", { unit27: "융합AI반도체공학과", years: [{ year: 2024, from_pk: "1000003843", from_unit: "AI융합학부", campus: null, track: "수능(일반학생)", group: "나" }, { year: 2025, from_pk: "1000003843", from_unit: "AI융합학부", campus: null, track: "수능(일반학생)", group: "나" }, { year: 2026, from_pk: "1000003843", from_unit: "AI융합학부", campus: null, track: "수능(일반학생)", group: "가" }] }],
  // 신라대학교
  ["1000008717", { unit27: "응급구조학과", years: [{ year: 2025, from_pk: "1000004158", from_unit: "소방안전·응급구조학과", campus: null, track: "수능(일반학생전형)", group: "나" }] }],
  // 우송대학교
  ["1000008996", { unit27: "동물관리학부 토탈펫케어학과", years: [{ year: 2024, from_pk: "1000005900", from_unit: "동물의료관리학과", campus: null, track: "수능[일반전형]", group: "다" }] }],
  // 인제대학교
  ["1000008799", { unit27: "사회과학계열", years: [{ year: 2025, from_pk: "1000008797", from_unit: "사회과학・경영계열", campus: null, track: "수능(수능전형)", group: "가" }] }],
  // 인하대학교
  ["1000007506", { unit27: "자유전공융합학부(자연)", years: [{ year: 2024, from_pk: "1000007505", from_unit: "자유전공학부", campus: null, track: "수능(일반)", group: "가" }] }],
  // 충남대학교
  ["1000010945", { unit27: "동물바이오시스템과학과", years: [{ year: 2024, from_pk: "1000001302", from_unit: "동물자원과학부", campus: null, track: "수능(일반전형)", group: "가" }] }],
  // 한국기술교육대학교
  ["1000008856", { unit27: "공학융합계열", years: [{ year: 2024, from_pk: "1000008855", from_unit: "공학계열", campus: null, track: "수능(일반전형)", group: "가" }, { year: 2025, from_pk: "1000008855", from_unit: "공학계열", campus: null, track: "수능(일반전형)", group: "가" }] }],
  // 한국외국어대학교
  ["1000007574", { unit27: "언어인지과학과", years: [{ year: 2024, from_pk: "1000007570", from_unit: "인문과학계열", campus: null, track: "수능(일반전형)", group: "나" }] }],
  // 한국외국어대학교
  ["1000007584", { unit27: "철학과", years: [{ year: 2024, from_pk: "1000007570", from_unit: "인문과학계열", campus: null, track: "수능(일반전형)", group: "나" }] }],
]);

/** pk27: 번호만('1000010544') 또는 모집단위 번호('2027:1000010544') */
export const splitUnit = (pk27: string): SplitUnit | null => BY_PK.get(pk27.replace(/^2027:/, "")) ?? null;
export const splitYear = (pk27: string, year: number): SplitYear | null => splitUnit(pk27)?.years.find((y) => y.year === year) ?? null;

/** [2024,2025,2026] → '2024~2026', [2024,2025] → '2024·2025' */
export function yearsText(years: readonly number[]): string {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const run = ys.length >= 3 && ys.every((y, i) => i === 0 || y === ys[i - 1] + 1);
  return run ? `${ys[0]}~${ys[ys.length - 1]}` : ys.join("·");
}
const eun = (w: string) => {
  const c = w.replace(/\([^)]*\)\s*$/, "").trim().slice(-1).charCodeAt(0) - 0xac00;
  return `${w}${c >= 0 && c <= 11171 && c % 28 !== 0 ? "은" : "는"}`;
};
/** 표 아래 각주 */
export const splitFootnote = (years: readonly number[], fromUnit: string) => `${yearsText(years)} 결과는 분리 전 ${fromUnit}의 결과입니다.`;
/**
 * 표 위 안내. '2027학년도에 새로 생긴 학과'는 2026 결과까지 옛 학과 것인 학과에만 쓴다.
 * 2024·2025만 옛 학과인 곳은 2025·2026에 이미 따로 모집한 학과가 있어(한국외대 철학과 등) 분리 사실만 적는다.
 */
export function splitNotice(pk27: string, years: readonly number[]): { lead: string; fromUnit: string; tail: string } | null {
  const u = splitUnit(pk27);
  const from = u?.years.find((y) => years.includes(y.year))?.from_unit;
  if (!u || !from) return null;
  return {
    lead: `${years.includes(2026) ? `${eun(u.unit27)} 2027학년도에 새로 생긴 학과입니다. ` : ""}아래 ${yearsText(years)} 결과는 분리 전 `,
    fromUnit: from,
    tail: `의 결과입니다. ${years.includes(2026) ? "새 학과" : u.unit27}의 합격선은 이와 다를 수 있습니다.`,
  };
}
