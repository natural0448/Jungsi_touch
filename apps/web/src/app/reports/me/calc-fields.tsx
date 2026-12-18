"use client";

import { useState } from "react";
import { SCU_EXCLUDED, SCU_GRADES, SCU_YEARS, DS_CAREER, DS_COURSE, DS_EXCLUDED, GW_EXCLUDED, HN_EXCLUDED, HN_OVER_CAP, calcBreakdown, calcDefaults, type CalcFieldDto } from "@/lib/school-record";

/**
 * 2026-12-18 서버 dep_r166·dep_pro_r132: 원자료 입력(광주대·호남대). 점수는 서버가 계산한다(직접 점수는 422).
 * 대상 밖(검정고시·외국고·학폭 감점·2015 개정 이전)은 저장 단추를 막고 수능 성분 비교 안내만.
 */
export function CalcFields({ calc, value, values, disabled, onChange, onBlocked }: {
  calc: CalcFieldDto;
  /** 서버가 계산해 저장한 점수(덕성: 100점 만점) */
  value?: string | null;
  values?: Record<string, string>;
  disabled?: boolean;
  onChange?: () => void;
  /** 대상 밖이면 true(저장 단추 막음) */
  onBlocked?: (b: boolean) => void;
}) {
  const init = { ...calcDefaults(calc), ...(values ?? {}) };
  const [kind, setKind] = useState(init.calc_kind ?? "");
  const [violence, setViolence] = useState(init.calc_violence === "on");
  const [noCareer, setNoCareer] = useState(init.calc_nocareer === "on");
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

  // 2026-12-18 서울기독대 083(scu_csat2): 학년별 등급별 과목 수 27칸 + 출결 2칸, 모두 필수
  if (calc.mode === "scu_csat2") {
    const num = (name: string, aria: string) => (
      <input name={name} inputMode="numeric" autoComplete="off" defaultValue={init[name] ?? ""} disabled={disabled} onChange={onChange} aria-label={aria} />
    );
    return (
      <div className="c-ded sj">
        <fieldset className="sj-ded" disabled={disabled}>
          <legend>원자료 입력 <small>점수는 대학 방식으로 자동 계산</small></legend>
          <input type="hidden" name="calc_kind" value="scu2027" />
          <p className="sj-foot">학교생활기록부 과목별 석차등급을 보고 등급마다 과목 수(이수단위 아님)를 넣기. 해당 과목이 없는 등급은 0</p>
          <div className="sj-scu-wrap">
            <table className="sj-scu">
              <thead><tr><th scope="col">학년</th>{SCU_GRADES.map((g) => <th key={g} scope="col">{g}등급</th>)}</tr></thead>
              <tbody>
                {SCU_YEARS.map(([y, label, what]) => (
                  <tr key={y}><th scope="row">{label}<small>{what}</small></th>
                    {SCU_GRADES.map((g) => <td key={g}>{num(`calc_y${y}g${g}`, `${label} ${g}등급 과목 수`)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sj-row">
            <label className="sj-n"><span>미인정 결석 일수</span>{num("calc_absent", "미인정(사고) 결석 일수")}</label>
            <label className="sj-n"><span>미인정 지각·조퇴·결과 합</span>{num("calc_late", "미인정(사고) 지각·조퇴·결과 합계 횟수")}</label>
            <small className="sj-foot">지각·조퇴·결과 3회는 결석 1일로 계산. 학년마다 석차등급 과목이 1개 이상 있어야 계산</small>
          </div>
          <p className="sj-foot">{SCU_EXCLUDED}</p>
          {done && <p className="sj-now">대학 계산: {done}{value ? ` → ${value}점` : ""}</p>}
        </fieldset>
      </div>
    );
  }

  // 2026-12-18 덕성여대 7001(ds_csat2): 등급 구간별 이수단위 5칸 + 진로선택 성취도별 3칸, 모두 필수
  if (calc.mode === "ds_csat2") {
    const unit = (name: string, label: string, aria: string, off = false) => (
      <label key={name} className="sj-n"><span>{label}</span>
        <input name={name} inputMode="numeric" autoComplete="off" defaultValue={off ? "" : init[name] ?? ""} disabled={disabled || off} onChange={onChange} aria-label={aria} />
      </label>
    );
    return (
      <div className="c-ded sj">
        <fieldset className="sj-ded" disabled={disabled}>
          <legend>원자료 입력 <small>점수는 대학 방식으로 자동 계산</small></legend>
          <input type="hidden" name="calc_kind" value="ds2027" />
          <p className="sj-foot">학교생활기록부 과목별 등급과 이수단위를 보고 구간별로 합해 넣기. 해당 과목이 없는 등급 구간은 0</p>
          <div className="sj-row">
            <b className="sj-h">석차등급 과목 이수단위 합</b>
            {DS_COURSE.map(([k, , l]) => unit(k, l, `석차등급 ${l} 과목 이수단위 합`))}
            <small className="sj-foot">국어·수학·영어·사회(한국사 포함)·과학, 3학년 2학기까지 전 과목</small>
          </div>
          <div className="sj-row">
            <b className="sj-h">진로선택 과목 이수단위 합</b>
            {DS_CAREER.map(([k, , l]) => unit(k, `성취도 ${l}`, `진로선택 성취도 ${l} 과목 이수단위 합`, noCareer))}
            <label className="sj-chk"><input type="checkbox" name="calc_nocareer" checked={noCareer} onChange={(e) => { setNoCareer(e.target.checked); onChange?.(); }} /> 진로선택 과목 없음</label>
            <small className="sj-foot">같은 교과의 진로선택 과목. 과목이 없으면 '진로선택 과목 없음'을 고르면 요강 표로 대신 계산</small>
          </div>
          <p className="sj-foot">{DS_EXCLUDED}</p>
          {done && <p className="sj-now">대학 계산: {done}{value ? ` → ${value}점` : ""}</p>}
        </fieldset>
      </div>
    );
  }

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
