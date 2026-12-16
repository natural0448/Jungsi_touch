/*
  2026-12-15 하태성 님 결정(회신26 D02b 후속): 서버 검색 지역(region)은 지역인재 자격 등과 묶여 바꾸지 않는다(서버 색인 대조가 엄격해 503 위험).
  화면에서만 학교+수업지 묶음의 지역을 실제 시도로 보이고, 지역 필터도 실제 시도로 맞춘다. 판정·자격·평균에는 쓰지 않는다(표시·필터 전용).
  표: [학교, 서버 검색 지역, 수업지, 실제 시도, 그 묶음 2027 모집단위 수(D02b 기준)]. 실제 시도가 서버 지역과 같은 묶음(창원대 창원·충남대 대덕·보운·한국외대 송도)은 넣지 않는다
*/
export const TEACHING_REGION: readonly (readonly [string, string, string, string, number])[] = [
  ["가천대학교", "경기", "메디컬", "인천", 10],
  ["경북대학교", "대구", "상주", "경북", 21],
  ["경희대학교", "서울", "국제", "경기", 43],
  ["국립한국교통대학교", "충북", "의왕", "경기", 7],
  ["국립한밭대학교", "대전", "세종공동", "세종", 1],
  ["대구가톨릭대학교", "경북", "루가", "대구", 11],
  ["대구대학교", "경북", "대구", "대구", 2],
  ["동국대학교", "서울", "바이오메디(고양)", "경기", 6],
  ["동양대학교", "경북", "동두천", "경기", 13],
  ["부산대학교", "부산", "밀양", "경남", 9],
  ["부산대학교", "부산", "양산", "경남", 11],
  ["성균관대학교", "서울", "자연과학", "경기", 16],
  ["세한대학교", "전남", "당진", "충남", 6],
  ["연세대학교", "서울", "국제(송도)", "인천", 7],
  ["영남대학교", "경북", "대구", "대구", 9],
  ["유원대학교", "충북", "아산", "충남", 13],
  ["인제대학교", "경남", "부산(개금)", "부산", 8],
  ["중부대학교", "충남", "고양창의", "경기", 23],
  ["한국외국어대학교", "서울", "글로벌", "경기", 42],
];
type Row = { university_name: string; campus?: string | null; region?: string | null };
/**
 * 2026-12-16 하태성 님 요청(서버 dep_r138·dep_pro_r108): 지역 여러 개를 쉼표로(region=서울,경기).
 * 화면 지역 값 하나 → 고른 지역 목록. 시·도 이름만 남기고 칩 순서(REGIONS)로 고정해 같은 조건이면 같은 주소
 */
// lib/regions.ts REGIONS 와 같은 순서(이 파일은 확장자 없는 가져오기 없이 시험에서 바로 읽힌다. 같은지 tests/region-multi-1216 이 확인)
const REGIONS = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];
export function regionList(region: string | null | undefined): string[] {
  const set = new Set((region ?? "").split(/[,，]/).map((s) => s.trim()).filter(Boolean));
  return REGIONS.filter((r) => set.has(r));
}
export function regionValue(list: readonly string[]): string | undefined {
  const v = REGIONS.filter((r) => list.includes(r)).join(",");
  return v || undefined;
}
const entryOf = (o: Row) => TEACHING_REGION.find(([u, r, c]) => u === o.university_name && c === (o.campus ?? "") && r === (o.region ?? ""));
/** 화면에 보일 지역: 표에 있는 묶음이면 실제 시도, 아니면 서버 값 */
export function shownRegion(o: Row): string | null {
  return entryOf(o)?.[3] ?? o.region ?? null;
}
/** 서버가 지역 X로 돌려준 줄 가운데 실제 시도가 X가 아닌 묶음인가(지역 필터에서 뺀다) */
export function movedOut(o: Row, region: string | null | undefined): boolean {
  const S = regionList(region);
  if (!S.length) return false;
  const e = entryOf(o);
  return !!e && S.includes(e[1]) && !S.includes(e[3]);
}
/** 검색어(쉼표로 여러 학교, 별칭 확장 뒤)가 이 학교를 가리키는가. 검색어가 없으면 모두 */
export function schoolMatches(name: string, expandedQ: string | null | undefined): boolean {
  const parts = (expandedQ ?? "").split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
  return parts.length === 0 || parts.some((p) => name.includes(p));
}
/** 고른 지역(여러 개) 필터에서 빠지는 묶음(서버 지역은 목록 안, 실제 시도는 밖)과 들어오는 묶음(실제 시도는 목록 안, 서버 지역은 밖) */
export function regionMoves(region: string, expandedQ?: string | null) {
  const S = regionList(region);
  const pick = (f: (e: (typeof TEACHING_REGION)[number]) => boolean) => TEACHING_REGION.filter((e) => f(e) && schoolMatches(e[0], expandedQ));
  return { out: pick(([, r, , a]) => S.includes(r) && !S.includes(a)), in: pick(([, r, , a]) => S.includes(a) && !S.includes(r)) };
}

/** 2026-12-16 하태성 님 지적('건국대학교 서울 서울'): 캠퍼스 글자에 지역 이름이 들어 있으면 지역 태그는 숨긴다(표시 전용) */
export function regionBesideCampus(campus: string | null | undefined, region: string | null | undefined): string | null {
  if (!region) return null;
  return (campus ?? "").includes(region) ? null : region;
}
