import { expandUniversityQuery } from "../../../lib/university-alias";
import { regionList, regionValue } from "../../../lib/teaching-region";
import { groupList, groupValue } from "../../../lib/group-list";
export { groupList, groupValue };
import type { Caller, JungsiSource, OfferingSearchQuery } from "@/lib/api";
import type { CatalogSearchDto, OfferingDto } from "@/lib/dto";
// 상대 경로: 이 파일은 테스트(national-catalog-navigation)가 별칭 없이 바로 읽는다
import { parseStatusFilter, type StatusKey } from "../../../lib/status-filter";

export const GROUPS = ["가", "나", "다"];
export const PATH = "/admissions/possibilities";
/** 3페이지는 올해(2027) 모집행만 본다. 지난 입시결과는 1페이지에서 */
export const YEAR = 2027;
export const LIMIT = 30;

export interface CatalogDestination {
  path: string;
  catalogView: boolean;
  /** 늘 붙이는 주소 값(전문가용 학생 탭의 기관 번호 org 등, 2026-11-23) */
  params?: Record<string, string>;
}

export interface Query {
  university_q?: string;
  department_q?: string;
  region?: string;
  group?: string;
  cursor?: string; // offerings.search 의 next_cursor. 서버가 정한 불투명한 값
  open?: string; // 펼친 offering_id
  fav?: boolean; // 즐겨찾기(별표)한 모집단위만 보기
  st?: StatusKey[]; // 지원가능성 필터(2026-11-22). 고른 단계의 모집단위만 모아 보기
}

const one = (v: string | string[] | undefined, max = 40) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, max) || undefined;

export function parseQuery(sp: Record<string, string | string[] | undefined>): Query {
  return {
    university_q: one(sp.university),
    department_q: one(sp.unit),
    // 2026-12-16: 여러 지역(쉼표). 시·도 이름만, 칩 순서로 고정(서버 상한 100자)
    region: regionValue(regionList(one(sp.region, 100))),
    group: groupValue(groupList(one(sp.group))),
    // 서버 커서는 200자를 넘는다(10-26 운영: 200자에서 잘려 다음 쪽이 400 invalid_cursor). 서버 상한 4096자까지 그대로 보낸다
    cursor: one(sp.cursor, 4096),
    open: one(sp.open, 128),
    fav: one(sp.fav) === "1" ? true : undefined,
    st: parseStatusFilter(one(sp.st, 200)),
  };
}

export function toSearch(q: Query): OfferingSearchQuery {
  return { academic_year: YEAR, university_q: expandUniversityQuery(q.university_q), department_q: q.department_q, region: q.region, group: q.group, cursor: q.cursor, limit: LIMIT };
}

/** Keep a continuation when the operation's bounded scan finds only empty pages. */
const EMPTY_PAGE_HOPS = 5;

export async function skipEmptyPages(src: JungsiSource, caller: Caller, q: OfferingSearchQuery): Promise<CatalogSearchDto<OfferingDto>> {
  let page = await src.searchOfferings(caller, q);
  for (let hop = 0; hop < EMPTY_PAGE_HOPS && (page.items ?? []).length === 0 && page.next_cursor; hop++) {
    page = await src.searchOfferings(caller, { ...q, cursor: page.next_cursor });
  }
  return page;
}

/**
 * 펼친 줄(open)을 뺀 주소 조건(정렬). 목록이 새로 계산되는지 가르는 열쇠 — 3·4페이지 본문 Suspense 의 key 로 쓴다
 * (같으면 펼치기만 바뀐 것이라 옛 화면을 두고, 다르면 책 넘김 대기 화면을 다시 보인다, 2026-11-21)
 */
export function listKey(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k === "open" || v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) q.append(k, one);
  }
  q.sort();
  return q.toString();
}

/** 지금 조건에서 일부만 바꾼 주소. undefined 는 지운다. 검색 조건이 바뀌면 처음 쪽으로 */
export function hrefWith(cur: Query, patch: Partial<Query>, destination: CatalogDestination = { path: PATH, catalogView: false }) {
  const next = { ...cur, ...patch };
  if (!("cursor" in patch) && ("university_q" in patch || "department_q" in patch || "region" in patch || "group" in patch || "fav" in patch || "st" in patch)) next.cursor = undefined;
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(destination.params ?? {})) u.set(k, v);
  if (destination.catalogView) u.set("view", "catalog");
  const names = { university_q: "university", department_q: "unit", region: "region", group: "group", cursor: "cursor", open: "open" } as const;
  for (const k of Object.keys(names) as (keyof typeof names)[]) {
    const v = next[k];
    if (v) u.set(names[k], v);
  }
  if (next.fav) u.set("fav", "1");
  if (next.st?.length) u.set("st", next.st.join(","));
  const s = u.toString();
  return s ? `${destination.path}?${s}` : destination.path;
}

/*
  2026-11-27 대표님 요청(쪽 번호 1·2·3…): 검색 커서는 서버가 [자료판, 몇 번째부터, 조건 지문]을 base64url 로 담은 것이다(서버 catalog.ts,
  회원과 묶이지 않고 서명이 아닌 조건 지문). 같은 조건의 커서에서 '몇 번째부터'만 바꿔 원하는 쪽으로 간다. 형식이 다르면 null(예전 단추 그대로)
*/
function decodeCursor(c: string): [string, number, string] | null {
  try {
    const v = JSON.parse(atob(c.replaceAll("-", "+").replaceAll("_", "/"))) as unknown;
    if (Array.isArray(v) && v.length === 3 && typeof v[0] === "string" && Number.isSafeInteger(v[1]) && typeof v[2] === "string") return [v[0], v[1] as number, v[2]];
  } catch {
    // 형식이 다르면 쪽 번호를 그리지 않는다
  }
  return null;
}
export function cursorIndex(c: string | undefined): number | null {
  if (!c) return 0;
  const d = decodeCursor(c);
  return d ? d[1] : null;
}
export function cursorAt(template: string, index: number): string | null {
  const d = decodeCursor(template);
  if (!d) return null;
  return btoa(JSON.stringify([d[0], index, d[2]])).replaceAll("+", "-").replaceAll("/", "_");
}
