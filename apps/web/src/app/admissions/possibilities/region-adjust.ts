import type { Caller, JungsiSource } from "@/lib/api";
import type { OfferingDto } from "@/lib/dto";
import { regionMoves } from "@/lib/teaching-region";
import { LIMIT, YEAR } from "./query";

/*
  2026-12-15 하태성 님 결정: 지역 필터를 실제 캠퍼스 시도로(서버 검색 지역은 그대로). 목록(쪽 번호) 화면에서
  - 빠지는 묶음: 서버 쪽에서 줄을 빼고, 총수에서 그 묶음 수를 뺀다(학과·군 조건이 있으면 그 학교를 조건대로 조회해 센다)
  - 들어오는 묶음: 그 학교를 서버 원래 지역으로 조회해 수업지가 맞는 줄만 모아, 서버 쪽 뒤에 이어지는 쪽으로 보인다
  같은 조건은 10분 동안 다시 조회하지 않는다(쪽을 넘길 때마다 학교 조회가 반복되지 않게)
*/
type Adjust = { inRows: OfferingDto[]; outCount: number; inSchools: number; ok: boolean };
const cache = new Map<string, { at: number; v: Adjust }>();
const TTL = 10 * 60 * 1000;

async function schoolRows(src: JungsiSource, caller: Caller, name: string, region: string, campus: string, q: { department_q?: string; group?: string }): Promise<OfferingDto[] | null> {
  const out: OfferingDto[] = [];
  let cursor: string | undefined;
  for (let hop = 0; hop < 12; hop++) {
    const page = await src.searchOfferings(caller, { academic_year: YEAR, university_q: name, department_q: q.department_q, region, group: q.group, cursor, limit: LIMIT });
    for (const o of page.items ?? []) if (o.university_name === name && (o.campus ?? "") === campus) out.push(o);
    if (!page.next_cursor) return out;
    cursor = page.next_cursor;
  }
  return null; // 끝까지 못 읽으면 조정하지 않는다
}

export async function regionAdjust(src: JungsiSource, caller: Caller, q: { region: string; university_q?: string; department_q?: string; group?: string }): Promise<Adjust | null> {
  const moves = regionMoves(q.region, q.university_q);
  if (!moves.in.length && !moves.out.length) return null;
  const key = JSON.stringify([q.region, q.university_q ?? "", q.department_q ?? "", q.group ?? ""]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  const narrowed = Boolean(q.department_q || q.group);
  try {
    const ins = await Promise.all(moves.in.map(([u, r, c]) => schoolRows(src, caller, u, r, c, q)));
    const outs = narrowed ? await Promise.all(moves.out.map(([u, r, c]) => schoolRows(src, caller, u, r, c, q))) : moves.out.map((e) => new Array(e[4]).fill(null));
    if (ins.some((x) => x === null) || outs.some((x) => x === null)) return null;
    const inRows = (ins as OfferingDto[][]).flat();
    const v: Adjust = { inRows, outCount: (outs as unknown[][]).reduce((n, x) => n + x.length, 0), inSchools: new Set(inRows.map((o) => `${o.university_name}|${o.campus ?? ""}`)).size, ok: true };
    cache.set(key, { at: Date.now(), v });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return v;
  } catch {
    return null;
  }
}
