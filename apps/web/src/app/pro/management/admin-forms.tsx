"use client";

import { useActionState } from "react";
import type { ProMemberPageDto } from "@/lib/pro-dto";
import { archiveStudentAction, assignStudentAction, type ProActionState } from "../actions";
import { handleQuotaRequestAction, setQuotaAction, type QuotaState } from "./quota-actions";

const ROLE = { teacher: "교사", viewer: "열람 전용", org_admin: "기관 관리자" } as const;

/** 담당 지정: 이 기관의 교사·열람 전용을 체크해 저장(체크한 사람 전체가 새 담당).
 * 2026-11-30 대표님 결정: 열람 전용도 지정된 학생만 보므로 후보에 넣는다(11-13 결정 대체). 열람 전용은 성적 입력·분석은 못 하고 보기만 한다. 기관 관리자도 담당이 되면 교사처럼 입력한다(11-30) */
export function AssignForm({ orgId, studentId, version, assigned, members, idem }: { orgId: string; studentId: string; version: number; assigned: string[]; members: ProMemberPageDto["items"]; idem: string }) {
  const [state, action, pending] = useActionState<ProActionState, FormData>(assignStudentAction, null);
  const pickable = members.filter((m) => m.status === "active" && (m.role === "teacher" || m.role === "org_admin" || m.role === "viewer"));
  return (
    <form action={action} className="pro-assign">
      <input type="hidden" name="org_id" value={orgId} />
      <input type="hidden" name="student_id" value={studentId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="idem" value={idem} />
      {pickable.map((m) => (
        <label key={m.subject_id}>
          <input type="checkbox" name="teacher" value={m.subject_id} defaultChecked={assigned.includes(m.subject_id)} />
          {m.display_name || `이름 준비 중 · ${m.member_id}번`} · {ROLE[m.role]}
        </label>
      ))}
      <button className="btn" type="submit" disabled={pending}>{pending ? "저장 중…" : "담당 저장"}</button>
      {state?.error && <span className="err" role="alert">{state.error}</span>}
    </form>
  );
}

/** 학생 보관: 확인란을 체크해야 보낸다 */
export function ArchiveForm({ orgId, studentId, version, idem }: { orgId: string; studentId: string; version: number; idem: string }) {
  const [state, action, pending] = useActionState<ProActionState, FormData>(archiveStudentAction, null);
  return (
    <form action={action} className="pro-assign">
      <input type="hidden" name="org_id" value={orgId} />
      <input type="hidden" name="student_id" value={studentId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="idem" value={idem} />
      <label><input type="checkbox" name="confirm" /> 보관 확인</label>
      <button className="btn" type="submit" disabled={pending}>{pending ? "보관 중…" : "보관"}</button>
      {state?.error && <span className="err" role="alert">{state.error}</span>}
    </form>
  );
}

/** 교사별 학생 수 저장(2026-11-29). 숫자를 넣고 저장하면 바로 옆에 결과가 나온다 */
export function QuotaForm({ memberId, quota, used, seats, label }: { memberId: number; quota: number; used: number; seats: number | null; label: string }) {
  const [state, action, pending] = useActionState<QuotaState, FormData>(setQuotaAction, null);
  return (
    <form action={action} className="pro-assign">
      <input type="hidden" name="member_id" value={memberId} />
      <input name="quota" type="number" inputMode="numeric" min={used} max={seats ?? undefined} defaultValue={quota} aria-label={`${label} 받은 학생 수`} className="pro-quota-in" />
      <span>명</span>
      <button className="btn" type="submit" disabled={pending}>{pending ? "저장 중…" : "저장"}</button>
      {state?.ok && <span className="ok" role="status">{state.ok}</span>}
      {state?.error && <span className="err" role="alert">{state.error}</span>}
    </form>
  );
}

/** 학생 수 요청 처리(2026-12-03, 본체 118). 수락하면 그 선생님 몫이 요청 수만큼 늘고, 결과는 선생님에게 알림으로 간다 */
export function HandleRequestForm({ requestId, extra, label, quotaMode }: { requestId: number; extra: number; label: string; quotaMode: boolean }) {
  const [state, action, pending] = useActionState<QuotaState, FormData>(handleQuotaRequestAction, null);
  if (state?.ok) return <span className="ok" role="status">{state.ok}</span>;
  return (
    <form action={action} className="pro-assign pro-qhandle">
      <input type="hidden" name="request_id" value={requestId} />
      <input name="admin_note" type="text" maxLength={200} placeholder="메모(선택, 선생님에게 함께 보냄)" aria-label={`${label} 요청 메모`} />
      <button className="btn p" type="submit" name="decision" value="approve" disabled={pending}>
        {pending ? "처리 중…" : quotaMode ? `수락(+${extra}명)` : "확인"}
      </button>
      <button className="btn" type="submit" name="decision" value="decline" disabled={pending}>거절</button>
      {state?.error && <span className="err" role="alert">{state.error}</span>}
    </form>
  );
}
