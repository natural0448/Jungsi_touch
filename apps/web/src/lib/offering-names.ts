import type { CandidatesDto, OfferingDto } from "./dto";

/*
  2026-12-26: 전문가용 리포트·인쇄본에서 건국대 서울캠퍼스 학과가 '건국대학교(글로컬)'로 나왔다.
  판정 묶음(reference_university_groups)·저장된 추천 목록의 학교 이름은 본교·분교가 한 이름으로 오고 캠퍼스가 비어 있다.
  같은 모집단위의 검색 응답(search.items)은 모집행의 학교 이름·캠퍼스라 맞다 → 검색 응답에 있는 모집단위는 그 이름을 쓴다.
  모집단위 번호·학과·군·판정은 그대로 둔다. 검색 응답에 없는 모집단위는 받은 그대로
*/
type Named = { offering: OfferingDto };
export function renameOffering<T extends OfferingDto>(o: T, right: ReadonlyMap<string, OfferingDto>): T {
  const r = o ? right.get(o.offering_id) : undefined;
  if (!r?.university_name) return o;
  const campus = r.campus ?? o.campus ?? null, region = r.region ?? o.region ?? null;
  if (o.university_name === r.university_name && (o.campus ?? null) === campus && (o.region ?? null) === region) return o;
  return { ...o, university_name: r.university_name, campus, region };
}
export const offeringsById = (items: readonly OfferingDto[] | null | undefined): Map<string, OfferingDto> => new Map((items ?? []).map((o) => [o.offering_id, o]));

export function renameGroups<G extends { offerings: Named[] }>(groups: G[], right: ReadonlyMap<string, OfferingDto>): G[] {
  if (right.size === 0) return groups;
  return groups.map((g) => ({
    ...g,
    offerings: (g.offerings ?? []).map((it) => {
      if (!it.offering) return it;
      const offering = renameOffering(it.offering, right);
      return offering === it.offering ? it : { ...it, offering };
    }),
  }));
}
/** 리포트에 저장된 추천 목록·판정 묶음의 학교 이름을 바로잡는다 */
export function renameCandidates<C extends CandidatesDto | null | undefined>(c: C, right: ReadonlyMap<string, OfferingDto>): C {
  if (!c || right.size === 0) return c;
  return {
    ...c,
    basic_university_groups: renameGroups(c.basic_university_groups ?? [], right),
    wildcards: renameGroups([{ offerings: c.wildcards ?? [] }], right)[0].offerings,
    ...(c.reference_university_groups ? { reference_university_groups: renameGroups(c.reference_university_groups, right) } : {}),
  } as C;
}

/** 본교·분교 이름이 따로 있는 학교인데 캠퍼스가 빈 행. 판정 묶음에서 온 이름이면 분교 이름일 수 있어 다시 읽는다 */
const SPLIT = /^(건국|고려|동국|연세|한양|강원|부산|영산)대학교/;
export const nameUnsure = (o: OfferingDto): boolean => !o.campus && SPLIT.test(o.university_name ?? "");
