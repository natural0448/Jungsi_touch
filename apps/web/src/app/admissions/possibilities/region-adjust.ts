import type { CatalogSearchDto, OfferingDto } from "@/lib/dto";
import { regionMoves } from "@/lib/teaching-region";

/*
  2026-12-15 하태성 님 결정: 지역 필터를 실제 캠퍼스 시도로(서버 검색 지역은 그대로). 목록 화면에서
  - 빠지는 묶음: 서버 쪽에서 줄을 빼고, 총수에서 그 묶음 수를 뺀다(학과·군 조건이 있거나 지원가능성 필터면 그 학교를 조건대로 조회해 줄을 받는다)
  - 들어오는 묶음: 그 학교를 서버 원래 지역으로 조회해 수업지가 맞는 줄만 모아, 서버 쪽 뒤에 이어지는 쪽으로 보인다
  같은 조건은 10분 동안 다시 조회하지 않는다(쪽을 넘길 때마다 학교 조회가 반복되지 않게). 줄은 판정 없는 카탈로그 값이라 회원과 무관하다
  개인용은 검색 API, 전문가용 ③은 전문가용 검색으로 받는다(fetchPage)
*/
export type RegionFetch = (q: { university_q: string; department_q?: string; region: string; group?: string; cursor?: string }) => Promise<CatalogSearchDto<OfferingDto> | null>;
/** inCount: 덧붙일 줄 수(쪽 수 계산용). estimate: 학교 줄을 끝내 받지 못해 표(D02b 묶음 수)로만 센 값 — 덧붙인 쪽의 줄은 없다 */
export type RegionAdjust = { inRows: OfferingDto[]; outRows: OfferingDto[] | null; outCount: number; inSchools: number; inCount: number; estimate?: boolean };
const cache = new Map<string, { at: number; v: RegionAdjust }>();
const TTL = 10 * 60 * 1000;

// 2026-12-16 화면팀 확인: 전문가용은 학교 조회 한 번이 판정까지 하는 무거운 요청이라 동시에 여러 개를 보내면 가끔 실패했고,
// 그때마다 보정 전체가 빠져 '경기' 마지막 쪽이 23·28·27로 바뀌었다 → 못 받은 학교는 차례로 한 번 더 받는다.
// 끝내 못 받으면 학과·군 조건이 없을 때 표의 묶음 수로 쪽 수·개수를 정한다(열 때마다 같은 쪽 수)
async function schoolRowsOnce(fetchPage: RegionFetch, name: string, region: string, campus: string, q: { department_q?: string; group?: string }): Promise<OfferingDto[] | null> {
  const out: OfferingDto[] = [];
  let cursor: string | undefined;
  for (let hop = 0; hop < 12; hop++) {
    const page = await fetchPage({ university_q: name, department_q: q.department_q, region, group: q.group, cursor });
    if (!page) return null;
    for (const o of page.items ?? []) if (o.university_name === name && (o.campus ?? "") === campus) out.push(o);
    if (!page.next_cursor) return out;
    cursor = page.next_cursor;
  }
  return null; // 끝까지 못 읽으면 조정하지 않는다
}

/** outRows: 빠지는 묶음의 줄까지 받는다(지원가능성 필터로 셀 때). 아니면 학과·군 조건이 없을 때 D02b 묶음 수를 쓴다 */
export async function regionAdjust(fetchPage: RegionFetch, kind: string, q: { region: string; university_q?: string; department_q?: string; group?: string }, opts: { outRows?: boolean } = {}): Promise<RegionAdjust | null> {
  const moves = regionMoves(q.region, q.university_q);
  if (!moves.in.length && !moves.out.length) return null;
  const needOut = Boolean(opts.outRows || q.department_q || q.group);
  const key = JSON.stringify([kind, needOut, q.region, q.university_q ?? "", q.department_q ?? "", q.group ?? ""]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  // 한꺼번에 받고, 못 받은 학교만 차례로 한 번 더(전문가용은 동시 요청이 몰리면 실패했다)
  const all = async (list: typeof moves.in) => {
    const got = await Promise.all(list.map(([u, r, c]) => schoolRowsOnce(fetchPage, u, r, c, q).catch(() => null)));
    for (let i = 0; i < list.length; i++) {
      if (got[i] !== null) continue;
      const [u, r, c] = list[i];
      got[i] = await schoolRowsOnce(fetchPage, u, r, c, q).catch(() => null);
      if (got[i] === null) break;
    }
    return got;
  };
  // 표의 묶음 수로만 센 값(학과·군 조건이 있으면 표 수가 맞지 않아 쓰지 않는다)
  const estimate = (): RegionAdjust | null => q.department_q || q.group ? null : {
    inRows: [],
    outRows: null,
    outCount: moves.out.reduce((n, e) => n + e[4], 0),
    inSchools: new Set(moves.in.map((e) => `${e[0]}|${e[2]}`)).size,
    inCount: moves.in.reduce((n, e) => n + e[4], 0),
    estimate: true,
  };
  try {
    const ins = await all(moves.in);
    const outs = needOut ? await all(moves.out) : null;
    if (ins.some((x) => x === null) || outs?.some((x) => x === null)) return estimate();
    const inRows = (ins as OfferingDto[][]).flat();
    const outRows = outs ? (outs as OfferingDto[][]).flat() : null;
    const v: RegionAdjust = {
      inRows,
      outRows,
      outCount: outRows ? outRows.length : moves.out.reduce((n, e) => n + e[4], 0),
      inSchools: new Set(inRows.map((o) => `${o.university_name}|${o.campus ?? ""}`)).size,
      inCount: inRows.length,
    };
    cache.set(key, { at: Date.now(), v });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return v;
  } catch {
    return estimate();
  }
}

/** 들어오는 묶음 쪽 커서 'rg:k:S' — k번째 덧붙인 쪽, S는 서버 쪽 수(쪽 번호가 없는 방식이면 0) */
export function parseRegionCursor(c: string | undefined): { k: number; s: number } | null {
  const m = /^rg:(\d{1,4}):(\d{1,5})$/.exec(c ?? "");
  return m ? { k: Math.max(1, Number(m[1])), s: Number(m[2]) } : null;
}
