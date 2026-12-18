"use client";

import { useState } from "react";
import {
  SANGJI_NEED_DEDUCTION, checkDeduction, deductionText, sangjiDeduction,
  type DeductionFieldDto,
} from "@/lib/school-record";

/**
 * 2026-12-17 서버 dep_r165·dep_pro_r131: 상지대 교과 + 출결 감점(담당자 v3 team_a/05 1절).
 * 교과는 위 숫자 칸(120.1~200 또는 0, 어디가 산출점수). 여기서는 출결 감점 입력.
 * 2026-12-18 하태성 님 방향: 어디가 산출점수 한 칸 입력으로 통일 — 등급 평균 → 교과점수 계산 도움은 뺐다.
 * 감점을 고르지 않고 저장하면 내신이 판정에 반영되지 않는다(수능 성분 비교 그대로).
 */
export function SangjiDeduction({ ded, values, disabled, onChange }: {
  ded: DeductionFieldDto;
  /** 저장 실패 뒤 다시 그릴 때 넣었던 값 */
  values?: Record<string, string>;
  disabled?: boolean;
  onChange?: () => void;
  /** (2026-12-18 계산 도움을 빼서 쓰지 않음) */
  valueInput?: () => HTMLInputElement | null;
}) {
  const src = ded.source;
  const init = (k: string, saved: string | number | undefined) => values?.[k] ?? (saved === undefined ? "" : String(saved));
  const [kind, setKind] = useState<string>(values?.ded_kind ?? src?.kind ?? "");
  const [f, setF] = useState<Record<string, string>>({
    ded_absent: init("ded_absent", src?.kind === "school" ? src.absent : undefined),
    ded_late: init("ded_late", src?.kind === "school" ? src.late : undefined),
    ded_early: init("ded_early", src?.kind === "school" ? src.early : undefined),
    ded_missed: init("ded_missed", src?.kind === "school" ? src.missed : undefined),
    ded_average: init("ded_average", src?.kind === "ged" ? src.average : undefined),
    ded_points: init("ded_points", src?.kind === "direct" ? src.points : undefined),
  });
  const set = (k: string, v: string) => { setF((o) => ({ ...o, [k]: v })); onChange?.(); };
  const preview = (() => {
    const r = checkDeduction((k) => (k === "ded_kind" ? kind : f[k] ?? ""));
    if (!r.ok || !r.value) return null;
    const p = sangjiDeduction(r.value);
    return p === null ? null : deductionText(r.value);
  })();
  const num = (k: string, label: string) => (
    <label className="sj-n"><span>{label}</span>
      <input name={k} inputMode="numeric" autoComplete="off" value={f[k]} disabled={disabled} onChange={(e) => set(k, e.target.value)} aria-label={`상지대 ${label} 횟수`} />
    </label>
  );

  return (
    <div className="c-ded sj">
      <fieldset className="sj-ded" disabled={disabled}>
        <legend>출결 감점</legend>
        <input type="hidden" name="ded_kind" value={kind} />
        <div className="sj-kinds" role="radiogroup" aria-label="출결 감점 입력 방법">
          {([["school", "학생부 출결"], ["ged", "검정고시"], ["direct", "대학 확인 감점"]] as const).map(([k, t]) => (
            <label key={k}><input type="radio" name="sj-kind-ui" checked={kind === k} onChange={() => { setKind(k); onChange?.(); }} /> {t}</label>
          ))}
        </div>
        {kind === "school" && (
          <div className="sj-row">
            {num("ded_absent", "미인정 결석")}{num("ded_late", "미인정 지각")}{num("ded_early", "미인정 조퇴")}{num("ded_missed", "미인정 결과")}
            <small className="sj-foot">학생부 출결상황의 미인정 횟수. 질병·인정 결석은 넣지 않습니다. 없으면 0을 넣습니다.</small>
          </div>
        )}
        {kind === "ged" && (
          <div className="sj-row">
            <label className="sj-n"><span>검정고시 평균</span>
              <input name="ded_average" inputMode="decimal" autoComplete="off" value={f.ded_average} onChange={(e) => set("ded_average", e.target.value)} aria-label="상지대 검정고시 평균" />
            </label>
            <small className="sj-foot">성적증명서 평균 60~100. 95 이상 0점, 85 이상 5점, 70 이상 10점, 60 이상 15점</small>
          </div>
        )}
        {kind === "direct" && (
          <div className="sj-row">
            <label className="sj-n"><span>감점</span>
              <select name="ded_points" value={f.ded_points} onChange={(e) => set("ded_points", e.target.value)} aria-label="상지대 대학 확인 감점">
                <option value="">고르기</option>
                {["0", "5", "10", "15", "25"].map((p) => <option key={p} value={p}>{p}점</option>)}
              </select>
            </label>
            <small className="sj-foot">대학에서 확인받은 출결 감점</small>
          </div>
        )}
        <p className={`sj-now${ded.points === null && !preview ? " need" : ""}`}>
          {preview ?? (ded.points !== null ? `저장된 출결 감점 ${ded.points}점` : SANGJI_NEED_DEDUCTION)}
        </p>
      </fieldset>
    </div>
  );
}
