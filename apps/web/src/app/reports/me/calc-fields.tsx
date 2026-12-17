"use client";

import { useState } from "react";
import { GW_EXCLUDED, HN_EXCLUDED, HN_OVER_CAP, calcBreakdown, calcDefaults, type CalcFieldDto } from "@/lib/school-record";

/**
 * 2026-12-18 서버 dep_r166·dep_pro_r132: 원자료 입력(광주대·호남대). 점수는 서버가 계산한다(직접 점수는 422).
 * 대상 밖(검정고시·외국고·학폭 감점·2015 개정 이전)은 저장 단추를 막고 수능 성분 비교 안내만.
 */
export function CalcFields({ calc, values, disabled, onChange, onBlocked }: {
  calc: CalcFieldDto;
  values?: Record<string, string>;
  disabled?: boolean;
  onChange?: () => void;
  /** 대상 밖이면 true(저장 단추 막음) */
  onBlocked?: (b: boolean) => void;
}) {
  const init = { ...calcDefaults(calc), ...(values ?? {}) };
  const [kind, setKind] = useState(init.calc_kind ?? "");
  const [violence, setViolence] = useState(init.calc_violence === "on");
  const gw = calc.mode === "gw_domestic";
  const domestic = gw ? "domestic" : "domestic2015";
  const pick = (k: string) => { setKind(k); onBlocked?.(k !== "" && k !== domestic); onChange?.(); };
  const blocked = (kind !== "" && kind !== domestic) || (gw && violence);
  const inp = (name: string, label: string, mode: "decimal" | "numeric", ph?: string) => (
    <label className="sj-n"><span>{label}</span>
      <input name={name} inputMode={mode} autoComplete="off" defaultValue={init[name] ?? ""} placeholder={ph} disabled={disabled || blocked} onChange={onChange} aria-label={label} />
    </label>
  );
  const done = calcBreakdown(calc);

  return (
    <div className="c-ded sj">
      <fieldset className="sj-ded" disabled={disabled}>
        <legend>원자료 입력 <small>점수는 대학 방식으로 자동 계산</small></legend>
        <input type="hidden" name="calc_kind" value={kind} />
        <div className="sj-kinds" role="radiogroup" aria-label="학력 구분">
          {(gw
            ? [["domestic", "국내 고등학교"], ["ged", "검정고시"], ["foreign", "외국 고등학교"]]
            : [["domestic2015", "국내 고등학교(2015 개정 교육과정)"], ["before2015", "2015 개정 이전 졸업"], ["ged", "검정고시"]]
          ).map(([k, t]) => (
            <label key={k}><input type="radio" name="calc-kind-ui" checked={kind === k} onChange={() => pick(k)} /> {t}</label>
          ))}
        </div>
        {kind === domestic && gw && (
          <div className="sj-row">
            {inp("calc_average", "평균등급", "decimal", "예: 3.27")}
            {inp("calc_absent", "결석일수", "numeric", "없으면 0")}
            <label className="sj-chk"><input type="checkbox" name="calc_violence" checked={violence} onChange={(e) => { setViolence(e.target.checked); onBlocked?.(e.target.checked); onChange?.(); }} /> 학교폭력 조치사항 감점 해당</label>
            <small className="sj-foot">평균등급: 국어·영어·수학·사회(과학·한국사) 교과별 상위 4과목 평균, 진로선택 제외. 소수 셋째 자리에서 반올림. 결석일수: 학생부 출결상황의 결석일수</small>
          </div>
        )}
        {kind === domestic && !gw && (
          <div className="sj-row">
            {inp("calc_average", "평균등급", "decimal", "예: 4.20")}
            {[1, 2, 3].map((i) => (
              <label key={i} className="sj-n"><span>진로선택 {i}</span>
                <select name={`calc_career${i}`} defaultValue={init[`calc_career${i}`] ?? ""} onChange={onChange} aria-label={`진로선택 상위 ${i}번째 과목 성취도`}>
                  <option value="">없음</option><option value="A">A</option><option value="B">B</option><option value="C">C</option>
                </select>
              </label>
            ))}
            <label className="sj-n"><span>이수단위 합 70 이상</span>
              <select name="calc_units70" defaultValue={init.calc_units70 ?? ""} onChange={onChange} aria-label="이수단위 합 70 이상 여부">
                <option value="">고르기</option><option value="yes">예</option><option value="no">아니오</option>
              </select>
            </label>
            <small className="sj-foot">진로선택은 성취도 높은 과목부터 최대 3과목, 없으면 비워 둡니다</small>
          </div>
        )}
        {blocked && <p className="sj-now need">{gw ? GW_EXCLUDED : HN_EXCLUDED}</p>}
        {!blocked && calc.hold === "over_cap" && <p className="sj-now need">{HN_OVER_CAP}</p>}
        {!blocked && calc.hold !== "over_cap" && done && <p className="sj-now">대학 계산: {done}</p>}
      </fieldset>
    </div>
  );
}
