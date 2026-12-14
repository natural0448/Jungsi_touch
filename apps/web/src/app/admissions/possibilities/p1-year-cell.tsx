"use client";

import { createContext, useContext } from "react";
import type { P1Year } from "./extras-actions";
import type { HistoricalMetricDto } from "@/lib/dto";
import type { CutoffLine } from "@/lib/year-cutoffs";
import type { HistoryNote } from "@/lib/history-notes";

/** 펼친 모집단위의 1페이지 학년도별 성적. undefined = 받는 중, null = 받지 못함 */
export const P1YearsContext = createContext<P1Year[] | null | undefined>(undefined);

/** 연도별 근거의 '대학 발표 입시결과' 칸: 1페이지와 같은 ①② 성적(2026-11-17 대표님 결정 1-가) */
export function P1YearCell({ year, note = null }: { year: number; note?: HistoryNote | null }) {
  const all = useContext(P1YearsContext);
  // 받는 중(2026-11-27): 문구 대신 글자 없는 자리
  if (all === undefined) return <span className="na sk" aria-busy="true" />;
  const stats = (all ?? []).filter((y) => y.year === year).flatMap((y) => y.stats);
  // 2026-12-14 회신16 답신: 분리·명칭 변경 전 모집단위의 공통 입결을 쓰는 해는 '자료 없음' 대신 출처와 발표 점수
  if (stats.length === 0 && note) return (
    <>
      <span className="m">{note.text}</span>
      {note.stats.map(([label, value]) => (
        <span key={label} className="m">{label} <b className="num">{value}</b></span>
      ))}
    </>
  );
  if (stats.length === 0) return <span className="na">자료 없음</span>;
  return (
    <>
      {note ? <span className="m">{note.text}</span> : null}
      {stats.map((s, i) => (
        <span key={i} className="m">
          {s.label} <b className="num">{s.value}{s.unit ?? ""}</b>
        </span>
      ))}
    </>
  );
}

/** 연도별 근거의 충원인원 열(2026-12-13 하태성 님 요청: 숫자만): 1페이지 충원인원 칸과 같은 값, 없으면 '미발표'. 그해 1페이지 행이 없으면 '—' */
export function P1FillCell({ year }: { year: number }) {
  const all = useContext(P1YearsContext);
  if (all === undefined) return <span className="na sk" aria-busy="true" />;
  const rows = (all ?? []).filter((y) => y.year === year);
  if (rows.filter(r => "fill" in r || r.stats.length || !r.history).length === 0) return <span className="na">—</span>;
  const fill = rows.map((y) => y.fill ?? null).find((v) => v !== null) ?? null;
  return fill === null ? <span className="na">미발표</span> : <b className="num">{fill}</b>;
}


function useExtra(pk: string, year: number) {
  const all = useContext(P1YearsContext);
  const inYear = all?.filter(y => y.year === year);
  return inYear?.length === 1 && inYear[0].sourcePk === pk ? inYear[0].history : undefined;
}
function equalStat(raw: string | number | null | undefined, expected: string) {
  return raw != null && /^\d+(?:\.\d+)?$/.test(String(raw)) &&
    String(raw).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") === expected.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}
export function PublishedHistory({ pk, year, metrics, note }: {
  pk: string; year: number; metrics: HistoricalMetricDto[]; note?: HistoryNote | null;
}) {
  const all = useContext(P1YearsContext);
  const source = useExtra(pk, year);
  const rows = (all ?? []).filter(y => y.year === year);
  const stats = metrics.length ? metrics.map(m => ({ label: m.metric_name, value: m.value, unit: m.unit }))
    : rows.flatMap(y => y.stats);
  if (!source) {
    if (!metrics.length) return <P1YearCell year={year} note={note} />;
    return <>{metrics.map((m,i) => <span key={i} className="m">{m.metric_name} {m.value === null ? "미발표" : <b className="num">{m.value}{m.unit ?? ""}</b>}</span>)}</>;
  }
  const primary = source.extra.find(x => x.alt != null);
  const conv = source.conversion;
  return <>
    {note && <span className="m">{note.text}</span>}
    {source.extra.map((x,i) => <span key={i} className="m">
      <b>{x.text}</b>{x.alt && <span className="m">출처 비교 · {x.alt}</span>}
    </span>)}
    {stats.map((s,i) => {
      const seventy = /70\s*%?\s*(컷|cut)/i.test(s.label) && !/최초|전체합격|평균점수/.test(s.label);
      if (primary?.compared && seventy && (equalStat(s.value,primary.compared) || equalStat(s.value,primary.value))) return null;
      const avg = !!conv && seventy && equalStat(s.value,conv.average);
      return <span key={i} className="m">
        {avg ? "과목평균 백분위 70%컷" : s.label} <b className="num">{avg && conv ? conv.average : s.value ?? "미발표"}{s.unit ?? ""}</b>
      </span>;
    })}
    {stats.length === 0 && !source.extra.length && <P1YearCell year={year} note={note} />}
  </>;
}
export function PublishedCut({ pk, year, line, final }: {
  pk: string; year: number; line: CutoffLine; final: boolean;
}) {
  const conv = useExtra(pk, year)?.conversion;
  const special = !!conv && line.publishedMetric?.replace(/\s/g,"").endsWith(conv.metric)
    && equalStat(line.sourcePercent, conv.rank) && !line.scope;
  const suppress = special || (final && (line.basis === "overall" || line.metric.includes("전형 총점")));
  return <>
    <span className="cl-m">{special && conv ? "최종등록자 수능 70%컷 · 대학 환산 " + conv.converted + "점 기준" : line.metric}
      {line.scope && <span className="cl-s"> · {line.scope}</span>}</span>
    <b className="num cl-v">상위 {line.cutoff}%</b>
    {!suppress && <span className={"cl-g " + (line.side ?? "")}>{line.gap ? `· ${line.basis === "overall" ? "나(전체 성적)" : "나"} 상위 ${line.mine ?? "─"}% → ${line.gap}` : <span className="na">내 누적 백분위 없음</span>}</span>}
    {!suppress && line.basis === "overall" && <span className="cl-s"> · 국·수·탐 표준점수 합 기준</span>}
  </>;
}
