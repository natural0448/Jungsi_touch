"use client";

import { useActionState, useRef, useState } from "react";
import { EULJI_RULE, checkEulji, isBand, unitLimits, type EuljiBand } from "@/lib/eulji-units";
import { saveSchoolRecord, type SchoolRecordState } from "./school-record-actions";
import {
  allowedOf, checkSchoolRecordValue, correctionsAfterSave, departmentName, fieldOf, groupTitle, schoolRecordLocked, valueText,
  type SchoolRecordSchoolDto,
} from "@/lib/school-record";

/** 학교 하나의 내신 점수 양식. 저장 전 '저장 후 정정은 N회 남습니다' 확인, 4번 다 쓰면 잠금 */
export function SchoolRecordForm({ s, idem }: { s: SchoolRecordSchoolDto; idem: string }) {
  const [state, act, pending] = useActionState<SchoolRecordState, FormData>(saveSchoolRecord, null);
  const [confirming, setConfirming] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const locked = schoolRecordLocked(s);
  const after = correctionsAfterSave(s);
  const open = s.groups.filter((g) => g.input_open);
  const values = state && !state.ok ? state.values : null;
  const scoped = s.school_id === "126" && (s.eulji_rule === EULJI_RULE || fieldOf(s)?.eulji_rule === EULJI_RULE);
  const initial = values?.eulji_units ?? s.eulji_units;
  const [units, setUnits] = useState<EuljiBand>(isBand(initial) ? initial : "unknown");
  const [lo, hi] = unitLimits[units];

  // 확인 창을 열기 전에 칸마다 형식을 본다(서버로 보내지 않아 횟수를 쓰지 않는다)
  const check = () => {
    const fd = new FormData(form.current!);
    let filled = 0;
    for (const g of open) {
      const r = checkSchoolRecordValue(g, String(fd.get(`g:${g.group_id}`) ?? ""));
      if (!r.ok) return setErr(`${groupTitle(g) || "입력 칸"}: ${r.error}`);
      if (r.value !== null) {
        if (scoped) {
          const v = checkEulji(r.value, units);
          if (!v.ok) return setErr(v.error);
        }
        filled++;
      }
    }
    if (!filled) return setErr("저장할 점수를 하나 이상 넣어 주세요.");
    setErr(null);
    setConfirming(true);
  };

  return (
    <form ref={form} action={act} className="sr-form" onSubmit={() => setConfirming(false)}>
      <input type="hidden" name="school_id" value={s.school_id} />
      <input type="hidden" name="idem" value={idem} />
      {scoped && <label>교과 반영 이수단위
        <select name="eulji_units" value={units} disabled={locked || pending} onChange={e=>{
          const v=e.currentTarget.value;
          if (isBand(v)) setUnits(v);
          setErr(null); setConfirming(false);
        }}>
          <option value="unknown">확인 전</option>
          <option value="lt80">80단위 미만</option>
          <option value="ge80">80단위 이상</option>
        </select>
        <small>외부에서 환산한 점수를 {(lo/100).toFixed(2)}~{(hi/100).toFixed(2)}점 범위에서 입력해 주세요.</small>
      </label>}
      <ul className="sr-groups">
        {s.groups.map((g) => {
          const allowed = allowedOf(g);
          const name = `g:${g.group_id}`;
          const def = values?.[g.group_id] ?? valueText(g.value);
          const depts = (g.departments ?? []).map(departmentName).filter((x): x is string => !!x);
          return (
            <li key={g.group_id} className={g.input_open ? "" : "closed"}>
              <div className="sr-gh">
                <b>{groupTitle(g) || "학생부"}</b>
                {g.cap !== null && g.cap !== undefined && <small>만점 {scoped ? (hi/100).toFixed(2) : String(g.cap)}</small>}
              </div>
              {depts.length > 0 && <p className="sr-depts">{depts.join(", ")}</p>}
              {g.note && <p className="sr-note">{g.note}</p>}
              {!g.input_open ? (
                <span className="st check" title="대학 자료를 확인하고 있어 아직 입력할 수 없습니다">확인 중</span>
              ) : allowed ? (
                <select name={name} defaultValue={def} disabled={locked || pending} aria-label={`${groupTitle(g)} 내신 점수`}>
                  <option value="">입력 안 함</option>
                  {allowed.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              ) : (
                <input
                  name={name}
                  inputMode={Number(g.min) < 0 ? "text" : "decimal"}
                  defaultValue={def}
                  disabled={locked || pending}
                  placeholder={scoped ? (lo/100).toFixed(2) + "~" + (hi/100).toFixed(2) : g.cap !== null && g.cap !== undefined ? `${String(g.min ?? 0)}~${String(g.cap)}` : undefined}
                  aria-label={`${groupTitle(g)} 내신 점수`}
                />
              )}
            </li>
          );
        })}
      </ul>
      {(err || (state && !state.ok)) && <p className="rp-err" role="alert">{err ?? (state && !state.ok ? state.error : null)}</p>}
      {state?.ok && <p className="sr-done" role="status">{state.message}</p>}
      {locked ? (
        <p className="sr-lock">저장 4번(첫 입력 1회·정정 3회)을 모두 써서 더 고칠 수 없습니다.</p>
      ) : open.length === 0 ? null : confirming ? (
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
