"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProActionState } from "./actions";

/** 같은 성적(profile)으로는 이 탭에서 한 번만 자동으로 찾는다(실패해도 다시 돌지 않게) */
export const autoFindKey = (profileId: string) => `pro-autofind:${profileId}`;
/** 2026-12-16 담당자 회신28 후속 09-5: 찾기를 보낸 대상(기관·학생·성적). 늦게 온 응답은 지금 대상과 같을 때만 반영한다 */
export const autoFindTarget = (f: Record<string, string>) => `${f.org_id ?? ""}|${f.student_id ?? ""}|${f.profile_id ?? ""}`;

/**
 * 2026-11-24 대표님 결정: ② 유리한 대학 찾기에 결과가 아예 없으면(성적 저장 때 자동 찾기 실패) 화면을 열 때 한 번 알아서 찾는다.
 * 찾는 동안 안내를 보이고, 끝나면 화면을 새로 받아 목록을 그린다. 실패하면 사유와 함께 아래 찾기 버튼이 그대로 남는다
 */
/** keySuffix: 같은 성적이라도 다른 까닭으로 한 번 더 찾을 때(2026-12-14 실채점 캠퍼스 추천이 없는 옛 결과) */
export function AutoFind({ act, fields, children, keySuffix = "" }: { act: (prev: ProActionState, fd: FormData) => Promise<ProActionState>; fields: Record<string, string>; children: React.ReactNode; keySuffix?: string }) {
  const [state, action, pending] = useActionState<ProActionState, FormData>(act, null);
  const [, start] = useTransition();
  const [refreshing, startRefresh] = useTransition();
  const [skipped, setSkipped] = useState(false);
  const router = useRouter();
  const fired = useRef(false);
  const refreshStarted = useRef(false);
  const sent = useRef<string | null>(null);
  const target = autoFindTarget(fields);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    const k = autoFindKey(fields.profile_id ?? "") + keySuffix;
    try {
      if (sessionStorage.getItem(k)) {
        setSkipped(true);
        return;
      }
      sessionStorage.setItem(k, "1");
    } catch {
      /* 저장소를 못 쓰면 이번 한 번만 찾는다 */
    }
    const fd = new FormData();
    for (const [n, v] of Object.entries(fields)) fd.set(n, v);
    sent.current = autoFindTarget(fields);
    start(() => action(fd));
  }, [action, fields, keySuffix]);
  useEffect(() => {
    if (!state?.done) return;
    // 학생을 바꾸거나 리포트가 바뀐 뒤 늦게 온 응답은 버린다(화면을 새로 받지 않음)
    if (sent.current !== target) return;
    refreshStarted.current = true;
    startRefresh(() => router.refresh());
  }, [state, router, target]);
  // 찾은 뒤 새로 받은 화면에도 결과가 없으면(드문 경우) 버튼과 안내로 돌아간다
  const stale = sent.current !== null && sent.current !== target;
  if (skipped || stale || state?.error || (state?.done && refreshStarted.current && !refreshing)) {
    return (
      <>
        {state?.error && !stale && <p className="err" role="alert">{state.error}</p>}
        {children}
      </>
    );
  }
  return (
    <section className="gate flat" aria-live="polite">
      <h2>{state?.done ? "찾았습니다. 목록을 불러오는 중입니다…" : "이 학생에게 유리한 대학을 찾는 중입니다…"}</h2>
      <p>{pending ? "저장한 성적으로 계산합니다. 잠시만 기다려 주세요." : "잠시만 기다려 주세요."}</p>
    </section>
  );
}
