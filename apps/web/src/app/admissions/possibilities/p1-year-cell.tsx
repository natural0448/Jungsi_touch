"use client";

import { createContext, useContext } from "react";
import type { P1Year } from "./extras-actions";

/** 펼친 모집단위의 1페이지 학년도별 성적. undefined = 받는 중, null = 받지 못함 */
export const P1YearsContext = createContext<P1Year[] | null | undefined>(undefined);

/** 연도별 근거의 '대학 발표 입시결과' 칸: 1페이지와 같은 ①② 성적(2026-11-17 대표님 결정 1-가) */
export function P1YearCell({ year }: { year: number }) {
  const all = useContext(P1YearsContext);
  // 받는 중(2026-11-27): 문구 대신 글자 없는 자리
  if (all === undefined) return <span className="na sk" aria-busy="true" />;
  const stats = (all ?? []).filter((y) => y.year === year).flatMap((y) => y.stats);
  if (stats.length === 0) return <span className="na">자료 없음</span>;
  return (
    <>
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
  if (rows.length === 0) return <span className="na">—</span>;
  const fill = rows.map((y) => y.fill ?? null).find((v) => v !== null) ?? null;
  return fill === null ? <span className="na">미발표</span> : <b className="num">{fill}</b>;
}
