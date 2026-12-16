"use client";

import { useActionState, useRef, useState } from "react";
import { saveSchoolRecord, type SchoolRecordState } from "./school-record-actions";
import {
  checkSchoolRecordValue, correctionsAfterSave, fieldCapText, fieldHint, schoolRecordLocked, valueText,
  type SchoolRecordFieldDto, type SchoolRecordSchoolDto,
} from "@/lib/school-record";

/**
 * 2026-12-17 서버 dep_r151(하태성 님 결정): 학교마다 한 칸 직접 입력(고르기 상자 없음).
 * 학교 카드: 반영 요소 + 숫자 칸 + '/ 만점', 아래 가능한 점수. 틀린 값은 저장 확인 전에 막는다(횟수를 쓰지 않게)
 */
export function SchoolRecordFieldForm({ s, f, idem, action = saveSchoolRecord, hidden }: { s: SchoolRecordSchoolDto; f: SchoolRecordFieldDto; idem: string; action?: (prev: SchoolRecordState, fd: FormData) => Promise<SchoolRecordState>; hidden?: Record<string, string> }) {
  const [state, act, pending] = useActionState<SchoolRecordState, FormData>(action, null);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const locked = schoolRecordLocked(s);
  const after = correctionsAfterSave(s);
  const def = state && !state.ok ? state.values.value ?? "" : valueText(f.value);
  const hint = fieldHint(f);
  const cap = fieldCapText(f);

  const check = () => {
    const r = checkSchoolRecordValue(f, String(new FormData(form.current!).get("value") ?? ""));
    if (!r.ok) return setErr(r.error);
    if (r.value === null) return setErr("점수를 넣어 주세요.");
    setErr(null);
    setConfirming(true);
  };

  return (
    <form ref={form} action={act} className="sr-form" onSubmit={() => setConfirming(false)}>
      <input type="hidden" name="school_id" value={s.school_id} />
      <input type="hidden" name="idem" value={idem} />
      <input type="hidden" name="mode" value="one" />
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className="sr-field">
        <span className="sr-comp">{f.component || "학생부"}</span>
        {f.input_open ? (
          <span className="sr-inp">
            <input
              name="value"
              inputMode="decimal"
              autoComplete="off"
              defaultValue={def}
              disabled={locked || pending}
              onChange={() => { setErr(null); setConfirming(false); }}
              aria-label={`${s.school} 내신 점수`}
            />
            {cap && <span className="sr-cap">/ {cap}</span>}
          </span>
        ) : (
          <span className="st check" title="대학 자료를 확인하고 있어 아직 입력할 수 없습니다">확인 중</span>
        )}
      </label>
      {f.input_open && hint && <p className="sr-hint">{hint}</p>}
      {f.closed_groups > 0 && <p className="sr-hint">일부 학과는 반영 방식 확인 중</p>}
      {(err || (state && !state.ok)) && <p className="rp-err" role="alert">{err ?? (state && !state.ok ? state.error : null)}</p>}
      {state?.ok && <p className="sr-done" role="status">{state.message}</p>}
      {!f.input_open ? null : locked ? (
        <p className="sr-lock">저장 4번(첫 입력 1회·정정 3회)을 모두 써서 더 고칠 수 없습니다.</p>
      ) : confirming ? (
        <div className="sr-confirm" role="dialog" aria-label="내신 점수 저장 확인">
          <p>{after === null ? "관리자 미리보기 계정이라 저장 횟수 한도가 없습니다." : <>저장 후 정정은 <b>{after}회</b> 남습니다.{after === 0 && " 이번이 마지막 저장입니다."}</>}</p>
          <div className="acts">
            <button type="submit" className="btn p" disabled={pending}>{pending ? "저장 중" : "저장"}</button>
            <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={pending}>다시 보기</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn p" onClick={check} disabled={pending}>저장</button>
      )}
    </form>
  );
}
