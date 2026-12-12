"use client";
import NextLink from "next/link";
import { useEffect, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import type { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";

const FULL = "full" as PrefetchKind;
/** 이 탭에서 이미 미리 받은 주소(5분 안). 같은 쪽을 두 번 받지 않는다 */
const asked = new Map<string, number>();
const KEEP_MS = 4 * 60 * 1000;
function once(router: ReturnType<typeof useRouter>, h: string) {
  const at = asked.get(h);
  if (at && Date.now() - at < KEEP_MS) return;
  asked.set(h, Date.now());
  try { router.prefetch(h, { kind: FULL }); } catch { /* 미리 받기는 덤 */ }
}
const saveData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * 2026-12-13 하태성 님 요청(5페이지 쪽 넘김 2~4초): 지금 쪽을 다 그린 뒤 쪽 번호 줄에서 바로 누를 수 있는 쪽을
 * 앞에서부터 하나씩(gapMs 간격) 통째로 미리 받는다. 누르면 받아 둔 화면이 바로 뜬다.
 * 한꺼번에 받지 않는 것은 계정 동시 처리 한도(유료 2) 때문이다 — 공용 링크의 미리 받기 끄기 이유와 같다.
 * 분석 요청은 유료 이용권에 하루 한도가 없다(단계별 입력권이 대신함).
 */
export function PrefetchLater({ hrefs, delayMs = 700, gapMs = 2000 }: { hrefs: string[]; delayMs?: number; gapMs?: number }) {
  const router = useRouter();
  const key = hrefs.join("\n");
  useEffect(() => {
    if (!key || saveData()) return;
    const list = key.split("\n");
    const timers = list.map((h, i) => setTimeout(() => once(router, h), delayMs + i * gapMs));
    return () => timers.forEach(clearTimeout);
  }, [key, delayMs, gapMs, router]);
  return null;
}

/** 손을 올리거나(마우스)·닿거나(손가락)·초점이 오면 그 쪽을 바로 받기 시작한다 */
export function PrefetchLink(props: ComponentProps<typeof NextLink>) {
  const router = useRouter();
  const h = typeof props.href === "string" ? props.href : null;
  const warm = () => { if (h && !saveData()) once(router, h); };
  return <NextLink prefetch={false} {...props} onPointerEnter={warm} onTouchStart={warm} onFocus={warm} />;
}
