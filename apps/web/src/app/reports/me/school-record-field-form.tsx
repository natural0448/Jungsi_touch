"use client";

import { useActionState, useRef, useState } from "react";
import Link from "@/components/link";
import { EULJI_RULE, checkEulji, euljiLabels, isBand, unitLimits, type EuljiBand } from "@/lib/eulji-units";
import { saveSchoolRecord, type SchoolRecordState } from "./school-record-actions";
import { SangjiDeduction } from "./sangji-deduction";
import { CalcFields } from "./calc-fields";
import {
  HN_OVER_CAP, SANGJI_NEED_DEDUCTION, calcText, checkCalc, checkDeduction, checkSchoolRecordValue, correctionsAfterSave, deductionText, correctionsLeft, fieldCapText, fieldRange, allowedFull, fieldValueText, fieldWhat, schoolRecordLocked, valueText,
  type SchoolRecordFieldDto, type SchoolRecordSchoolDto,
} from "@/lib/school-record";

/**
 * 2026-12-17 하태성 님 의견: 학교 한 줄 표(휴대폰은 한 줄 카드).
 * 학교 | 넣을 점수 | 입력칸 | 가능한 점수 | 상태. 틀린 값은 칸 바로 아래 빨간 글씨로 저장 전에 막는다(횟수를 쓰지 않게).
 * 저장 확인 창에는 학교·점수를 크게. 서버 dep_r151 한 칸(field) 저장 { value }
 */
export function SchoolRecordFieldForm({ s, f, idem, action = saveSchoolRecord, hidden, mine = false, focus = false, depts, deptCount, deptHref, done }: {
  s: SchoolRecordSchoolDto; f: SchoolRecordFieldDto; idem: string;
  action?: (prev: SchoolRecordState, fd: FormData) => Promise<SchoolRecordState>; hidden?: Record<string, string>;
  mine?: boolean; focus?: boolean;
  /** 반영 학과 이름(학교 상세를 받았을 때만). 없으면 deptHref 로 상세를 연다 */
  depts?: string[] | null; deptCount: number; deptHref: string;
  /** 저장 직후 한 줄 결과 */
  done?: { text: string; href: string } | null;
}) {
  const [state, act, pending] = useActionState<SchoolRecordState, FormData>(action, null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [pickDed, setPickDed] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const locked = schoolRecordLocked(s);
  const after = correctionsAfterSave(s);
  const left = correctionsLeft(s);
  const def = state && !state.ok ? state.values.value ?? "" : valueText(f.value);
  const isEulji = !hidden && action === saveSchoolRecord && s.school_id === "126" && (s.eulji_rule === EULJI_RULE || f.eulji_rule === EULJI_RULE) && !f.calc && !f.deduction;
  const firstBand = state && !state.ok ? state.values.eulji_units : f.eulji_units ?? s.eulji_units;
  const [units, setUnits] = useState<EuljiBand>(isBand(firstBand) ? firstBand : "unknown");
  const [lo, hi] = unitLimits[units];
  const cap = isEulji ? (hi/100).toFixed(2) : fieldCapText(f);
  // 2026-12-21 서버 dep_r217 회신: field.cap 은 카탈로그 만점(100) 그대로 — '넣을 점수' 글은 고른 구분의 상한(94·100)으로
  const what = fieldWhat(isEulji ? { ...f, cap: hi / 100 } : f);
  const entered = fieldValueText(f.value);
  const errText = err ?? (state && !state.ok ? state.error : null);

  const check = () => {
    const fd = new FormData(form.current!);
    // 2026-12-18 서버 dep_r166: 원자료 학교(광주대·호남대)는 점수 칸 없이 원자료만 보낸다
    if (f.calc) {
      const c = checkCalc(f.calc.mode, (k) => String(fd.get(k) ?? ""));
      if (!c.ok) return setErr(c.error);
      setErr(null);
      setPick(null);
      setPickDed(calcText(c.value));
      return dlg.current?.showModal();
    }
    if (isEulji) {
      // 범위는 이수단위 구분 기준만(칸 만점·최소값으로 다시 막지 않는다)
      const checkUnits = checkEulji(fd.get("value"), fd.get("eulji_units"));
      if (!checkUnits.ok) return setErr(checkUnits.error);
      setErr(null);
      setPickDed(null);
      setPick(checkUnits.value);
      return dlg.current?.showModal();
    }
    const r = checkSchoolRecordValue(f, String(fd.get("value") ?? ""));
    if (!r.ok) return setErr(r.error);
    if (r.value === null) return setErr("점수를 넣어 주세요.");
    // 2026-12-17 서버 dep_r165: 상지대 출결 감점(고르지 않으면 감점 없이 저장 — 판정은 그대로)
    if (f.deduction) {
      const d = checkDeduction((k) => String(fd.get(k) ?? ""));
      if (!d.ok) return setErr(d.error);
      setPickDed(d.value ? deductionText(d.value) : `출결 감점 미입력 · ${SANGJI_NEED_DEDUCTION}`);
    } else setPickDed(null);
    setErr(null);
    setPick(fieldValueText(r.value));
    dlg.current?.showModal();
  };

  return (
    <form ref={form} action={act} id={`sr-${s.school_id}`} className={`sr-row${focus ? " focus" : ""}${entered ? " is-done" : " is-need"}`} onSubmit={() => dlg.current?.close()}>
      <input type="hidden" name="school_id" value={s.school_id} />
      <input type="hidden" name="idem" value={idem} />
      <input type="hidden" name="mode" value="one" />
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}

      <div className="c-school">
        <b>{s.school}</b>
        {mine && <span className="tag pick">담은 학교</span>}
        {deptCount > 0 && (depts && depts.length ? (
          <details className="sr-depts" open={focus || undefined}>
            <summary>반영 학과 {deptCount}곳</summary>
            <p>{depts.join(", ")}</p>
          </details>
        ) : (
          <Link className="sr-depts-link" href={deptHref}>반영 학과 {deptCount}곳</Link>
        ))}
        {f.closed_groups > 0 && <small className="sr-foot">일부 학과는 반영 방식 확인 중</small>}
      </div>

      <div className="c-what"><span className="c-lb">넣을 점수</span>{what}</div>

      <div className="c-input">
        {isEulji && <div className="sr-units">
          <label>교과 반영 이수단위
            <select name="eulji_units" value={units} disabled={locked || pending}
              onChange={ev => { const band = ev.currentTarget.value; if (isBand(band)) setUnits(band); setErr(null); }}>
              <option value="unknown">확인 전</option>
              <option value="lt80">80단위 미만</option>
              <option value="ge80">80단위 이상</option>
            </select>
          </label>
          <small style={{display:"block"}}>반영 교과 기준입니다. 외부에서 환산한 최종 점수를 그대로 입력하세요.</small>
          {f.eulji_recheck && <small className="sr-recheck" style={{display:"block"}}>저장한 점수가 고른 이수단위 범위 밖입니다. 구분과 점수를 다시 확인해 주세요.</small>}
        </div>}
        <span className="sr-inp">
          {!f.calc && <input
            name="value"
            // 2026-12-18 dep_r179: 하한이 음수인 학교(경기대 -0.5)는 '-'를 칠 수 있는 자판(휴대폰 소수 자판에는 '-'가 없다)
            inputMode={Number(f.min) < 0 ? "text" : "decimal"}
            autoComplete="off"
            defaultValue={def}
            disabled={locked || pending}
            onChange={() => setErr(null)}
            aria-invalid={errText ? true : undefined}
            aria-label={`${s.school} ${what}`}
          />}
          {f.calc && <span className="sr-calc-note">원자료 입력 뒤 저장</span>}
          {cap && !f.calc && <span className="sr-cap">/ {cap}</span>}
          {!locked && <button type="button" className="btn p" onClick={check} disabled={pending || (!!f.calc && blocked)}>{pending ? "저장 중" : entered ? "고쳐 저장" : "저장"}</button>}
        </span>
        {errText && <p className="sr-err" role="alert">{errText}</p>}
        {locked && <p className="sr-lock">저장 4번(첫 입력 1회·정정 3회)을 모두 써서 더 고칠 수 없습니다.</p>}
      </div>

      {/* 2026-12-17 서버 dep_r164: 간격이 고르지 않은 허용 값(광주여 교과+출결 합계)은 마우스를 올리면 전체 */}
      <div className="c-hint" title={allowedFull(f) ?? undefined}><span className="c-lb">가능한 점수</span>{isEulji ? (lo/100).toFixed(2) + "~" + (hi/100).toFixed(2) + "점" : f.calc ? "대학 방식 자동 계산" : fieldRange(f) || "-"}</div>

      <div className="c-state">
        {entered ? (
          <span className="sr-st done">입력함 {entered}점{f.calc ? " (대학 계산)" : ""} · {left === null ? "한도 없음" : locked ? "정정 횟수 소진" : `정정 ${left}회 남음`}</span>
        ) : f.calc?.hold === "over_cap" ? (
          <span className="sr-st need" title={HN_OVER_CAP}>저장함 · 판정 미반영</span>
        ) : (
          <span className="sr-st need">입력 전</span>
        )}
      </div>

      {f.calc && (
        <CalcFields calc={f.calc} value={entered} values={state && !state.ok ? state.values : undefined} disabled={locked || pending}
          onChange={() => setErr(null)} onBlocked={setBlocked} />
      )}
      {/* 2026-12-17 서버 dep_r165: 상지대 교과점수 계산·출결 감점(줄 전체 폭) */}
      {f.deduction && (
        <SangjiDeduction ded={f.deduction} values={state && !state.ok ? state.values : undefined} disabled={locked || pending}
          onChange={() => setErr(null)} valueInput={() => form.current?.elements.namedItem("value") as HTMLInputElement | null} />
      )}

      {(done || state?.ok) && (
        <p className="sr-result" role="status">
          {done ? <>{done.text} <Link href={done.href}>결과 보기</Link></> : state?.ok ? state.message : null}
        </p>
      )}

      <dialog ref={dlg} className="sf-dialog sr-confirm-dlg" aria-labelledby={`sr-c-${s.school_id}`}>
        <div className="sf-dialog-in">
          <h3 id={`sr-c-${s.school_id}`}>{f.calc ? "이 내용으로 저장할까요?" : "이 점수로 저장할까요?"}</h3>
          <p className="sr-confirm-big"><b>{s.school}</b> {pick !== null && <span className="num">{pick}점</span>}</p>
          <p className="sf-dialog-note">{what}</p>
          {isEulji && <p>반영 이수단위 {euljiLabels[units]}</p>}
          {pickDed && <p className="sf-dialog-note">{pickDed}</p>}
          <p>{after === null ? "관리자 미리보기 계정이라 저장 횟수 한도가 없습니다." : <>저장 뒤 정정 <b>{after}회</b> 남음{after === 0 && " · 이번이 마지막 저장"}</>}</p>
          <div className="sf-dialog-acts">
            <button type="button" className="btn t" onClick={() => dlg.current?.close()} disabled={pending}>다시 보기</button>
            <button type="submit" className="btn p" disabled={pending}>{pending ? "저장 중" : "이대로 저장"}</button>
          </div>
        </div>
      </dialog>
    </form>
  );
}
