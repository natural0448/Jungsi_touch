"use client";

import { WkDescription } from "@/components/wk-description";
import { createContext, useContext, type ReactNode } from "react";
import { ratioText } from "@/lib/format";
import type { P1Year } from "./extras-actions";
import type { HistoricalMetricDto } from "@/lib/dto";
import { noCmpReason, type CutoffLine } from "@/lib/year-cutoffs";
import type { YearCutoffRefDto } from "@/lib/dto";
import type { HistoryNote } from "@/lib/history-notes";
import { isMeanColumn } from "@/lib/p1-adiga-fill";
import { ALT_NO_POSITION, altForLine, dropAltDuplicates, sameMetric, type P1YearStat } from "@/lib/p1-published-stats";

import { splitFootnote, splitNotice, splitUnit, splitYear } from "@/lib/split-history";

/** 펼친 모집단위의 1페이지 학년도별 성적. undefined = 받는 중, null = 받지 못함 */
export const P1YearsContext = createContext<P1Year[] | null | undefined>(undefined);

/**
 * 이 해가 분리 전 옛 학과의 결과인지(2026-12-26). 1페이지 행을 받았으면 그 행의 표시를 따르고(그해 자기 행이 있으면 아님),
 * 받는 중이거나 못 받았으면 목록을 따른다. 서버의 지난 합격선 위치만 보일 때도 표시가 빠지지 않는다
 */
function isSplit(all: P1Year[] | null | undefined, pk: string, year: number): boolean {
  const rows = (all ?? []).filter((y) => y.year === year);
  return rows.length ? rows.some((y) => y.split) : splitYear(pk, year) !== null;
}
function useSplitYears(pk: string): number[] {
  const all = useContext(P1YearsContext);
  return (splitUnit(pk)?.years ?? []).map((y) => y.year).filter((y) => isSplit(all, pk, y));
}
/** 연도별 근거 표 위 안내 상자 */
export function SplitNotice({ pk }: { pk: string }) {
  const n = splitNotice(pk, useSplitYears(pk));
  return n && <p className="yt-split"><b>분리 전 학과 결과</b> · {n.lead}<b>{n.fromUnit}</b>{n.tail}</p>;
}
/** 연도별 근거 표 아래 각주 */
export function SplitFootnote({ pk }: { pk: string }) {
  const years = useSplitYears(pk), from = splitNotice(pk, years)?.fromUnit;
  return from ? <span className="note">{splitFootnote(years, from)}</span> : null;
}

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
          {s.label} {s.h === "mask" ? <span className="na">확인 중</span> : <b className="num">{s.value}{s.unit ?? ""}</b>}
          {s.kind === "alt" && s.basis && s.h !== "mask" ? <small> {s.basis}</small> : null}
          {s.fs && s.h !== "mask" ? <small> {s.fs}점 만점</small> : null}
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
  if (rows.length===1 && rows[0].wk) return <span className="na">—</span>;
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
  const stats: { label: string; value: string | number | null; unit: string | null; h?: "mask" | "nodiff"; kind?: "alt"; basis?: string | null; fs?: string }[] = metrics.length ? metrics.map(m => ({ label: m.metric_name, value: m.value, unit: m.unit }))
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
      if (s.h === "mask") return <span key={i} className="m">{s.label} <span className="na">확인 중</span></span>;
      if (s.kind === "alt") return <span key={i} className="m">{s.label} <b className="num">{s.value}{s.unit ?? ""}</b>{s.basis ? <small> {s.basis}</small> : null}{s.fs ? <small> {s.fs}점 만점</small> : null}</span>;
      return <span key={i} className="m">
        {avg ? "과목평균 백분위 70%컷" : s.label} <b className="num">{avg && conv ? conv.average : s.value ?? "미발표"}{s.unit ?? ""}</b>{s.fs ? <small> {s.fs}점 만점</small> : null}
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
    {!suppress && <span className="cl-g">{line.mine ? `· ${line.basis === "overall" ? "나(전체 성적)" : "나"} 상위 ${line.mine}%` : <span className="na">내 위치 없음</span>}</span>}
    {!suppress && line.basis === "overall" && <span className="cl-s"> · 국·수·탐 표준점수 합 기준</span>}
  </>;
}

/**
 * 2026-12-14 하태성 님 지적(국민대 건축학부): 연도별 근거 한 해 = 발표 지표 하나당 한 줄.
 * 학년도·모집인원·경쟁률·충원인원은 1페이지와 같은 값(P1YearsContext), 줄마다 대학 발표 값 · 그 값의 누적 백분위 · 내 위치.
 * 2026-12-14 회신20(하태성 님 결정): '차이' 칸을 뺀다. 연도마다 모형·산식·분모가 달라 올해 위치에서 지난 합격선 위치를 빼 보이지 않는다.
 * 발표 값만 있고 위치가 없으면 이유를, 위치만 있고 점수가 없으면 지표 이름을 적는다('자료 없음'과 위치가 한 줄에 같이 나오지 않게).
 */
type Pub = { label: string; value: string | null; unit: string | null; h?: "mask" | "nodiff"; kind?: "alt"; basis?: string | null; fs?: string };
/** 위치로 바꾸지 않은 까닭: 지표 이름으로만 판단한다(값을 보고 짐작하지 않음) */
export function noPositionReason(label: string): string {
  if (/백분위/.test(label)) return "백분위 지표라 위치로 바꾸지 않음";
  if (/등급/.test(label)) return "등급 지표라 위치로 바꾸지 않음";
  return "위치 자료 없음";
}
/** 보류 칸(2026-12-15 담당자 회신24·25)의 위치 칸 문구 */
const HOLD_REASON = "값 확인 중이라 위치로 바꾸지 않음";
type Line = { pub: ReactNode; cut: string | null; mine: ReactNode | null; reason: string | null };
/** 2026-12-16 하태성 님 지적: '내 위치와 비교' 칸은 방향을 말로(상위 %는 작을수록 앞). 내 위치 숫자는 표 밖에 한 번만. 같은 날 절충안: 차이(%p)도 함께 */
export function cmpText(c: NonNullable<CutoffLine["cmp"]>): string {
  if (c.dir === "overlap") return "비슷(범위 걸침)";
  // 2026-12-16 담당자 회신28 후속 09-7: 표시값이 0 이면 '같은 수준'
  if (c.dir === "same" || c.gap === "0.00") return "같은 수준";
  const amt = c.gap ? `${c.gap}%p ` : "";
  return c.dir === "ahead" ? `합격선보다 ${amt}앞` : `합격선보다 ${amt}뒤`;
}
function cmpCell(l: CutoffLine): ReactNode {
  if (!l.cmp) return null;
  const cls = l.cmp.gap === "0.00" ? "same" : l.cmp.dir;
  return <span className={`yt-cmp ${cls}`}>{cmpText(l.cmp)}{l.basis === "overall" ? <small> 전체 성적 기준</small> : null}</span>;
}

/** 모형 추정 위치 칸 문구(서버 label 은 따로, 화면에 '참고'를 쓰지 않음 11-22)(2026-12-15 회신26 답신). 내 위치와 견주지 않는다 */
function refText(r: YearCutoffRefDto): string {
  const n = Number(r.reference_top_percent);
  return `모형 추정 · 상위 ${Number.isFinite(n) ? n.toFixed(2) : r.reference_top_percent}%`;
}

/** 학년도마다 기준이 다른 학과의 기준 이름(2026-12-26). 이름과 값이 모두 같은 1페이지 성적에서만 가져오고, 이미 기준이 적힌 이름에는 붙이지 않는다 */
function basisOf(rows: P1Year[], label: string, value: string | number | null | undefined): string | null {
  if (/환산|백분위|등급|총점/.test(label)) return null;
  return rows.flatMap((y) => y.stats).find((s) => s.kind !== "alt" && s.basis && sameMetric(s.label, label) && equalStat(value, s.value))?.basis ?? null;
}

export function YearEvidence({ pk, year, metrics, fillMetric, lines, final, note, refs = [], personal, catholic }: {
  personal?:boolean; catholic?:{label:string;score:string}[];
  pk: string; year: number; metrics: HistoricalMetricDto[]; fillMetric: HistoricalMetricDto | null; lines: CutoffLine[]; final: boolean; note?: HistoryNote | null;
  /** 그해 참고 모형 추정(표시 전용) */
  refs?: YearCutoffRefDto[];
}) {
  const all = useContext(P1YearsContext);
  const source = useExtra(pk, year);
  const rows = (all ?? []).filter((y) => y.year === year);
  const loading = all === undefined;
  // 대학 발표 값: 판정 근거 지표가 있으면 그것, 없으면 1페이지 ①②, 둘 다 없으면 분리·명칭 변경 전 공통 입결(history-notes)
  // 2026-12-23 홍익33: 서버 판정 근거의 '50%컷'이 실제로는 평균인 행은 1페이지 ①②(평균·70%컷)를 쓴다. 1페이지 값이 아직 없으면 50%컷만 뺀다
  const meanCol = isMeanColumn(pk, year);
  if (meanCol) metrics = rows.some((y) => y.stats.length) ? [] : metrics.filter((m) => !sameMetric(m.metric_name, "50%컷"));
  let pubs: Pub[] = metrics.length
    ? metrics.map((m) => ({ label: m.metric_name, value: m.value === null ? null : String(m.value), unit: m.unit, basis: basisOf(rows, m.metric_name, m.value) }))
    : rows.flatMap((y) => y.stats.map((s: P1YearStat) => ({ label: s.label, value: s.value, unit: s.unit, ...(s.h ? { h: s.h } : {}), ...(s.kind ? { kind: s.kind } : {}), basis: s.basis ?? null, ...(s.fs ? { fs: s.fs } : {}) })));
  // 2026-12-15: 대체 발표값은 같은 해 지난 합격선 줄에 같은 이름이 있으면 뺀다(그 줄을 둔다).
  // 그 줄에 발표 값이 없으면 같은 이름의 대체 값을 짧은 기준과 함께 붙인다(우송대 간호 2026 평균 191.4 백분위, ship298 전과 같은 값)
  const lineNames = lines.map((l) => l.publishedMetric ?? l.metric);
  const altOfLine = new Map(lineNames.map((n) => [n, altForLine(pubs, n)]));
  pubs = dropAltDuplicates(pubs, lineNames);
  const notes: ReactNode[] = [];
  if (pubs.length === 0 && note) pubs = note.stats.map(([label, value]) => ({ label, value, unit: null }));
  if (note) notes.push(<span key="n" className="m">{note.text}</span>);
  const primary = source?.extra.find((x) => x.alt != null);
  const conv = source?.conversion;
  for (const [i, x] of (source?.extra ?? []).entries()) {
    notes.push(<span key={`x${i}`} className="m"><b>{x.text}</b>{x.alt && <span className="m">출처 비교 · {x.alt}</span>}</span>);
  }
  pubs = pubs.filter((s) => {
    const seventy = /70\s*%?\s*(컷|cut)/i.test(s.label) && !/최초|전체합격|평균점수/.test(s.label);
    return !(primary?.compared && seventy && (equalStat(s.value, primary.compared) || equalStat(s.value, primary.value)));
  });
  const pubText = (s: Pub) => {
    const seventy = /70\s*%?\s*(컷|cut)/i.test(s.label) && !/최초|전체합격|평균점수/.test(s.label);
    const avg = !!conv && seventy && equalStat(s.value, conv.average);
    if (s.h === "mask") return <>{s.label} <span className="na">확인 중</span></>;
    const full = s.fs ? <small> {s.fs}점 만점</small> : null;
    if (s.kind === "alt") return <>{s.label} <b className="num">{s.value}{s.unit ?? ""}</b>{s.basis ? <small> {s.basis}</small> : null}{full}</>;
    return <>{avg ? "과목평균 백분위 70%컷" : s.label} {s.value === null ? <span className="na">미발표</span> : <><b className="num">{avg && conv ? conv.average : s.value}{s.unit ?? ""}</b>{s.basis && !avg ? <small> {s.basis}</small> : null}{full}</>}</>;
  };
  const used = new Set<number>();
  const out: Line[] = [];
  for (const l of lines) {
    const name = l.publishedMetric ?? l.metric;
    const at = pubs.findIndex((s, i) => !used.has(i) && s.kind !== "alt" && sameMetric(s.label, name));
    if (at >= 0) used.add(at);
    const special = !!conv && sameMetric(name, conv.metric) && equalStat(l.sourcePercent, conv.rank) && !l.scope;
    const suppress = special || (final && (l.basis === "overall" || l.metric.includes("전형 총점")));
    const pub = special && conv
      ? <>최종등록자 수능 70%컷 · 대학 환산 <b className="num">{conv.converted}</b>점 기준</>
      : at >= 0 ? pubText(pubs[at])
      : <>{l.metric}{l.publishedValue ? <> <b className="num">{l.publishedValue}</b>{basisOf(rows, l.metric, l.publishedValue) ? <small> {basisOf(rows, l.metric, l.publishedValue)}</small> : null}</> : (() => { const alt = altOfLine.get(name); return alt ? <> <b className="num">{alt.value}{alt.unit ?? ""}</b>{alt.basis ? <small> {alt.basis}</small> : null}</> : null; })()}</>;
    // 2026-12-15 담당자 회신24·25: 보류 칸(mask·nodiff)은 값만 두고 위치·내 위치를 붙이지 않는다
    if (at >= 0 && !special && pubs[at].h) {
      out.push({ pub: <>{pub}{l.scope && <span className="cl-s"> · {l.scope}</span>}{l.sourceNote && <small className="cl-sn"> · {l.sourceNote}</small>}</>, cut: null, mine: null, reason: HOLD_REASON });
      continue;
    }
    out.push({
      pub: <>{pub}{l.scope && <span className="cl-s"> · {l.scope}</span>}{l.sourceNote && <small className="cl-sn"> · {l.sourceNote}</small>}</>,
      cut: `상위 ${l.cutoff}%`,
      mine: suppress || !l.mine || !l.cmp ? <span className="na">{noCmpReason(suppress, !!l.mine)}</span> : cmpCell(l),
      reason: null,
    });
  }
  // 2026-12-15 회신26 답신: 지난 합격선 위치가 없는 발표 값 줄에 같은 이름의 참고 모형 추정을 따로 적는다(내 위치는 붙이지 않음)
  // Match one original published cell. Estimated positions never enter cut or mine.
  const languageReason = (s: Pub): string | null => {
    if (!personal || !final || s.h || s.kind === "alt" || s.value == null
        || /최초|전체합격|평균|백분위|등급|최저|실기/.test(s.label) || !/^\d+(\.\d+)?$/.test(s.value)) return null;
    const cut = s.label.match(/(50|70)\s*%?\s*(?:컷|cut)/i)?.[1];
    if (!cut || pubs.filter(p => p.kind !== "alt" && sameMetric(p.label, s.label)).length !== 1
        || lines.some(l => sameMetric(l.publishedMetric ?? l.metric, s.label))) return null;
    const matches = refs.filter(r => r.academic_year === year && sameMetric(s.label, r.published_metric));
    const r = matches[0];
    if (matches.length !== 1 || !r || r.label !== "지정 과목 독립 추정"
        || r.observation_id !== "estimate:lang-v1:" + year + ":" + cut + ":" + pk
        || r.published_metric !== cut + "%컷" || typeof r.published_value !== "string"
        || !/^\d+(\.\d+)?$/.test(r.published_value) || Number(r.published_value) !== Number(s.value)
        || !/^\d{1,2}\.\d{6}$/.test(r.reference_top_percent)) return null;
    const micro = Number(r.reference_top_percent.replace(".", ""));
    const pct = (Math.floor((micro + 50000) / 100000) / 10).toFixed(1);
    return "추정 위치 · 상위 " + pct + "% · 지정 외국어 등급이 다른 수능 영역 성적과 독립적으로 분포한다고 가정해 추정한 위치입니다.";
  };
  const refUsed = new Set<number>();
  const refOf = (label: string) => {
    const j = refs.findIndex((r, k) => r.label !== "지정 과목 독립 추정" && !refUsed.has(k) && sameMetric(label, r.published_metric));
    if (j < 0) return null;
    refUsed.add(j);
    return refs[j];
  };
  pubs.forEach((s, i) => {
    if (used.has(i)) return;
    const ref = !s.h && s.kind !== "alt" && s.value !== null ? refOf(s.label) : null;
    // 대체 발표값(kind alt)은 보류 문구가 아니라 '위치 환산 없음'(이유가 다름)
    out.push({ pub: pubText(s), cut: null, mine: null, reason: ref ? refText(ref) : s.kind === "alt" ? ALT_NO_POSITION : s.h ? HOLD_REASON : s.value === null ? "—" : (languageReason(s) ?? noPositionReason(s.label)) });
  });
  refs.forEach((r, k) => {
    if (r.label === "지정 과목 독립 추정" || refUsed.has(k) || lines.some((l) => sameMetric(l.publishedMetric ?? l.metric, r.published_metric))) return;
    out.push({ pub: <>{r.published_metric}{r.published_value ? <> <b className="num">{r.published_value}</b></> : null}</>, cut: null, mine: null, reason: refText(r) });
  });
  // 모집·경쟁·충원(1페이지와 같은 값). 0 과 미발표(—) 를 나눈다
  const quota = rows.map((y) => y.quota ?? null).find((v) => v !== null) ?? null;
  const ratio = rows.map((y) => y.ratio ?? null).find((v) => v !== null) ?? null;
  // 2026-12-15 회신26 답신: 원서접수 기준 등 모집인원·경쟁률 꼬리 문구(1페이지와 같게)
  const rnote = rows.map((y) => y.rnote ?? null).find((v) => v !== null) ?? null;
  const tail = rnote ? <small className="yt-rn">{rnote}</small> : null;
  if (catholic && !pubs.some(s=>s.h==="mask")) {
    // Keep only response-backed statistics. Do not infer a missing or suppressed result.
    const pairs = year===2025 ? [657.7,656.5] : [667.7,666.5];
    const seen = new Set<number>();
    const was = out.slice();
    out.length=0;
    for(const s of [...catholic,...pubs.map(p=>({label:p.label,score:String(p.value)}))]){
      const i=s.label.includes("평균")?0:/70/.test(s.label)?1:-1;
      if (i===-1 || seen.has(i) || Number(s.score)!==pairs[i]) continue;
      seen.add(i);
      out.push({pub:<>{i===0?"수능 평균":"수능 70%컷"} <b>{s.score}점</b></>,cut:null,mine:null,reason:"수능 반영분"});
    }
    if (!seen.size) for(const w of was) out.push({...w,cut:null,mine:null,reason:"수능 반영분"});
    else for(const s of pubs) {
      if(s.label.includes("평균") || /70/.test(s.label))continue;
      out.push({pub:pubText(s),cut:null,mine:null,reason:"별도 발표 지표"});
    }
  }
  const span = Math.max(out.length, 1);
  const head = (
    <>
      <th scope="row" className="num" rowSpan={span}>{year}{isSplit(all, pk, year) ? <small className="yt-chip">분리 전</small> : null}</th>
      <td className="r num" rowSpan={span}>{loading ? <span className="na sk" aria-busy="true" /> : quota !== null ? <>{quota}{tail}</> : <span className="na">—</span>}</td>
      <td className="r num" rowSpan={span}>{loading ? <span className="na sk" aria-busy="true" /> : ratio ? <>{`${ratioText(ratio)}:1`}{tail}</> : <span className="na">—</span>}</td>
      <td className="r" rowSpan={span}>
        {fillMetric ? (fillMetric.value === null ? <span className="na">미발표</span> : <b className="num">{fillMetric.value}</b>) : <P1FillCell year={year} />}
      </td>
    </>
  );
  const extra = notes.length ? <span className="yt-n">{notes}</span> : null;
  if (personal && pk==="2027:1000010774" && year===2026 && !out.length && !metrics.length && !loading) {
    return <tbody><tr>{head}<td colSpan={3}>동일 지역의사 전형의 2026학년도 입시결과를 확인할 수 없습니다.</td></tr></tbody>;
  }
  if (rows.length === 1 && rows[0].wk && !out.length && !metrics.length && !refs.length && !note) {
    const wk = rows[0].wk;
    return <tbody><tr>{head}<td colSpan={3}><WkDescription value={wk} />
      {wk.extra && <> · 지원 {wk.extra.applicants}명</>}</td></tr></tbody>;
  }
  if (out.length === 0) {
    return (
      <tbody>
        <tr>
          {head}
          <td colSpan={3}>{loading ? <span className="na sk" aria-busy="true" /> : <>{extra}<span className="na">자료 없음</span></>}</td>
        </tr>
      </tbody>
    );
  }
  return (
    <tbody>
      {out.map((l, i) => (
        <tr key={i}>
          {i === 0 && head}
          <td>{i === 0 && extra}{l.pub}</td>
          {l.reason !== null ? (
            <td colSpan={2} className="na">{l.reason}</td>
          ) : (
            <>
              <td className="r num">{l.cut}</td>
              <td className="r num">{l.mine ?? <span className="na">—</span>}</td>
            </>
          )}
        </tr>
      ))}
    </tbody>
  );
}
