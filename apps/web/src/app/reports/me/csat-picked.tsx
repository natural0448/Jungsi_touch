import { conditions } from "@/lib/personal-access";
/** 실채점 비교 제한(서버 전용 명부에서 서버가 만들어 넘긴다. 2026-12-18부터 개인용·전문가용 공통 — 전문가용은 restrict 로 켠다) */
export type PickedLimits = Record<string, "component" | "axis">;
import { TERM, GROUP, POSITION_GUIDE } from "@/lib/terms";
import { siteName } from "@/lib/teaching-site";
import { csatC1Score, csatNoJudgmentView } from "@/lib/csat-conditions";
import { schoolRecordHref, supplementNote } from "@/lib/school-record";
import { P1YearsLoader } from "./p1-years-loader";
import { holdIneligibleBand, INELIGIBLE_CANDIDATE_NOTICE, isIneligibleAssessment } from "@/lib/candidate-eligibility";
import Link from "@/components/link";
import { CsatAdvantage, CsatBadge, CsatScore, csatGainView } from "@/components/csat-badge";
import { heldBand } from "@/lib/csat-held";
import { finalDisplayPoint, personalCsatPoint, personalCsatScore } from "@/lib/personal-csat-point";
import { csatExceptionView, exceptionCls } from "@/lib/csat-exceptions";
import { isCsatFinalOverall, isProvisionalOverall, type AssessmentDto, type CsatMinimum, type OverallAnalysisDto, type ReferenceBandDto } from "@/lib/dto";
import type { PickedItem } from "@/lib/shortlist";
import { POSITION_NONE_DESC, positionNoneLabel } from "@/lib/position-note";
import { page } from "@/lib/routes";
import type { ReactNode } from "react";
import { CsatDetail } from "@/app/admissions/possibilities/parts";

/*
  리포트 탭(2026-11-23 대표님 결정, 5번째 탭)·인쇄본의 '담은 학교' 표 — 수능 가채점 리포트.
  4페이지와 같은 값(서버 dep_r29~r34 판정 행: 7단계·내 환산점수·대학 안 내 위치·환산 유불리)을 군별로 모아 보인다.
  판정 보류 모집단위(csat-held)·예외 17곳(csat-exceptions)은 4페이지와 같은 이름으로. 서버 전용 모듈을 import 하지 않는다.
*/
const GROUPS = ["가", "나", "다"] as const;

function rankText(b?: ReferenceBandDto | null): string | null {
  // 2026-12-18 D안: 위치 central 이 없는 한 단계 판정 줄은 불리한 끝 한 값 + 보수 추정
  if (b && !b.held && b.edgeView?.worst) return `상위 ${b.edgeView.worst}% · 보수 추정${b.score_scope === "school_record_applied" || (b.record_assumption as { in_total?: unknown } | undefined)?.in_total === true ? " · 수능 반영분 기준" : ""}`;
  const r = b && !b.held ? b.school_rank : null;
  if (!r) return null;
  const main = r.central ?? r.best ?? r.worst;
  if (!main) return null;
  const range = r.best && r.worst && r.best !== r.worst ? `${r.best}~${r.worst}` : null;
  const t = r.central && range ? `상위 ${main}% (${range})` : range ? `상위 ${range}%` : `상위 ${main}%`;
  // 2026-12-17 서버 dep_r148: 내신 넣은 줄의 위치는 수능 반영분 분포 기준
  const ra = b?.record_assumption as { in_total?: unknown } | undefined;
  return b?.score_scope === "school_record_applied" || ra?.in_total === true ? `${t} · 수능 반영분 기준` : t;
}

export function CsatPickedTable({ items, bands, a, print = false, min = {}, single = false, limits = {}, restrict = single }: { items: PickedItem[]; bands: Record<string, ReferenceBandDto>; a: OverallAnalysisDto; print?: boolean; min?: Record<string, CsatMinimum>; single?: boolean; limits?: PickedLimits; restrict?: boolean }) {
  const p4 = page("PAGE-03").path;
  return (
    <div className="rp-cp">
      {GROUPS.map((g) => {
        const rows = items.filter((it) => (it.offering?.group ?? "") === g);
        if (!rows.length) return null;
        return (
          <section key={g} className="rp-cp-g" aria-label={`${g}군 담은 학교`}>
            <h3>{g}군 <span className="num">{rows.length}</span></h3>
            <div className="rp-cp-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">대학 · 학과</th>
                    <th scope="col">지원가능성</th>
                    <th scope="col">내 환산점수</th>
                    <th scope="col">{TERM.school}</th>
                    <th scope="col">환산 유불리</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((it) => {
                    const o = it.offering!;
                    const ineligible = isIneligibleAssessment(it.assessment);
                    const raw = holdIneligibleBand(heldBand(it.offering_id, bands[it.offering_id]), ineligible);
                    const point = single && isProvisionalOverall(a);
                    const sourceBand = point ? personalCsatPoint(raw) : restrict && isCsatFinalOverall(a) ? finalDisplayPoint(raw) : raw;
                    const scope=restrict && isCsatFinalOverall(a) ? limits[it.offering_id] : undefined;
                    const band = sourceBand && sourceBand.score_scope!=="school_record_applied" && (scope==="axis" || (scope==="component" && sourceBand.score_scope!=="csat_component")) ? {...sourceBand,held:true} : sourceBand;
                    const ex = band || ineligible ? null : csatExceptionView(it.offering_id, a);
                    const rank = rankText(band);
                    const c1Base = band ? null : csatC1Score(it.offering_id, a);
                    const c1 = point ? personalCsatScore(c1Base) : c1Base;
                    const nj = ineligible ? INELIGIBLE_CANDIDATE_NOTICE : band || ex ? null : csatNoJudgmentView(it.offering_id, a, min[it.offering_id]);
                    return (
                      <tr key={it.offering_id}>
                        <th scope="row">
                          <b>{siteName(o)}</b> {o.department}
                          {o.track && <small> · {o.track}</small>}
                        </th>
                        <td data-l="지원가능성">
                          {band && !ineligible ? <><CsatBadge band={band} id={it.offering_id} final={isCsatFinalOverall(a)} />{scope==="component" && (conditions(it.offering_id) ? <small> · {conditions(it.offering_id)}</small> : <small className="cmp-note"> · 수능 성분만 비교</small>)}</> : ex ? <span className={`st ${exceptionCls(ex)}`} title={ex.desc}>{ex.label}</span> : <><span className={`st ${nj?.cls ?? "check"}`} title={nj?.desc ?? POSITION_NONE_DESC}>{nj?.label ?? positionNoneLabel(isCsatFinalOverall(a))}</span>{single && nj?.label === "내신 입력 필요" && <Link className="sr-go" href={schoolRecordHref(it.offering_id)}>내신 입력하기</Link>}</>}
                        </td>
                        <td className="r" data-l="내 환산점수">{band?.school_score ? <CsatScore band={band} /> : c1 ? <span className="score" title={c1.label}><b className="num">{c1.central ?? `${c1.low}~${c1.high}`}</b>{c1.recordSupplement && <small className="sr-split" title={supplementNote(c1.recordSupplement)}>추정 총점 {c1.recordSupplement.total}</small>}</span> : "—"}</td>
                        <td className="r num" data-l={TERM.school}>{rank ?? "—"}</td>
                        <td className="r" data-l="환산 유불리">{csatGainView(band) ? <CsatAdvantage band={band} /> : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {items.some((it) => !it.offering) && <p className="rp-foot">담은 학교 가운데 지금 목록에서 찾을 수 없는 곳이 있습니다. 모집단위가 바뀌었을 수 있으니 4페이지에서 다시 확인해 주세요.</p>}
      {!print && (
        <div className="acts">
          <Link className="btn" href={p4}>{page("PAGE-03").label}에서 고치기</Link>
        </div>
      )}
      <p className="rp-foot">
        {isCsatFinalOverall(a) ? "모두 성적표(실채점) 성적으로 계산한 값입니다. " : "모두 가채점 원점수로 추정한 값입니다. "}내 환산점수는 대학별 방식으로 계산한 점수라 학교끼리 크기를 비교하지 않습니다.
        {TERM.school}는 이 대학 방식 점수로 본 위치(같은 점수 포함)이고, 환산 유불리는 {GROUP.school} 총점 위치와 이 대학 방식 위치를 견준 값(+면 유리)입니다. {POSITION_GUIDE}
        지원가능성은 합격 확률이 아닙니다.
      </p>
    </div>
  );
}

/** 담은 학교 하나의 가채점 상세 카드(4페이지 펼친 상세와 같음, 담기 단추 없음) */
export function csatDetailOf(it: PickedItem, bands: Record<string, ReferenceBandDto>, a: OverallAnalysisDto, min: Record<string, CsatMinimum> = {}, single = false, withYears = false, limits: PickedLimits = {}, srBase?: string, restrict = single): ReactNode {
  if (!it.offering) return null;
  const ineligible = isIneligibleAssessment(it.assessment);
  const raw = holdIneligibleBand(heldBand(it.offering_id, bands[it.offering_id]), ineligible);
  const point = single && isProvisionalOverall(a);
  const band = (point ? personalCsatPoint(raw) : restrict && isCsatFinalOverall(a) ? finalDisplayPoint(raw) : raw) ?? null;
  const c1 = csatC1Score(it.offering_id, a);
  // 2026-12-13 하태성 님 지적: 리포트 상세에도 5페이지와 같은 연도별 근거·과거 입결
  const final = withYears && isCsatFinalOverall(a);
  const cuts = raw?.year_cutoffs ?? a.provisional_school_display?.[it.offering_id]?.year_cutoffs;
  const refs = raw?.year_cutoff_refs ?? a.provisional_school_display?.[it.offering_id]?.year_cutoff_refs;
  const yearsA = cuts || refs?.length ? ({ offering_id: it.offering_id, ...(cuts ? { year_cutoffs: cuts } : {}), ...(refs?.length ? { year_cutoff_refs: refs } : {}) } as AssessmentDto) : null;
  return <CsatDetail srBase={srBase} policy={restrict && isCsatFinalOverall(a)?(limits[it.offering_id]??"open"):undefined} years={final ? { a: yearsA, overall: a.provisional_school_display?.[it.offering_id]?.reason === "years_only" ? null : a.overall ?? null } : null} o={it.offering} band={band} exception={ineligible ? null : csatExceptionView(it.offering_id, a)} noJudgment={ineligible ? INELIGIBLE_CANDIDATE_NOTICE : csatNoJudgmentView(it.offering_id, a, min[it.offering_id])} c1={point ? personalCsatScore(c1) : c1} extras={null} picked acts={false} final={isCsatFinalOverall(a)} />;
}

/**
 * 담은 학교별 상세(2026-11-24 대표님 지적: 리포트·인쇄본에 학과 상세가 없었다). 표 아래에 학교마다 4페이지와 같은 상세 카드를 붙인다.
 * 인쇄본(print)은 접지 않고 모두 펼치고, 리포트 탭은 학교마다 접어 둔다. wrap 이 있으면 카드를 감싼다(인쇄본: 모집 정보·연도별 입결)
 */
export function CsatPickedDetails({ items, bands, a, print = false, wrap, min = {}, single = false, limits = {}, srBase, restrict = single }: { items: PickedItem[]; bands: Record<string, ReferenceBandDto>; a: OverallAnalysisDto; print?: boolean; wrap?: (it: PickedItem, detail: ReactNode) => ReactNode; min?: Record<string, CsatMinimum>; single?: boolean; limits?: PickedLimits; srBase?: string; restrict?: boolean }) {
  const rows = items.filter((it) => it.offering);
  if (!rows.length) return null;
  return (
    <div className="rp-cpd">
      <h3>학교별 상세</h3>
      {rows.map((it) => {
        const o = it.offering!;
        const title = <><b>{siteName(o)}</b> {o.department}{o.track && <small> · {o.track}</small>}{o.group && <small> · {o.group}군</small>}</>;
        // 2026-12-14 하태성 님 지적: 인쇄본(wrap)에도 연도별 근거·과거 입결 표. 1페이지 값은 PrintDetail 의 받은 자료(extras.p1)로 채운다
        const body = wrap ? wrap(it, csatDetailOf(it, bands, a, min, single, true, limits, srBase, restrict)) : <div className="ps rp-ps"><div className="detail"><P1YearsLoader offering={it.offering_id} university={o.university_name}>{csatDetailOf(it, bands, a, min, single, true, limits, srBase, restrict)}</P1YearsLoader></div></div>;
        return print ? (
          <section key={it.offering_id} className="rp-cpd-i" aria-label={`${siteName(o)} ${o.department} 상세`}>
            <h4>{title}</h4>
            {body}
          </section>
        ) : (
          // 2026-12-14: 접혀 있어 연도별 근거가 빠진 것처럼 보였다. 처음부터 펼쳐 둔다(접기는 그대로 가능)
          <details key={it.offering_id} className="rp-cpd-i" open>
            <summary>{title}</summary>
            {body}
          </details>
        );
      })}
    </div>
  );
}
