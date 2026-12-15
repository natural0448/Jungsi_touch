"use client";

import { useActionState } from "react";
import { togglePick, type PickResult } from "@/app/shortlist-actions";
import { enqueue } from "@/lib/client-queue";
import { ProScopeFields } from "@/components/pro-scope";

const INITIAL: PickResult = { error: null };
// 여러 곳을 빠르게 담아도 한 번에 하나씩 보낸다(같은 계정 요청 겹침 방지, 2026-11-21)
const queuedPick = (prev: PickResult, fd: FormData) => enqueue(() => togglePick(prev, fd));

/** 담기·빼기 버튼. 서버가 바꾸지 못했으면 버튼 옆에 이유를 보인다. 보내는 중에는 다시 누르지 못한다 */
/** variant "x": 핵심 지원 학교 띠의 학교별 빼기(2026-12-16). label 은 읽어 주는 이름 */
export function PickButton({ id, on, variant = "pill", label }: { id: string; on: boolean; variant?: "pill" | "wide" | "wild" | "x"; label?: string }) {
  const [state, action, pending] = useActionState(queuedPick, INITIAL);
  return (
    <form action={action} className={variant === "wild" ? "pick-wild" : variant === "x" ? "pick-xf" : undefined}>
      <input type="hidden" name="offering_id" value={id} />
      <input type="hidden" name="selected" value={on ? "0" : "1"} />
      <ProScopeFields />
      {variant === "x" ? (
        <button className="pick-x" aria-label={`${label ?? "이 모집단위"} 빼기`} title="핵심 지원 학교에서 빼기" disabled={pending}>×</button>
      ) : variant === "pill" ? (
        <button className={`pick${on ? " on" : ""}`} aria-pressed={on} disabled={pending}>
          {on ? "담음" : "담기"}
        </button>
      ) : variant === "wide" ? (
        <button className={`btn${on ? "" : " t"}`} disabled={pending}>{on ? "핵심 지원 학교에서 빼기" : "핵심 지원 학교에 담기"}</button>
      ) : (
        <button className={on ? "on" : undefined} aria-pressed={on} disabled={pending}>
          {on ? "핵심 지원 학교에 담음" : "핵심 지원 학교에 담기"}
        </button>
      )}
      {state.error && !pending && (
        <span className="pick-err" role="alert">
          {state.error}
        </span>
      )}
    </form>
  );
}
