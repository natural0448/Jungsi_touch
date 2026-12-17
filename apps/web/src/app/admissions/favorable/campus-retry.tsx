"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * 2026-12-17 화면팀 확인(ship342): 첫 열기에 일반 추천이 '환산 유불리 비교를 이번에 끝내지 못했습니다'로 오고
 * 새로 고치면 정상으로 나온다. 같은 리포트 판에서 한 번만 1.5초 뒤 다시 불러온다(계정 동시 요청 한도 때문에 바로 겹치지 않게).
 */
export function CampusRetry({ k }: { k: string }) {
  const router = useRouter();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const key = `cr:${k}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      return;
    }
    setOn(true);
    const t = setTimeout(() => router.refresh(), 1500);
    return () => clearTimeout(t);
  }, [k, router]);
  return on ? <p className="fv-ref-note" role="status">다시 확인하는 중…</p> : null;
}
