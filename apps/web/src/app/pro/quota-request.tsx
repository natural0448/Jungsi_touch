"use client";

import { useActionState, useState } from "react";
import type { MyQuotaRequest } from "@/lib/pro-quota";
import { cancelQuotaRequestAction, requestQuotaAction, type QuotaState } from "./management/quota-actions";

/*
  교사·강사 → 기관 관리자 '학생 수 요청'(2026-12-03 하태성 님 요청, 본체 마이그레이션 118).
  버튼을 누르면 몇 명·메모 칸이 열리고, 보내면 기관 관리자에게 알림이 간다. 처리 안 된 요청이 있으면 그 내용을 보이고 고쳐 보내거나 취소한다.
*/
const DONE: Record<string, string> = {
  approved: "수락됨",
  acknowledged: "확인됨",
  declined: "거절됨",
};

export function QuotaRequest({ orgId, req }: { orgId: number; req: MyQuotaRequest | null }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<QuotaState, FormData>(requestQuotaAction, null);
  const [cState, cancel, cPending] = useActionState<QuotaState, FormData>(cancelQuotaRequestAction, null);
  const waiting = req?.status === "pending";
  const last = req && req.status !== "pending" && req.status !== "cancelled" && DONE[req.status] ? req : null;

  return (
    <div className="pro-qreq" id="quota-request">
      {waiting && (
        <p className="pro-qreq-st" role="status">
          기관 관리자에게 학생 <b className="num">{req!.extra}</b>명을 요청했습니다 · 처리 기다리는 중
          {req!.note && <small> · 메모: {req!.note}</small>}
        </p>
      )}
      {!waiting && last && (
        <p className="pro-qreq-st">
          지난 요청({last.extra}명): <b>{DONE[last.status]}</b>
          {last.status === "approved" && last.quota_after != null && <> · 이제 {last.quota_after}명까지 추가할 수 있습니다</>}
          {last.admin_note && <small> · 관리자 메모: {last.admin_note}</small>}
        </p>
      )}
      {!open ? (
        <div className="acts">
          <button type="button" className="btn" onClick={() => setOpen(true)}>{waiting ? "요청 고쳐 보내기" : "기관 관리자에게 학생 수 요청"}</button>
          {waiting && (
            <form action={cancel}>
              <input type="hidden" name="request_id" value={req!.id} />
              <button type="submit" className="btn" disabled={cPending}>{cPending ? "취소 중…" : "요청 취소"}</button>
            </form>
          )}
        </div>
      ) : (
        <form action={action} className="pro-qreq-form">
          <input type="hidden" name="org_id" value={orgId} />
          <label>
            더 필요한 학생 수
            <input name="extra" type="number" inputMode="numeric" min={1} max={1000} required defaultValue={waiting ? req!.extra : 1} className="pro-quota-in" />
            <span>명</span>
          </label>
          <label className="pro-qreq-memo">
            메모(선택)
            <input name="note" type="text" maxLength={200} defaultValue={waiting ? req!.note ?? "" : ""} placeholder="예: 3학년 2반 상담 학생 추가" />
          </label>
          <div className="acts">
            <button type="submit" className="btn p" disabled={pending}>{pending ? "보내는 중…" : "요청 보내기"}</button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>닫기</button>
          </div>
        </form>
      )}
      {state?.ok && <p className="ok" role="status">{state.ok}</p>}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      {cState?.ok && <p className="ok" role="status">{cState.ok}</p>}
      {cState?.error && <p className="err" role="alert">{cState.error}</p>}
      <p className="pro-note">요청하면 기관 관리자에게 알림이 갑니다. 기관 관리자가 수락하면 받은 학생 수가 요청한 만큼 늘어나고, 결과는 알림으로 알려 드립니다.</p>
    </div>
  );
}
