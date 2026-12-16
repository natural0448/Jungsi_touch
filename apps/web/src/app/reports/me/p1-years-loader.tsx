"use client";

import { useEffect, useState, type ReactNode } from "react";
import { P1YearsContext } from "@/app/admissions/possibilities/p1-year-cell";
import type { P1Year } from "@/app/admissions/possibilities/extras-actions";

/**
 * 리포트 학교별 상세의 연도별 근거 표에 1페이지 대학 발표 성적·충원인원을 채운다(2026-12-13 하태성 님 지적).
 * 5페이지 펼치기와 같은 주소에서 받는다. 받지 못하면 '자료 없음'·'—'으로 그린다.
 */
export function P1YearsLoader({ offering, university, children }: { offering: string; university: string; children: ReactNode }) {
  const [p1, setP1] = useState<P1Year[] | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    fetch(`/jeongsi/admissions/possibilities/p1-years?personal=1&offering=${encodeURIComponent(offering)}&university=${encodeURIComponent(university)}`)
      .then((r) => (r.ok ? r.json() : { p1: null }))
      .then((b: { p1?: P1Year[] | null }) => { if (live) setP1(Array.isArray(b.p1) ? b.p1 : null); })
      .catch(() => { if (live) setP1(null); });
    return () => { live = false; };
  }, [offering, university]);
  return <P1YearsContext.Provider value={p1}>{children}</P1YearsContext.Provider>;
}
