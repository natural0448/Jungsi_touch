import { outside } from "./personal-access";
import { wkCandidate, wkMatch } from "./wk-result.server";
import { verifiedHistory } from "./history-publication.server";
import { applyAdigaFill, noRecruit } from "@/lib/p1-adiga-fill";
import { fillNumber } from "@/lib/p1-derived";
import { basisMixed, yearStats, type P1YearStat } from "@/lib/p1-published-stats";
import { quota27Count } from "@/lib/p1-shape";
import { displayReady, loadAdigaFill, pastRowsFor2027, row2027For, type Ready } from "@/lib/p1-snapshot";

/** 1페이지와 같은 학년도별 대학 발표 성적 ①② (3페이지 연도별 근거 칸) */
/** fill: 1페이지 충원인원 칸과 같은 값(숫자 하나, 없으면 null = 미발표). 2026-12-11 연도별 근거에 추가 */
type HistoryText = { text: string; alt: string | null; value: string; compared: string | null; metric: string };
export type HistoryExtra = {
  conversion?: { average: string; converted: string; rank: string; metric: string };
  extra: HistoryText[];
};
/** quota·ratio: 2026-12-14 연도별 근거 표에 모집인원·경쟁률(옛 상담 학년도 표 counselYearOf 와 같은 규칙) */
/** rnote: 모집인원·경쟁률 꼬리 문구(채움 표 v15 rnote, 예: '원서접수 기준') */
export type P1Year = { wk?: import("./p1-shape").WkPublic; year: number; sourcePk?: string; history?: HistoryExtra; stats: P1YearStat[]; fill?: number | null; quota?: number | null; ratio?: string | null; rnote?: string; /** 분리 전 옛 학과 이름(그 학과의 결과를 빌린 해) */ split?: string };
/**
 * 1페이지 정리본에서 이 2027 모집행의 과거 행을 찾아 1페이지와 같은 규칙(①②)으로 고른 성적.
 * 정리본이 준비되지 않았거나 읽지 못하면 null — 연도별 근거 칸은 '자료 없음'으로 남는다.
 */
export async function p1Years(offeringId: string, university: string, readyOf: () => Promise<Ready | null> = displayReady, personal = false): Promise<P1Year[] | null> {
  const m = /^2027:([0-9]{1,12})$/.exec(offeringId);
  if (!m || !university) return null;
  try {
    // 서비스 API를 부르지 않고 화면 서버의 저장된 준비본만 읽는다(유료 계정 동시성 2와 겹치지 않음)
    const [ready, fill] = await Promise.all([readyOf(), loadAdigaFill()]);
    if (!ready) return null;
    if (personal && outside(offeringId)) return null;
    const rows = applyAdigaFill(await pastRowsFor2027(ready, university, m[1]), fill);
    const byYear = verifiedHistory(offeringId);
    const mixed = basisMixed(rows);
    const years: P1Year[] = rows.map((r) => ({
      year: r.y,
      ...(r.split ? { split: r.split.from_unit } : {}),
      // ①② 가 빈 해는 1페이지와 같은 대체 발표값(kind:"alt", 표시 전용, 2026-12-15)
      stats: yearStats(r, mixed),
      fill: fillNumber(r),
      quota: noRecruit(r) ? null : r.rc.v !== null && r.rc.u === "명" && /^\d{1,9}$/.test(r.rc.v.trim()) ? Number(r.rc.v.trim()) : null,
      ...(r.rn && !noRecruit(r) ? { rnote: r.rn } : {}),
      ratio: noRecruit(r) ? null : r.cr.v !== null && (r.cr.u === null || r.cr.u.includes("대")) && /^\d+(\.\d+)?$/.test(r.cr.v.trim()) ? r.cr.v.trim() : null,
    }));
    for (const [key, history] of Object.entries(byYear)) {
      const year = Number(key);
      const matches = years.filter(y => y.year === year);
      if (matches.length > 1) continue;
      const y: P1Year = matches[0] ?? { year, stats: [] };
      const note = history.portalNote;
      const matched = note?.compared ? y.stats.filter(s => s.kind !== "alt" &&
        /70\s*%?\s*(컷|cut)/i.test(s.label) && !/최초|전체합격|평균|백분위|등급/.test(s.label)
        && /^\d+(?:\.\d+)?$/.test(s.value) && Number(s.value) === Number(note.compared)) : [];
      const show = matched.length === 1;
      if (!show && history.extra.length === 0 && !history.conversion) continue;
      y.history = { extra: show && note ? [note,...history.extra] : history.extra, ...(history.conversion ? {conversion:history.conversion} : {}) };
      y.sourcePk = offeringId;
      if (!matches.length) years.push(y);
    }
    if (personal && wkCandidate(m[1]) && !years.some(r => r.year === 2026)) {
      const wk = wkMatch(await row2027For(ready,university,m[1]));
      if (wk) years.push({year:2026,wk,stats:[],quota:wk.quota,ratio:wk.extra?.ratio ?? null});
    }
    return years;
  } catch {
    return null;
  }
}

/** 1페이지와 같은 2027 모집인원(숫자). 스냅샷이 없거나 원문이 숫자가 아니면 null */
export async function p1Quota27(offeringId: string, university: string, readyOf: () => Promise<Ready | null> = displayReady): Promise<number | null> {
  const m = /^2027:([0-9]{1,12})$/.exec(offeringId);
  if (!m || !university) return null;
  try {
    const ready = await readyOf();
    if (!ready) return null;
    return quota27Count((await row2027For(ready, university, m[1]))?.q27);
  } catch {
    return null;
  }
}
