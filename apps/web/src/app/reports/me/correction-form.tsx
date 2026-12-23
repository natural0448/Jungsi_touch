"use client";

import { useRef, useEffect, useActionState } from "react";
import { requestCorrection, type CorrectionFormState } from "./correction-actions";

/**
 * 요청이 저장되면 본체에 관리자 알림 메일을 부탁한다(2026-12-23 하태성 님). 메일 설정은 본체에만 있다.
 * 점수·이름은 보내지 않고, 본체가 로그인한 회원의 접수 요청을 다시 찾는다. 실패해도 접수는 그대로다.
 */
async function sendRequest(prev: CorrectionFormState, fd: FormData): Promise<CorrectionFormState> {
  const r = await requestCorrection(prev, fd);
  if (r?.ok) void fetch("/notify/correction", { method: "POST", keepalive: true }).catch(() => {});
  return r;
}

/**
 * 성적 정정 요청 양식(2026-10-28 사용자 결정): 바르게 고칠 점수. 성적표 사진은 받지 않는다(2026-12-23 하태성 님 결정).
 * 관리자가 승인하면 이 단계의 성적을 한 번 더 입력할 수 있다.
 */
export function CorrectionForm({ savedScores, preview = false }: { savedScores: string; preview?: boolean }) {
  const submitted=useRef(false);
  const [state, action, pending] = useActionState<CorrectionFormState, FormData>(sendRequest, null);

  useEffect(()=>{if(!pending && state && !state.ok)submitted.current=false;},[pending,state]);

  if (state?.ok) {
    return (
      <p className="rp-note" role="status">
        정정 요청을 접수했습니다. 관리자가 확인해 승인하면 이 화면에서 성적을 다시 입력할 수 있습니다.
      </p>
    );
  }

  return (
    <form
      className="rp-correct"
      onSubmit={e=>{
        if(preview || submitted.current || pending){e.preventDefault();return;}
        submitted.current=true;
      }}
      action={action}
    >
      <input type="hidden" name="saved_scores" value={savedScores} />
      <label>
        <b>바르게 고칠 점수</b>
        <span className="hint">예: 수학(미적분) 표준점수 128 → 131, 영어 등급 3 → 2</span>
        <textarea name="request_text" required maxLength={500} rows={3} />
      </label>
      {state && !state.ok && <p className="rp-err" role="alert">{state.error}</p>}
      <p className="hint">정정은 이 시험 단계에서 한 번뿐입니다. 승인된 뒤 다시 입력한 성적은 더 고칠 수 없습니다.</p>
      <button type="submit" className="btn p" disabled={pending || preview}>
        {pending ? "보내는 중…" : "정정 요청 보내기"}
      </button>
    </form>
  );
}
