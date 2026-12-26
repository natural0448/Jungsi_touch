import { checkInput, inputConflict } from "@/lib/personal-access";
import { csatC1Score, csatNoJudgmentView } from "@/lib/csat-conditions";
import { holdIneligibleBand, INELIGIBLE_CANDIDATE_NOTICE, isConfirmedIneligible } from "@/lib/candidate-eligibility";
import { heldBand } from "@/lib/csat-held";
import { finalDisplayPoint, personalCsatPoint, personalCsatScore } from "@/lib/personal-csat-point";
import type { Cell } from "@/components/offering-parts";
import type { AssessmentDto, OfferingDto, ReportDto } from "@/lib/dto";
import { csatFinalOnly, csatJudged, pickedIds } from "@/lib/report-pure";
import { ConditionsBlock, CsatDetail, Detail } from "./parts";
import { csatExceptionView } from "@/lib/csat-exceptions";
import { SCHOOL_VIOLENCE_NOTICE, hasSchoolViolenceDeduction } from "@/lib/school-violence";
import { REGIONAL_DOCTOR_NOTICE, REGIONAL_DOCTOR_TAG, isRegionalDoctor } from "@/lib/regional-doctor";

/*
  4페이지·2페이지 펼친 상세에서 '내 리포트'로 그리는 카드. 서버 화면과 브라우저 화면(전문가용 인쇄 print-sheet → report-view)이
  함께 쓴다. 그래서 여기와 여기서 import 하는 모듈에는 서버 전용 모듈(report-ops·@/lib/api·shortlist-tray-stream 등)을 두지 않는다.
  2026-11-22 ship54: report-view 가 mine-parts(→ report-ops → @/lib/api → next/headers)를 import 해 운영 빌드가 실패했다.
  tests/client-boundary.test.mjs 가 지킨다.
*/

/** 이 모집단위의 칸 값. 리포트가 없으면(성적 전) 'need', 분석이 없으면 null */
export function cellOf(report: ReportDto | null, id: string): Cell {
  return report ? report.analyses?.[id] ?? null : "need";
}

/** 펼친 카드의 환산·누백·판단 카드 */
/** acts=false: 2페이지 핵심 지원 학교 표에서 펼칠 때(담기·'내 성적 리포트에서 보기' 줄 없음) */
/** 학교폭력 감점 모집단위 안내(2026-11-28 대표님 결정) */
function SchoolViolenceNote({ id }: { id: string }) {
  return hasSchoolViolenceDeduction(id) ? <p className="sv-note" role="note"><b>학교폭력 감점</b> {SCHOOL_VIOLENCE_NOTICE}</p> : null;
}

export function MineDetail(props: { policy?: "axis"|"component"|"csat"|"open"; report: ReportDto | null; o: OfferingDto; acts?: boolean; single?: boolean; srBase?: string; regional?: boolean }) {
  return <><SchoolViolenceNote id={props.o.offering_id} />{isRegionalDoctor(props.o.track) && <p className="sv-note rd-note" role="note"><b>{REGIONAL_DOCTOR_TAG}</b> {REGIONAL_DOCTOR_NOTICE}</p>}<MineDetailBody {...props} /></>;
}

function MineDetailBody({ policy, report, o, acts = true, single = false, srBase, regional = false }: { policy?: "axis"|"component"|"csat"|"open"; report: ReportDto | null; o: OfferingDto; acts?: boolean; single?: boolean; srBase?: string; regional?: boolean }) {
  if (report && csatJudged(report)) {
    // 2026-11-23 대표님 요청: 9월 모의평가 때와 같은 상세 카드(가채점 값으로)
    const ineligible = isConfirmedIneligible(report, o.offering_id);
    const conflict = policy && inputConflict(o.offering_id,report.overall) && report.provisional_min?.[o.offering_id]!=="unloaded";
    const raw = conflict ? undefined : holdIneligibleBand(heldBand(o.offering_id, report.provisional_bands?.[o.offering_id]), ineligible);
    const c1 = conflict ? null : csatC1Score(o.offering_id, report.overall);
    const cell = cellOf(report, o.offering_id);
    // 2026-12-13 하태성 님 지적: 실채점은 학과 분석 항목이 없어 연도별 합격선이 비었다 → 판정 응답에 실려 온 값을 쓴다(서버 dep_r105)
    const cuts = raw?.year_cutoffs ?? report.overall?.provisional_school_display?.[o.offering_id]?.year_cutoffs;
    const yearsC = cell && cell !== "need" ? (cell.year_cutoffs?.length || !cuts ? cell : { ...cell, year_cutoffs: cuts }) : cuts ? ({ offering_id: o.offering_id, year_cutoffs: cuts } as AssessmentDto) : null;
    // 2026-12-15 회신26 답신: 참고 모형 추정(표시 전용)
    const refs = raw?.year_cutoff_refs ?? report.overall?.provisional_school_display?.[o.offering_id]?.year_cutoff_refs;
    const yearsA = refs?.length ? { ...(yearsC ?? ({ offering_id: o.offering_id } as AssessmentDto)), year_cutoff_refs: refs } : yearsC;
    return <CsatDetail regional={regional && csatFinalOnly(report)} policy={policy} srBase={srBase} years={csatFinalOnly(report) ? { a: yearsA, overall: report.overall?.provisional_school_display?.[o.offering_id]?.reason === "years_only" ? null : report.overall?.overall ?? null } : null} o={o} band={(single ? personalCsatPoint(raw) : policy && csatFinalOnly(report) ? finalDisplayPoint(raw) : raw) ?? null} exception={conflict || ineligible ? null : csatExceptionView(o.offering_id, report.overall)} noJudgment={conflict ? checkInput : ineligible ? INELIGIBLE_CANDIDATE_NOTICE : csatNoJudgmentView(o.offering_id, report.overall, report.provisional_min?.[o.offering_id])} c1={single ? personalCsatScore(c1) : c1} extras={null} picked={pickedIds(report).has(o.offering_id)} acts={acts} final={csatFinalOnly(report)} />;
  }
  return <Detail o={o} a={cellOf(report, o.offering_id)} extras={null} picked={pickedIds(report).has(o.offering_id)} subjects={report?.overall?.subjects} overall={report?.overall?.overall} examType={report?.overall?.exam?.exam_type ?? null} acts={acts} />;
}

/** 펼친 상세 맨 위 줄 안의 지원 조건 묶음(2026-11-22) */
export function MineConds({ report, o }: { report: ReportDto | null; o: OfferingDto }) {
  return <ConditionsBlock a={cellOf(report, o.offering_id)} subjects={report?.overall?.subjects} />; // 2026-12-22 지역의사 안내는 상세 맨 위 한 곳(MineDetail rd-note)으로 옮김
}
