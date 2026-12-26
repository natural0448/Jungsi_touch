import "server-only";
import { applyAdigaFill, FILL_UNDISCLOSED, noRecruit, OFFICIAL_NOT_PUBLISHED } from "@/lib/p1-adiga-fill";
import { fillNumber } from "@/lib/p1-derived";
import { basisMixed, basisName, publishedStats } from "@/lib/p1-published-stats";
import { displayReady, loadAdigaFill, pastRowsFor2027, type Ready, type Row } from "@/lib/p1-snapshot";
import type { CounselYear } from "@/lib/pro-counsel";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** 시간 한도 안에 읽지 못했을 때 결과에 붙는 표시(모집단위 번호와 겹치지 않는 키). 값은 늘 null */
export const COUNSEL_LATE = "__late__";

/** 한 번에 읽는 학교 수 상한(전문가용 담기 한도 15의 두 배) */
const MAX = 30;
const ID = /^2027:([0-9]{1,12})$/;

/** 1페이지 행 하나 → 상담에 쓰는 값. 단위·문법이 맞지 않는 값은 null(문장을 만들지 않는다) */
/** mixed: 학년도마다 컷 기준이 다른 학과면 기준 이름을 함께 넘긴다(2026-12-26) */
export function counselYearOf(r: Row, mixed = false): CounselYear {
  const none = noRecruit(r);
  const q = r.rc.v !== null && r.rc.u === "명" && /^\d{1,9}$/.test(r.rc.v.trim()) ? Number(r.rc.v.trim()) : null;
  const ratio = r.cr.v !== null && (r.cr.u === null || r.cr.u.includes("대")) && /^\d+(\.\d+)?$/.test(r.cr.v.trim()) ? r.cr.v.trim() : null;
  const [first, second] = publishedStats(r);
  const stat = (s: typeof first) => (s && s.cell.v && !s.schoolRecord ? { label: s.label, value: s.cell.v, unit: s.cell.u, ...(s.cell.h ? { h: s.cell.h } : {}), ...(s.cell.nd ? { nd: 1 as const } : {}), ...(mixed && basisName(s.cell.b) ? { basis: basisName(s.cell.b)! } : {}) } : null);
  return {
    year: r.y,
    ...(r.split ? { split: r.split.from_unit } : {}),
    quota: none ? null : q,
    ratio: none ? null : ratio,
    // 2026-12-10: 1페이지 충원인원 칸과 같은 값(충원 인원·최종 합격 예비번호는 같은 뜻, 숫자 하나). 전에는 검증된 인원만 읽어
    // 1페이지에 예비번호 29가 있는 학과도 상담 표에 '─'로 나왔다
    fill: none ? null : fillNumber(r),
    fillUndisclosed: !none && fillNumber(r) === null && (r.ad.r === FILL_UNDISCLOSED || r.ad.s === OFFICIAL_NOT_PUBLISHED || r.rk.s === OFFICIAL_NOT_PUBLISHED),
    first: stat(first),
    second: stat(second),
  };
}

/**
 * 담은 학교마다 1페이지 2024~2026 행(1페이지·3페이지 연도별 근거와 같은 정리본·어디가 보충표). 서비스 API 를 부르지 않는다.
 * 정리본이 없거나 읽지 못하면 그 학교는 null — 상담 팁의 지난 학년도 문장이 빠질 뿐 화면은 그려진다.
 */
export async function counselYears(
  items: readonly { offering_id: string; university_name: string }[],
  readyOf: () => Promise<Ready | null> = displayReady,
  budgetMs = COUNSEL_YEARS_BUDGET_MS,
): Promise<Record<string, CounselYear[] | null>> {
  // 2026-11-23 운영: 담은 학교가 생기자 학생 화면이 100초 넘게 끝나지 않았다(정리본 읽기가 응답하지 않음 → '담는 중…'에서 멈춤).
  // 정리본 읽기는 시간 상한 안에서만 기다리고, 넘으면 지난 학년도 문장 없이 화면을 그린다
  // 2026-12-15: 새 인스턴스(배포 직후 등)는 정리본 색인·학교 파일 메모리가 비어 첫 요청이 한도를 넘는다.
  // 넘으면 읽기는 뒤에서 마저 끝내(waitUntil) 이 인스턴스 메모리를 채우고, 결과에는 COUNSEL_LATE 를 붙여 화면이 '불러오는 중' 한 줄을 둔다
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = readYears(items, readyOf);
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), budgetMs);
  });
  try {
    const got = await Promise.race([work, late]);
    if (got) return got;
    await finishLater(work.catch(() => null));
    return { [COUNSEL_LATE]: null };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
/** 응답 뒤에도 워커가 읽기를 마치게 한다. 워커 밖(로컬·테스트)에서는 흘려보낸다 */
async function finishLater(job: Promise<unknown>) {
  try {
    const { ctx } = await getCloudflareContext({ async: true });
    (ctx as { waitUntil(p: Promise<unknown>): void }).waitUntil(job);
  } catch {
    void job;
  }
}
/** 인쇄본은 만든 시점 내용으로 고정되므로 더 오래 기다린다 */
export const COUNSEL_YEARS_PRINT_BUDGET_MS = 12000;
/** 상담 자료(1페이지 정리본) 읽기 시간 상한 */
export const COUNSEL_YEARS_BUDGET_MS = 2500;
async function readYears(
  items: readonly { offering_id: string; university_name: string }[],
  readyOf: () => Promise<Ready | null>,
): Promise<Record<string, CounselYear[] | null>> {
  const ok = items.filter((i) => ID.test(i.offering_id) && typeof i.university_name === "string" && i.university_name.length > 0 && i.university_name.length <= 100).slice(0, MAX);
  if (ok.length === 0) return {};
  let ready: Ready | null = null;
  let fill: Awaited<ReturnType<typeof loadAdigaFill>> = null;
  try {
    [ready, fill] = await Promise.all([readyOf(), loadAdigaFill()]);
  } catch {
    ready = null;
  }
  const out: Record<string, CounselYear[] | null> = {};
  for (const i of ok) {
    if (!ready) {
      out[i.offering_id] = null;
      continue;
    }
    try {
      const rows = applyAdigaFill(await pastRowsFor2027(ready, i.university_name, ID.exec(i.offering_id)![1]), fill);
      const mixed = basisMixed(rows);
      out[i.offering_id] = rows.map((r) => counselYearOf(r, mixed));
    } catch {
      out[i.offering_id] = null;
    }
  }
  return out;
}
