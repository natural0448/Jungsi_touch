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
export type RegionAdjust = { inRows: OfferingDto[]; outRows: OfferingDto[] | null; outCount: number; inSchools: number };
const cache = new Map<string, { at: number; v: RegionAdjust }>();
const TTL = 10 * 60 * 1000;

async function schoolRows(fetchPage: RegionFetch, name: string, region: string, campus: string, q: { department_q?: string; group?: string }): Promise<OfferingDto[] | null> {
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
  try {
    const ins = await Promise.all(moves.in.map(([u, r, c]) => schoolRows(fetchPage, u, r, c, q)));
    const outs = needOut ? await Promise.all(moves.out.map(([u, r, c]) => schoolRows(fetchPage, u, r, c, q))) : null;
    if (ins.some((x) => x === null) || outs?.some((x) => x === null)) return null;
    const inRows = (ins as OfferingDto[][]).flat();
    const outRows = outs ? (outs as OfferingDto[][]).flat() : null;
    const v: RegionAdjust = {
      inRows,
      outRows,
      outCount: outRows ? outRows.length : moves.out.reduce((n, e) => n + e[4], 0),
      inSchools: new Set(inRows.map((o) => `${o.university_name}|${o.campus ?? ""}`)).size,
    };
    cache.set(key, { at: Date.now(), v });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return v;
  } catch {
    return null;
  }
}

/** 들어오는 묶음 쪽 커서 'rg:k:S' — k번째 덧붙인 쪽, S는 서버 쪽 수(쪽 번호가 없는 방식이면 0) */
export function parseRegionCursor(c: string | undefined): { k: number; s: number } | null {
  const m = /^rg:(\d{1,4}):(\d{1,5})$/.exec(c ?? "");
  return m ? { k: Math.max(1, Number(m[1])), s: Number(m[2]) } : null;
}
