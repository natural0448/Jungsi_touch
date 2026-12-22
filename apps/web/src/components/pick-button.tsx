"use client";

import { useActionState, useEffect } from "react";
import { togglePick, type PickResult } from "@/app/shortlist-actions";
import { enqueue } from "@/lib/client-queue";
import { ProScopeFields, useProScope } from "@/components/pro-scope";
import { clearPickDelta, setPickDelta, usePickDeltas, type PickMeta } from "@/lib/pick-store";

const INITIAL: PickResult = { error: null };
// 여러 곳을 빠르게 담아도 한 번에 하나씩 보낸다(같은 계정 요청 겹침 방지, 2026-11-21)
// 실패하면 방금 덮어 보인 담기·빼기를 지워 서버 값으로 돌린다(lib/pick-store)
const queuedPick = (prev: PickResult, fd: FormData) => enqueue(async () => {
  const r = await togglePick(prev, fd);
  if (r.error) clearPickDelta(String(fd.get("offering_id") ?? ""));
  return r;
});

/** 담기·빼기 버튼. 서버가 바꾸지 못했으면 버튼 옆에 이유를 보인다. 보내는 중에는 다시 누르지 못한다 */
/** variant "x": 핵심 지원 학교 띠의 학교별 빼기(2026-12-16). label 은 읽어 주는 이름 */
/** meta: 띠에 바로 보일 이름·모집군(없으면 '방금 담은 모집단위'로 센다) */
export function PickButton({ id, on: saved, variant = "pill", label, meta }: { id: string; on: boolean; variant?: "pill" | "wide" | "wild" | "x"; label?: string; meta?: PickMeta }) {
  const [state, action, pending] = useActionState(queuedPick, INITIAL);
  // 2026-12-22 하태성 님 지적(담기 반영이 느림): 누르는 즉시 담음·빼기·띠 셈이 바뀐다(lib/pick-store). 저장 응답은 4페이지 전체를
  // 다시 계산하지 않는다. 실패하면 원래대로 돌아가며 이유를 옆에 보인다
  const delta = usePickDeltas().get(id);
  const on = delta ? delta.on : saved;
  useEffect(() => { if (delta && delta.on === saved) clearPickDelta(id); }, [delta, saved, id]);
  const submit = (fd: FormData) => { setPickDelta(id, !on, meta); action(fd); };
  // 전문가용 빼기가 아직 없으면(서버 준비 전) 띠의 ×는 숨기고 '담음'은 누를 수 없게 둔다(오류 문구 대신, 2026-12-16)
  const scope = useProScope();
  const locked = saved && !!scope && scope.can_remove === false;
  if (locked && variant === "x") return null;
  if (locked) {
    return (
      <span className={variant === "wild" ? "pick-wild" : undefined} title="전문가용 빼기는 준비 중입니다">
        {variant === "pill" ? <button className="pick on" aria-pressed disabled>담음</button>
          : variant === "wide" ? <button className="btn" disabled>핵심 지원 학교에 담음</button>
          : <button className="on" aria-pressed disabled>핵심 지원 학교에 담음</button>}
      </span>
    );
  }
  return (
    <form action={submit} className={variant === "wild" ? "pick-wild" : variant === "x" ? "pick-xf" : undefined}>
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
