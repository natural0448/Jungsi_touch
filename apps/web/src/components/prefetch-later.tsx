"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";

/**
 * 2026-12-13 하태성 님 요청(5페이지 쪽 넘김이 2~4초): 지금 쪽을 다 그린 뒤 잠시 쉬었다가 다음에 열 쪽을 통째로 미리 받는다.
 * 누르면 받아 둔 화면이 바로 뜬다(5분 기억). 공용 링크는 미리 받기를 꺼 두었으므로(계정 동시 처리 한도) 한 곳만 골라 넘긴다.
 * 분석 요청은 유료 이용권에 하루 한도가 없다(단계별 입력권이 대신함).
 */
export function PrefetchLater({ hrefs, delayMs = 700 }: { hrefs: string[]; delayMs?: number }) {
  const router = useRouter();
  const key = hrefs.join("\n");
  useEffect(() => {
    if (!key) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const t = setTimeout(() => {
      for (const h of key.split("\n")) {
        try { router.prefetch(h, { kind: "full" as PrefetchKind }); } catch { /* 미리 받기는 덤 */ }
      }
    }, delayMs);
    return () => clearTimeout(t);
  }, [key, delayMs, router]);
  return null;
}
