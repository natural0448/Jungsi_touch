import { conditions, gaps } from "@/lib/personal-access";
import { heldGuide } from "@/lib/held-guide";
import { stageGuide } from "@/lib/stage-guide";
import { TERM, GROUP, POSITION_NOTE, NATIONAL_RANK_NOTE, NATIONAL_GAIN_TOTAL, SAME_GROUP_GAIN_IDS, SAME_GROUP_GAIN_NOTE } from "@/lib/terms";
import type { C1Score, NoJudgmentView } from "@/lib/csat-conditions";
import { generalBasis, needsRegionalEligibility, regionalEligibilityNote, REGIONAL_SELF_LABEL, regionalSelfNote } from "@/lib/medical-general-basis";
import { compareWord, HISTORY_CONDITIONAL_NOTE, referenceLabel, NEW_UNIT_NOTE, REGIONAL_TALENT_NOTE, referenceNewUnitNote, referenceSourceHead, HISTORY_NOTE, REFERENCE_NOTE_TEXT, REFERENCE_PAST_NOTE, REFERENCE_FINAL_OFFICIAL_NOTE, FINAL_OFFICIAL_LABEL, REFERENCE_POINT_NOTE, REFERENCE_SCALE_NOTE, referenceScaleDiffers, rangePercentText } from "@/lib/reference-display";
import { CSAT_SCOPE_BASIS_NOTE, csatScopeBasis } from "@/lib/csat-scope-basis";
import { csatComboNote } from "@/lib/csat-combo";
import { REPORT_TAB } from "@/lib/routes";
import { CSAT_GAIN_WORD, CSAT_SCOPE_NOTE, csatGainView } from "@/components/csat-badge";
import type { ExceptionView } from "@/lib/csat-exceptions";
import { exceptionCls } from "@/lib/csat-exceptions";
import Link from "@/components/link";
import { RegionalReference } from "./regional-reference";
import { ADVANTAGE_WORD, BAND, CATEGORY, CategoryBadge, decisionOf, referenceBandOf, EnrichedReasonList, PickButton, decisionReasonCode, isReferenceScore, reasonText, scoreOf, type Cell } from "@/components/offering-parts";
import { pickMeta } from "@/lib/pick-meta";
import { DATA_KIND, POPULATION, scoreBasisLabel } from "@/lib/analysis-labels";
import type { ReactNode } from "react";
import type { AssessmentDto, OfferingDto, OverallResultDto, ReferenceBandDto, SubjectResultDto } from "@/lib/dto";
import { referenceAdvantage } from "@/lib/reference-advantage";
import { CONDITION_MARK_TEXT, conditionLines, formal105Notice } from "@/lib/eligibility-conditions";
import { yearCutoffLines } from "@/lib/year-cutoffs";
import { BandStrip } from "./band-strip";
import { boundaryNote } from "@/lib/boundary-note";
import { FREE_LOCK_NOTE } from "@/lib/free-provisional";
import { POSITION_LINE_DESC, POSITION_NONE_DESC, positionNoneLabel, positionNoteOf } from "@/lib/position-note";
import { ckuOfficialHistory } from "@/lib/cku-official-history";
import { REFERENCE_PERCENTILE_NOTE, REFERENCE_PERCENTILE_TITLE, referencePercentText } from "@/lib/reference-percentile";
import { page } from "@/lib/routes";
import { SrInputLink } from "@/components/sr-input";
import { SCHOOL_RECORD_RANK_NOTE, schoolRecordAutoNote, assumptionDetail, isRecordEstimate, isSchoolRecordApplied, isTwoLanesDiffer, recordAssumptionOf, schoolRecordHref, schoolRecordSplit, splitText, supplementNote, TWO_LANES_NOTE } from "@/lib/school-record";
import { SchoolReflectedLine } from "@/components/school-reflected";
import { IssueItem } from "./recruit-parts";
import { SplitFootnote, SplitNotice, YearEvidence } from "./p1-year-cell";
import { historyNote } from "@/lib/history-notes";

/**
 * 펼친 줄: 2027 모집 정보(extras 자리, recruit-parts.tsx) + 환산·학교 누백·지원 판단·유불리 + 근거(assessment).
 * 환산·누백·판단은 서로 따로 준비된다(1.7.0). 판단이 보류여도 성공한 환산·누백은 숨기지 않는다.
 */
/** acts=false: 맨 아래 담기·'내 성적 리포트에서 보기' 줄을 두지 않는다(2페이지 핵심 지원 학교 표에서 펼칠 때 — 이미 그 화면이고, 지난 기록은 읽기 전용) */
export function Detail({ o, a, extras, picked, subjects, overall, examType, acts = true }: { o: OfferingDto; a: Cell; extras: ReactNode; picked: boolean; subjects?: SubjectResultDto[]; overall?: OverallResultDto | null; examType?: string | null; acts?: boolean }) {
  const p2 = page("PAGE-02").path;
  // 2027 모집 정보·발행 기준은 펼친 뒤 따로 받아 채운다(extras.tsx) — 펼치기를 기다리게 하지 않는다
  const recruit = extras;

  if (a === "need") {
    return (
      <>
        {recruit}
        <div className="empty-an">
          <p>
            <b>성적을 넣으면 이 모집단위의 내 환산점수와 지원가능성, 환산 유불리가 보입니다.</b>
            <br />
            성적이 없어도 검색과 모집 정보는 그대로 볼 수 있습니다.
          </p>
          <Link className="btn p" href={p2}>성적 입력하기</Link>
        </div>
      </>
    );
  }
  if (!a) {
    return (
      <>
        {recruit}
        {/* 화면을 그리기 전에 서버가 분석을 이미 시도했다(2026-11-21). 그래도 없으면 자료 미연결이라 버튼 안내를 하지 않는다 */}
        <div className="empty-an"><p>이 모집단위는 아직 분석 자료에 연결되지 않아 내 성적으로 계산하지 않았습니다. 위의 <b>대학 발표 입시결과 보기</b>에서 지난 결과를 확인할 수 있습니다.</p></div>
      </>
    );
  }

  return (
    <>
      {recruit}
      <StatusStrip a={a} overall={overall ?? null} />
      <div className="four">
        <ConversionCard a={a} />
        <PercentileCard a={a} />
        <DecisionCard a={a} subjects={subjects} examType={examType} overall={overall} />
        <AdvantageCard a={a} overall={overall} />
      </div>
      <SchoolReflectedLine a={a} />
      {(a.recommendation_reasons?.length ?? 0) > 0 && (
        <div className="reasons">
          <h3>이 학과의 판단 이유</h3>
          <DetailReasons a={a} />
        </div>
      )}
      <AdoptedEvidence a={a} />
      <Years a={a} overall={overall ?? null} />
      {acts && (
        <div className="acts">
          <PickButton id={o.offering_id} on={picked} variant="wide" meta={pickMeta(o)} />
          <Link className="btn" href={REPORT_TAB.path}>리포트에서 보기</Link>
        </div>
      )}
    </>
  );
}

/**
 * 수능 가채점 리포트의 펼친 상세(2026-11-23 대표님 요청: 9월 모의평가 때와 같은 화면·분석). 9월 상세와 같은 배치
 * (계산 준비 상태 → 내 환산점수 · 대학 안 내 위치 · 지원가능성 · 환산 유불리 → 담기)로, 가채점 값으로 채운다.
 * - 내 환산점수: 이 대학 방식 환산점수 가운데 추정과 범위(서버 school_score)
 * - 지원가능성: 학교별 가채점 7단계(범위면 '적정~소신')와 단계 안 위치
 * - 대학 안 내 위치: 서버 dep_r30 school_rank(동점 포함 상위누백). 환산 유불리는 아직 보류
 */
/** 받침에 맞춘 조사 '으로/로'(ㄹ 받침은 '로') — '상향(으)로'를 '상향으로'·'불가로'처럼 */
const euro = (w: string): string => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  if (c < 0 || c > 11171) return "(으)로";
  const jong = c % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
};
const STAGE_ORDER = ["stable", "downward", "target", "aspirational", "upward", "challenge", "outside"] as const;
function verifiedRangeLabel(source: unknown, low: string, high: string, codes: readonly string[]) {
  const pairs = (source as { verified_endpoints?: unknown } | null)?.verified_endpoints;
  if (!Array.isArray(pairs) || pairs.length !== 2 || codes[0] === codes[1]) return null;
  if (!pairs.every((p,i) => typeof p?.score === "string" && /^\d+(?:\.\d+)?$/.test(p.score)
    && p.score === (i === 0 ? low : high) && STAGE_ORDER.includes(p.code) && codes.includes(p.code))) return null;
  if (Number(low) >= Number(high) || pairs[0].code === pairs[1].code) return null;
  return pairs.map(p => p.score + "점 " + BAND[p.code as (typeof STAGE_ORDER)[number]].label).join(" · ");
}
/** final: 수능 실채점 리포트(12-14 전환 뒤). 같은 화면에 성적표 확정 값이라 범위·추정 문구 대신 확정 문구 */
/** years: 실채점 상세 아래 연도별 근거·과거 입결(2026-12-12 하태성 님 요청). 리포트의 이 모집단위 분석(year_cutoffs)과 전체 위치 */
/** 2026-12-13 하태성 님 지적: '보장되지 않는다'만 반복하면 쓸 이유가 없다. 단계마다 이 학과를 어떻게 쓰면 되는지 */
const HOW_TO_USE: Partial<Record<(typeof STAGE_ORDER)[number], string>> = {
  stable: "써 볼 만합니다. 이 군을 안정 카드로 두면 다른 군에서 적정·소신을 노릴 여유가 생깁니다.",
  downward: "써 볼 만합니다. 한 군을 안전하게 채울 때 좋은 자리입니다.",
  target: "적극적으로 써 볼 만합니다. 지난 학년도와 비슷한 흐름이면 합격권입니다.",
  aspirational: "노려 볼 만합니다. 합격권 끝자락이라 다른 군에 안정·적정 카드를 함께 두세요.",
  upward: "한 곳 정도 상향으로 노려 볼 수 있습니다. 추가 합격이 많이 도는 학과일수록 기대해 볼 만합니다.",
  challenge: "도전 카드입니다. 다른 군을 안정·적정으로 채운 뒤에 검토하세요.",
};
export function CsatDetail({ policy, o, band, exception = null, noJudgment = null, c1 = null, extras, picked, acts = true, final = false, years = null, srBase, regional = false }: { regional?: boolean; srBase?: string; policy?: "axis"|"component"|"csat"|"open"; o: OfferingDto; band: ReferenceBandDto | null; exception?: ExceptionView | null; noJudgment?: NoJudgmentView | null; c1?: C1Score | null; extras: ReactNode; picked: boolean; acts?: boolean; final?: boolean; years?: { a: AssessmentDto | null; overall: OverallResultDto | null } | null }) {
  const EXAM = final ? "실채점" : "가채점";
  // 판정 보류 모집단위(lib/csat-held.ts): 환산점수만 보이고 단계는 내지 않는다
  const id = o.offering_id;
  // 2026-12-18 하태성 님 지적(서버 dep_r167): 내신 넣은 줄(school_record_applied)은 판정이 있는 줄 — 목록(mine-parts)과 같게 막지 않는다
  const srIn = isSchoolRecordApplied(band);
  const component = !srIn && policy && (policy==="component" || policy==="csat" || band?.score_scope==="csat_component");
  const denied = !srIn && (policy==="axis" || (policy==="component" && band?.score_scope!=="csat_component"));
  const judged = band && !band.held && !denied ? band : null;
  const caution = policy && conditions(id);
  const empty = policy && gaps[id];
  const catholic = !!policy && id==="2027:1000001750";
  const ex = band ? null : exception;
  const s = band?.school_score ?? null;
  const range = s ? (s.low === s.high ? s.low : `${s.low}~${s.high}`) : null;
  // 2026-12-17 서버 dep_r148: 내신 넣은 줄(school_record_applied)은 점수 = 수능 반영분 + 입력 내신, 위치·유불리는 수능 반영분 기준
  const srApplied = isSchoolRecordApplied(band);
  const split = schoolRecordSplit(band);
  // 2026-12-17 서버 dep_r149: 정성 가정 학교(record_assumption). 총점에 더한 줄(in_total)도 위치·유불리는 수능 반영분 기준
  const ra = judged ? recordAssumptionOf(band) : null;
  const rankNote = srApplied || !!ra?.in_total;
  const tone = judged ? BAND[judged.code] : null;
  const upper = judged?.upper_code && judged.upper_code !== judged.code ? BAND[judged.upper_code] : null;
  // 무료 공개 응답(2026-11-26)은 정확한 위치 대신 같은 단계 점수대 안 위치(position_share)만 온다
  const freeView = !!judged && !judged.edgeView && !judged.position && !judged.school_rank && (typeof judged.position_share === "number" || typeof judged.rank_bucket === "number" || !!judged.gain_tone);
  const pos = judged?.position ?? (judged && typeof judged.position_share === "number" ? { score: "", better_gap: null, worse_gap: null, share_pct: judged.position_share } : null);
  const rankBucket = judged && !judged.school_rank && typeof judged.rank_bucket === "number" ? judged.rank_bucket : null;
  // 대학 안 내 위치(서버 dep_r30): 판정과 같은 누적 도수에서 읽은 동점 포함 상위누백. 보류 모집단위는 보이지 않는다
  // 2026-12-18 D안(서버 dep_r169): 위치 central 이 없는 한 단계 판정 줄은 불리한 끝(worst) 한 값 + 보수 추정
  const edge = judged?.edgeView;
  const rk = edge?.worst ? { central: null, best: edge.worst, worst: edge.worst } : judged?.school_rank && (judged.school_rank.central ?? judged.school_rank.best ?? judged.school_rank.worst) ? judged.school_rank : null;
  // 2026-12-20 서버 dep_r193: 분모가 전국 전체 응시자인 행(scope national). 유불리 문구는 그대로
  const rkNational = judged?.school_rank?.scope === "national";
  // 2026-12-21 서버 dep_r212: 위치는 전국, 유불리는 같은 집단 기준인 행(중원대 가산 3행)
  // 2026-12-22 서버 dep_r219: 전국 기준(gain_policy)으로 온 줄은 중원대 3행도 전국 기준
  const sameGroup = SAME_GROUP_GAIN_IDS.has(id) && judged?.gain_policy !== "whole-ge-050-v2";
  const rkRange = rk && rk.best && rk.worst && rk.best !== rk.worst ? `${rk.best}~${rk.worst}` : null;
  // 2026-12-18 담당자 회신(74행 단계 보류): 실채점 보류 줄도 서버가 대학 안 위치(central_rank)를 그대로 보낸다 — 안내문('위치를 먼저 보입니다')과 맞춘다
  const withheldRank = !rk ? c1?.centralRank : undefined;
  // 환산 유불리(서버 dep_r31). 보류 모집단위는 csatGainView 가 null
  const gain = csatGainView(judged);
  // 2026-11-27 대표님 지적(지원가능성 칸만 길어 다른 칸이 빈약해 보임): 판정이 있으면 네 칸은 값과 한두 줄만,
  // 긴 설명(한 줄로 보면·왜 이 단계·무엇을 비교했나)은 칸 아래 '이 결과 읽는 법' 띠로 모은다
  const combo = !edge?.low && judged && tone ? csatComboNote(judged.code, judged.upper_code, gain?.tone) : null;
  const why = judged && tone && !upper ? (() => {
    const i = STAGE_ORDER.indexOf(judged.code as (typeof STAGE_ORDER)[number]);
    return boundaryNote({
      label: tone.label,
      better: i > 0 ? BAND[STAGE_ORDER[i - 1]].label : null,
      worse: i >= 0 && i < STAGE_ORDER.length - 1 ? BAND[STAGE_ORDER[i + 1]].label : null,
      pos,
      final,
    });
  })() : null;
  const compare = !edge && judged?.school_gain?.central && rk?.central ? (() => {
    const school = Number(rk.central), g = Number(judged.school_gain!.central);
    return { total: (Math.round((school + g) * 100) / 100).toFixed(2), school: rk.central, g };
  })() : null;
  const short = !!judged && !!tone;
  // 2026-12-08 회신59 후속(서버 v3ah): 2027 수능 기준점·과거 공식 입결(판정·보류 모두. 보류 행은 csat_withheld 에서)
  const rp = band?.reference_point ?? c1?.referencePoint ?? null;
  // No score inferred or reconstructed on unlicensed, missing or suspended responses.
  const refPoint = !policy ? rp : denied || (id==="2027:1000007403" &&
    (process.env.NEXT_PUBLIC_JUNGSI_REGIONAL_POINT_CONTRACT !== "eq12-qualified-v1" || Number(rp?.score)!==692.5778 || rp?.compare==null)) ||
    (id==="2027:1000010251" && rp?.note!==NEW_UNIT_NOTE) ||
    (id==="2027:1000011360" && (!judged || Number(rp?.score)!==509.74)) ||
    (catholic && (!component || Number(rp?.score)!==650.66)) ? null : rp;
  const prior = band?.historical_refs ?? c1?.historicalRefs ?? null;
  const history = catholic && years ? prior?.filter(h=>![2025,2026].includes(Number(h.year))) : prior;
  const regionalCheck = needsRegionalEligibility(o.offering_id);
  const items = [
    { k: "점수 변환", ok: !!s || !!c1, label: s || c1 ? "계산됨" : undefined, why: `${EXAM} 성적으로 이 대학 환산점수를 계산하지 못했습니다` },
    { k: TERM.school, ok: !!rk || !!withheldRank || rankBucket !== null, label: rk || withheldRank || rankBucket !== null ? "계산됨" : undefined, why: `${EXAM} 성적의 ${TERM.school}는 준비 중입니다` },
    { k: "지원 판단", ok: !!judged || ex?.kind === "minimum", label: judged ? "판정" : ex?.kind === "minimum" ? "수능 최저" : undefined, why: ex ? ex.desc : `이 모집단위의 ${EXAM} 판정 근거가 아직 없습니다` },
    ...(regionalCheck ? [{ k: "권역·지역 자격", ok: false, label: undefined, why: "모집요강에서 직접 확인(자동 추천 제외)" }] : []),
  ];
  return (
    <>
      {extras}
      {caution && <p className="note">{caution}</p>}
      {empty && <p className="note">{empty} 단계에 해당하는 환산점수가 없습니다.</p>}
      {denied && <p className="note">{policy==="axis"?"대학 환산점수와 입시결과의 비교 기준을 확인 중입니다.":"수능 성분만 확인할 수 있습니다. 다른 평가 요소를 포함한 최종 판정은 제공하지 않습니다."}</p>}
      {denied && heldGuide(id, !!conditions(id)) && <p className="note">{heldGuide(id, !!conditions(id))}</p>}
      <ul className="strip" aria-label="계산 준비 상태">
        {items.map((i) => (
          <li key={i.k} className={i.ok ? "ok" : "hold"}>
            <b>{i.k}</b> {i.ok ? i.label ?? "준비됨" : "—"}
            {!i.ok && <small> · {i.why}</small>}
          </li>
        ))}
      </ul>
      <div className="four">
        <section className="card" aria-label="내 환산점수">
          <h3>내 환산점수</h3>
          {s ? (
            <>
              <div className="big num">{s.central ?? range}</div>
              {split && <p className="key num">{split.capped ? `내신 ${split.record} 포함 · 수능+내신 합 1,000점 상한` : split.assumed ? `수능 ${split.csat} + 학생부 ${split.record} ${split.word}` : splitText(split)}</p>}
              <p>
                {s.central !== null && s.low !== s.high && <>범위 {range} · </>}
                <span className="tag">{srApplied ? "수능 반영분 + 입력 내신" : split?.assumed ? `수능 반영분 + 학생부 ${split.word}` : id === "2027:1000007388" ? "우수 3영역 점수" : "학교 수능 반영분"} · 2027 {EXAM}</span>
              </p>
              <p>{final ? "성적표 성적을 이 대학 방식으로 계산한 값입니다." : "가채점 성적을 이 대학 방식으로 계산한 값입니다. 성적표가 나오면 달라질 수 있습니다."}</p>
            </>
          ) : c1 ? (
            // 담당자 C1(11-23): 예외 7곳은 7단계 없이 수능 반영분·우수 3영역 점수만
            <>
              <div className="big num">{c1.central ?? `${c1.low}~${c1.high}`}</div>
              <p>
                {c1.central !== null && c1.low !== c1.high && <>범위 {c1.low}~{c1.high} · </>}
                <span className="tag">{c1.label === "대학 환산점수" ? "내 대학 환산점수" : c1.label} · 2027 {EXAM}</span>
              </p>
              {/* 2026-12-17 서버 dep_r164: 비교축 보류 행의 참고 총점(부산대 의예·치의예). 판정·추천에는 쓰지 않는다 */}
              {c1.recordSupplement && <p className="key num">추정 총점 {c1.recordSupplement.total} <small>{supplementNote(c1.recordSupplement)}</small></p>}
              <p>{c1.label === "대학 환산점수" ? (final ? "성적표 표준점수·백분위를 이 대학 방식으로 계산한 값입니다. 7단계 판정을 내지 않은 까닭은 지원가능성 칸에 있습니다." : "가채점 원점수로 추정한 표준점수·백분위를 이 대학 방식으로 계산한 값입니다. 7단계 판정을 내지 않은 까닭은 지원가능성 칸에 있습니다.") : "이 전형은 수능 외 평가가 함께 반영되거나 3영역을 골라 반영해, 수능 부분 점수만 계산했습니다."}</p>
            </>
          ) : (
            <>
              <div className="big hold">—</div>
              <p>{noJudgment?.label === "지원 조건 미충족" || noJudgment?.label === "내신 입력 필요" ? noJudgment.desc : "지금 성적으로 이 대학 환산점수를 계산하지 못했습니다(반영 과목·선택과목 조건 등)."}</p>
            </>
          )}
        </section>
        <section className="card" aria-label={TERM.school}>
          <h3>{TERM.school}</h3>
          {rk ? (
            <>
              <div className="big num">
                상위 {rk.central ?? rkRange ?? rk.best ?? rk.worst}
                <small>%</small>
              </div>
              <p>
                {edge?.worst && <>보수 추정 · 같은 점수 포함</>}
                {rk.central !== null && rkRange && <>범위 상위 {rkRange}%</>}
              </p>
              <p className="rk-dir">숫자가 작을수록 앞</p>
              {rankNote && <p className="key">{SCHOOL_RECORD_RANK_NOTE}(다른 지원자의 학생부 자료가 없어 학생부는 넣지 않은 위치)</p>}
              <p>{POSITION_NOTE}</p>
              <span className="note">{rkNational ? <>{GROUP.national} · 같은 점수 포함 · {NATIONAL_RANK_NOTE}</> : <>{GROUP.schoolShort} · 같은 점수 포함</>}</span>
            </>
          ) : rankBucket !== null ? (
            // 무료 공개: 구간만(정확한 값은 실채점 이용권)
            <>
              <div className="big num">상위 {rankBucket}<small>% 안쪽</small></div>
              <p className="lock-note">정확한 위치는 {FREE_LOCK_NOTE}</p>
              <span className="note">이 대학 방식 환산점수로 수능 응시자 중 위에서 몇 % 안쪽인지입니다(같은 점수 포함). 이 숫자만으로 합격 여부를 판단하지 않습니다.</span>
            </>
          ) : withheldRank ? (
            <>
              <div className="big num">상위 {withheldRank.top_percent}<small>%</small></div>
              <p>{withheldRank.basis === "csat_component" ? "수능 반영분 기준" : "대학 수능 환산 기준"} · 같은 점수 포함</p>
              <span className="note">이 대학 방식으로 계산한 점수의 비교 모형 내 위치입니다. 전형의 최종 합격선과는 별도로 표시합니다.</span>
            </>
          ) : (
            <>
              <div className="big hold">준비 중</div>
              <p>{EXAM} 성적으로 이 대학 환산 분포에서의 위치를 계산하지 못했습니다.</p>
            </>
          )}
        </section>
        <section className="card" aria-label="지원가능성">
          <h3>{srIn ? "내신 반영 판정" : component ? "수능 성분 비교" : "지원가능성"}</h3>
          {judged && tone ? (
            <>
              <div>
                <span className={`st ${tone.cls}`} title={tone.desc}>{upper ? `${tone.label}~${upper.label}` : tone.label}</span>
              </div>
              <p>{component ? "수능 반영분 기준입니다. 전형 전체의 최종 판정은 제공하지 않습니다." : tone.desc}</p>
              {srApplied && <p className="key">수능 반영분과 입력한 내신 점수를 합한 총점으로 판정했습니다. {schoolRecordAutoNote(band)}</p>}
              {isTwoLanesDiffer(band) && <p className="key">{TWO_LANES_NOTE}</p>}
              {ra && <p className="key ra-detail"><span className="sr-tag ra">{isRecordEstimate(ra) ? "학생부 추정" : "정성 가정"}</span> {assumptionDetail(ra)} <small>에듀터치 추정</small></p>}
              {/* 2026-12-17 담당자 회신 r2.1: 내신 입력칸이 열린 학생부 반영 줄(미입력)은 2페이지 그 학교로 */}
              {band?.score_scope === "csat_component" && !srApplied && <SrInputLink id={o.offering_id} wrap />}
              {why?.exact && <p className="key num">{why.exact}</p>}
              {upper && <p>{final ? "대학 환산 기준에 따라" : "가채점 점수 범위에 따라"} {tone.label}부터 {upper.label}까지 나옵니다.</p>}
            </>
          ) : ex ? (
            <>
              <div><span className={`st ${exceptionCls(ex)}`} title={ex.desc}>{ex.label}</span></div>
              <p>{ex.desc}</p>
              {heldGuide(id, !!conditions(id)) && <p className="sub">{heldGuide(id, !!conditions(id))}</p>}
            </>
          ) : (
            <>
              <div><span className={`st ${noJudgment?.cls ?? "check"}`} title={noJudgment?.desc ?? POSITION_NONE_DESC}>{noJudgment?.label ?? positionNoneLabel(final)}</span></div>
              <p>{noJudgment?.desc ?? "이 모집단위는 판정 근거가 아직 없어 단계를 내지 않았습니다."}</p>
              {noJudgment?.note && <p className="key">{noJudgment.note}</p>}
              {noJudgment?.guide && <p className="sub">{noJudgment.guide}</p>}
              {/* 2026-12-21 서버 dep_r218: 지역22 권역 확인 칸(개인용 실채점·보류 상세만, 칸이 오지 않으면 아무것도 없음) */}
              {regional && final && noJudgment?.label === "비교 기준 확인 필요" && <RegionalReference offeringId={o.offering_id} />}
              {/* 2026-12-17: 개인 실채점(policy 있음)만 2페이지 내신 입력으로. 전문가용은 표시만 */}
              {(policy || srBase) && noJudgment?.label === "내신 입력 필요" && <p><Link className="btn p" href={schoolRecordHref(o.offering_id, srBase)}>내신 입력하기</Link></p>}
            </>
          )}
        </section>
        <section className="card" aria-label="환산 유불리">
          <h3>환산 유불리</h3>
          {gain ? (
            <>
              <div className={`big num ${gain.tone}`}><span className="advw">{edge?.low ? (edge.cross ? "보수 추정·방향 변동 가능" : `${CSAT_GAIN_WORD[gain.tone]} · 보수 추정`) : gain.tone === "split" && final ? "환산 기준에 따라 갈림" : CSAT_GAIN_WORD[gain.tone]}</span>{gain.locked ? null : <> {gain.text}<small>%p</small></>}</div>
              {/* 2026-12-20 서버 dep_r200: 전국 분모 행은 유불리도 전국 기준 — 화면 '전체 성적 위치'(447,282명)와 숫자가 달라 보이는 까닭을 한 줄로 */}
              {sameGroup && <p className="sub num">{SAME_GROUP_GAIN_NOTE}</p>}
              {rkNational && compare && !sameGroup && <p className="sub num">유불리 계산 기준 전체 위치 상위 {compare.total}% (전국 {NATIONAL_GAIN_TOTAL}명 기준)</p>}
              {gain.locked && <p className="lock-note">유불리 크기(%p)와 비교 근거는 {FREE_LOCK_NOTE}</p>}
              {rankNote && <p className="key">{SCHOOL_RECORD_RANK_NOTE}</p>}
              <p>
                {edge?.low ? (edge.cross ? "가능한 값 중 낮은 유불리입니다. 다른 환산 기준에서는 유리·불리 방향이 달라질 수 있습니다." : "가능한 값 중 낮은 유불리입니다.") : gain.tone === "split" ? (final ? "적용 가능한 대학 환산 기준에 따라 유불리가 달라집니다." : "가채점 결과에 따라 이 대학 방식이 유리할 수도, 불리할 수도 있습니다. 성적표가 나오면 한쪽으로 정해집니다.") : gain.range && <>범위 {gain.range}%p</>}
              </p>
              {!edge?.low && gain.tone !== "split" && <p>{gain.tone === "up" ? "이 대학 계산 방식이 내게 유리합니다." : gain.tone === "down" ? "이 대학 계산 방식이 내게 불리합니다." : "이 대학 계산 방식의 득실이 거의 없습니다."}</p>}
            </>
          ) : judged?.gain_note === "comparison_total_out_of_support" ? (
            <>
              <div className="big hold">—</div>
              <p>{EXAM} 총점이 유불리 비교 범위를 벗어났습니다. 국·수·탐2 합이 비교에 쓰는 전체 분포의 가장 높은 점수보다 높아 유불리를 계산하지 않았습니다. 환산점수·{TERM.school}·지원가능성은 그대로 볼 수 있습니다.</p>
            </>
          ) : (
            <>
              <div className="big hold">준비 중</div>
              <p>이 모집단위는 {EXAM} 환산 유불리를 비교할 자료가 아직 없습니다.</p>
            </>
          )}
        </section>
      </div>
      {(refPoint || history || regionalCheck) && (
        <section className="readband refband" aria-label="수능 기준 비교">
          <h3>수능 기준 비교</h3>
          <div className="rb-cols">
            {refPoint && (
              <div className="rb">
                <b>{referenceLabel(refPoint)} <span className="num">{refPoint.score}</span>{refPoint.score_high && <>~<span className="num">{refPoint.score_high}</span></>}점</b>
                {refPoint.compare && <p className="key">내 {EXAM} 환산점수: {compareWord(refPoint, refPoint.compare)}</p>}
                {refPoint.top_percent && (refPoint.score_high && refPoint.top_percent_high
                  ? <p className="sub num">이 범위의 위치: 상위 {rangePercentText(refPoint.top_percent, refPoint.top_percent_high)}(같은 점수 포함, 2027 {EXAM} 모형)</p>
                  : <p className="sub num">이 점수의 위치: 상위 {refPoint.top_percent}%({refPoint.pct_basis === "strict" ? "이 점수 초과" : "같은 점수 포함"}, 2027 {EXAM} 모형)</p>)}
                {(refPoint.source_cut50 || refPoint.source_cut70) && <p className="sub">{referenceSourceHead(refPoint)}: {refPoint.source_year}학년도 공개{refPoint.source_cut50 && <> 50%컷 <span className="num">{refPoint.source_cut50}</span></>}{refPoint.source_cut50 && refPoint.source_cut70 && " ·"}{refPoint.source_cut70 && <> 70%컷 <span className="num">{refPoint.source_cut70}</span></>}</p>}
                {refPoint.note && REFERENCE_NOTE_TEXT[refPoint.note] && <p className="sub">{REFERENCE_NOTE_TEXT[refPoint.note]}</p>}
                {referenceScaleDiffers(refPoint) && <p className="sub">{REFERENCE_SCALE_NOTE}</p>}
                <p className="sub">{refPoint.label === FINAL_OFFICIAL_LABEL ? REFERENCE_FINAL_OFFICIAL_NOTE : refPoint.note === NEW_UNIT_NOTE ? referenceNewUnitNote(refPoint.source_year) : refPoint.label === REGIONAL_SELF_LABEL || refPoint.note === REGIONAL_TALENT_NOTE ? regionalSelfNote(refPoint.source_year) : refPoint.basis === "past_cut" ? REFERENCE_PAST_NOTE : REFERENCE_POINT_NOTE}</p>
              </div>
            )}
            {history && history.length>0 && (
              <div className="rb">
                <b>지난 입시결과(대학 공개)</b>
                <ul className="hist">
                  {history.map((h, i) => (
                    <li key={i}>
                      <span className="num">{h.year}</span>학년도 {h.statistic} <b className="num">{h.score}</b>
                      {h.top_percent && <small className="num"> · 그해 상위 {h.top_percent}%</small>}
                      {h.kind === "conditional" && <small> · 조건부</small>}
                    </li>
                  ))}
                </ul>
                <p className="sub">{HISTORY_NOTE}</p>
                {history.some((h) => h.kind === "conditional") && <p className="sub">{HISTORY_CONDITIONAL_NOTE}</p>}
              </div>
            )}
            {regionalCheck && (
              <div className="rb">
                <b>권역·지역 지원 자격</b>
                <p>{policy && !judged ? "권역별 지원 자격과 응시 조건을 확인해 주세요. 현재 표시할 판정이 없습니다." : regionalEligibilityNote(o.offering_id)}</p>
              </div>
            )}
          </div>
        </section>
      )}
      {short && judged && tone && (
        <section className="readband" aria-label="이 결과 읽는 법">
          <h3>이 결과 읽는 법</h3>
          <div className="rb-cols">
            <div className="rb">
              <b>한 줄로 보면</b>
              <p>{combo ? <>{combo} </> : null}지원가능성은 합격선과의 거리, 환산 유불리는 이 대학 계산 방식의 득실이라 따로 봅니다. {TERM.school}만으로 합격 여부를 판단하지 않습니다.</p>
            </div>
            <div className="rb">
              <b>왜 {upper ? `${tone.label}~${upper.label}` : tone.label}인가요?</b>
              {why ? <p>{why.lead}</p> : null}
              {why?.exact && <p className="num sub">{why.exact}</p>}
              {/* 2026-12-16 하태성 님 제안: 7단계 띠와 내 위치(범위 판정·위치 없는 행은 그리지 않음) */}
              {!upper && pos && <BandStrip missing={empty} code={judged.code} pos={pos} />}
              {!why?.exact && why && freeView && <p className="sub lock-note">정확한 점수 차이는 {FREE_LOCK_NOTE}</p>}
              {final && upper && (o.offering_id === "2027:1000005623" || o.offering_id === "2027:1000005625") && (
                <p className="sub">{(!freeView && s && judged.upper_code && verifiedRangeLabel(judged, s.low, s.high, [judged.code, judged.upper_code]))
                  || "두 산식의 결과가 다릅니다. 점수와 판정의 표시 순서는 서로 일치하지 않을 수 있습니다."}</p>
              )}
              {upper && <p>{final ? "대학 환산 기준에 따라" : "가채점 점수 범위에 따라"} {tone.label}부터 {upper.label}까지 나옵니다.</p>}
              {/* 2026-12-21 담당자 회신(서버 dep_r207·r208): 단계가 나온 행의 근거 한 줄. 성분 행은 일반 문구 대신 */}
              {policy && !srBase && stageGuide(id) && <p className="sub">{stageGuide(id)}</p>}
              {policy && !(component && !srBase && stageGuide(id)) && <p className="sub">{component?"수능 기준만 비교한 결과입니다.":"지원 전에 최종 모집인원과 지원 자격을 확인하세요."}</p>}
              {!policy && HOW_TO_USE[judged.code as keyof typeof HOW_TO_USE] && (
                <>
                  <b className="rb-sub">지원 판단</b>
                  <p>{HOW_TO_USE[judged.code as keyof typeof HOW_TO_USE]}</p>
                </>
              )}
              {!upper && judged.range_codes && BAND[judged.range_codes.best as keyof typeof BAND] && BAND[judged.range_codes.worst as keyof typeof BAND] && (
                <p className="sub">{final ? "대학 환산 기준에 따른 판정 범위는" : "가운데 추정 점수로 본 판정입니다. 가채점 점수 범위 안에서는"} {BAND[judged.range_codes.best as keyof typeof BAND].label}부터 {BAND[judged.range_codes.worst as keyof typeof BAND].label}까지 나올 수 있습니다.</p>
              )}
              {judged.score_scope === "csat_component" && <p className="sub">{CSAT_SCOPE_NOTE} {CSAT_SCOPE_BASIS_NOTE[csatScopeBasis(o.offering_id)]}</p>}
              {generalBasis(o.offering_id, final, refPoint) && refPoint?.label !== REGIONAL_SELF_LABEL && refPoint?.note !== REGIONAL_TALENT_NOTE && <p className="sub">{generalBasis(o.offering_id, final, refPoint)!.note}</p>}
            </div>
            {gain && (
              <div className="rb">
                <b>환산 유불리는 무엇을 비교했나요?</b>
                {compare && sameGroup ? (
                  <p>
                    {SAME_GROUP_GAIN_NOTE}하면{" "}
                    {compare.g > 0 ? <>이 대학 방식에서 <b className="num">{Math.abs(compare.g).toFixed(2)}</b>%p 더 앞에 섭니다(유리).</> : compare.g < 0 ? <>이 대학 방식에서 <b className="num">{Math.abs(compare.g).toFixed(2)}</b>%p 더 뒤에 섭니다(불리).</> : <>두 위치가 같습니다.</>}
                  </p>
                ) : compare ? (
                  <p>
                    {rkNational ? GROUP.national : "이 대학의 유불리 비교 집단에서"} 국·수·탐2 표준점수 합으로 줄 세우면 상위 <b className="num">{compare.total}</b>%, 이 대학 방식 환산점수로 줄 세우면 상위 <b className="num">{compare.school}</b>% →{" "}
                    {compare.g > 0 ? <>이 대학 방식에서 <b className="num">{Math.abs(compare.g).toFixed(2)}</b>%p 더 앞에 섭니다(유리).</> : compare.g < 0 ? <>이 대학 방식에서 <b className="num">{Math.abs(compare.g).toFixed(2)}</b>%p 더 뒤에 섭니다(불리).</> : <>두 위치가 같습니다.</>}
                  </p>
                ) : null}
                <p className="sub">이 대학이 과목마다 다른 비중·변환점수를 써서 같은 성적이라도 줄 세운 순서가 달라지는 정도입니다. 유리해도 합격선에 못 미치면 불가일 수 있습니다.</p>
              </div>
            )}
          </div>
          <p className="rb-foot">{final ? "성적표 성적을 이 대학 방식으로 계산해 예상 합격권과 견준 판정입니다." : "가채점 원점수로 추정한 성적을 이 대학 방식으로 계산해 예상 합격권과 견준 판정입니다."} 합격 확률이 아닙니다.</p>
        </section>
      )}
      {(() => {
        // 2026-11-30 담당자 회신(관동대 8PK): 2026 최종등록자 공식 입결을 원문 쪽과 함께(판정 보류여도 보인다)
        const h = ckuOfficialHistory(o.offering_id);
        if (!h) return null;
        return (
          <p className="cku-hist">
            <b>2026학년도 최종등록자 대학 수능 환산 70%컷</b>
            {h.score ? (
              <>
                <span className="num">{h.score}</span>점 · 대학 발표 입시결과{h.url && <> (<a href={h.url} target="_blank" rel="noopener noreferrer">원문 {h.page}쪽</a>)</>}. 지난해 최종등록자 중 위에서 70% 위치의 점수이며 2027 합격선이 아닙니다.
              </>
            ) : (
              <>{h.reason}</>
            )}
          </p>
        );
      })()}
      {/* 실채점(2026-12-12): 9월 상세와 같은 연도별 근거 표. 합격선 누적 백분위를 대학 안 내 위치와 견준다 */}
      {final && years && (
        <Years final personal={!!policy} prior={prior}
          a={years.a ?? ({ offering_id: o.offering_id } as AssessmentDto)}
          overall={years.overall}
          edgeEstimated={!!edge?.worst}
          schoolNational={rkNational}
          schoolMine={rk ? (rkRange ? { lo: rk.best!, hi: rk.worst } : { lo: (rk.central ?? rk.best ?? rk.worst)!, hi: null }) : null}
        />
      )}
      {acts && (
        <div className="acts">
          <PickButton id={o.offering_id} on={picked} variant="wide" meta={pickMeta(o)} />
          <Link className="btn" href={REPORT_TAB.path}>리포트에서 보기</Link>
        </div>
      )}
    </>
  );
}

/** 세 계산의 준비 상태를 따로 보인다 */
function StatusStrip({ a, overall }: { a: AssessmentDto; overall: OverallResultDto | null }) {
  const pn = positionNoteOf(a, overall);
  const conv = a.conversion?.status ?? (a.converted_score ? "ready" : "pending");
  const ref = isReferenceScore(a) && !!scoreOf(a);
  const pct = a.percentile?.status ?? (a.converted_percentile ? "ready" : "pending");
  const refPct = pct !== "ready" && !!referencePercentText(a.reference_percentile);
  const items = [
    { k: "점수 변환", ok: conv === "ready" || ref, label: ref ? "계산됨" : undefined, why: a.conversion?.reason_code },
    { k: TERM.school, ok: pct === "ready" || refPct, label: refPct ? "추정됨" : undefined, why: a.percentile?.reason_code },
    pn
      ? { k: "지원 판단", ok: true, label: pn.kind === "line" ? "합격선 대비 위치" : "가채점 판정 준비 중", why: undefined }
      : { k: "지원 판단", ok: a.status === "ready" || !!referenceBandOf(a), label: referenceBandOf(a) ? "판정" : undefined, why: a.status === "ineligible" ? "eligibility_not_met" : decisionReasonCode(a) },
  ];
  return (
    <ul className="strip" aria-label="계산 준비 상태">
      {items.map((i) => (
        <li key={i.k} className={i.ok ? "ok" : "hold"}>
          <b>{i.k}</b> {i.ok ? i.label ?? "준비됨" : "보류"}
          {!i.ok && i.why && <small> · {reasonText(i.why)}</small>}
        </li>
      ))}
    </ul>
  );
}

/** conversion.score_scope 를 사람이 읽는 말로. 모르는 값은 내부 코드라 보이지 않는다 */
const SCOPE: Record<string, string> = { csat_component: "수능 반영분" };

function ConversionCard({ a }: { a: AssessmentDto }) {
  const c = a.conversion;
  const score = scoreOf(a);
  const reference = isReferenceScore(a);
  return (
    <section className="card" aria-label="내 환산점수">
      <h3>내 환산점수</h3>
      {score ? (
        <>
          <div className="big num">
            {score}
            {c?.official_max_score && <small>/ {c.official_max_score}</small>}
          </div>
          <p>
            {!reference && c?.score_scope && SCOPE[c.score_scope] && <>반영 {SCOPE[c.score_scope]} · </>}
            {c?.score_basis && <span className="tag">{scoreBasisLabel(c.score_basis)}</span>}
            {reference && <span className="tag">학교 수능 반영분</span>}
          </p>
          {reference && <p>{reasonText("reference_conversion_not_production_approved")}</p>}
        </>
      ) : (
        <>
          <div className="big hold">계산 보류</div>
          <p>{reasonText(c?.reason_code ?? a.reason_code)}</p>
        </>
      )}
    </section>
  );
}

function PercentileCard({ a }: { a: AssessmentDto }) {
  const p = a.percentile;
  const top = p?.inclusive_top_percent ?? p?.top_percent ?? a.converted_percentile;
  // 학교 누백이 없을 때만 참고 누백(추정)을 이 자리에 보인다. 신호등·판정 표시는 붙이지 않는다
  const ref = referencePercentText(a.reference_percentile);
  if (!(top && p?.status !== "pending") && ref) {
    return (
      <section className="card" aria-label={REFERENCE_PERCENTILE_TITLE}>
        <h3>{REFERENCE_PERCENTILE_TITLE}</h3>
        <div className="big num">
          상위 {ref}
          <small>%</small>
        </div>
        <p className="ref-note">{REFERENCE_PERCENTILE_NOTE}</p>
      </section>
    );
  }
  const kind = p?.data_kind ? DATA_KIND[p.data_kind] : null;
  const pop = p?.population_scope ? POPULATION[p.population_scope] : null;
  return (
    <section className="card" aria-label={TERM.school}>
      <h3>{TERM.school}</h3>
      {top && p?.status !== "pending" ? (
        <>
          <div className="big num">
            상위 {top}
            <small>%</small>
          </div>
          <p className="rk-dir">숫자가 작을수록 앞</p>
          {(kind || pop) && (
            <p className="tags">
              {kind && <span className="tag">{kind.label}</span>}
              {pop && <span className="tag">{pop.label}</span>}
            </p>
          )}
          <span className="note">이 숫자만으로 유불리나 합격 여부를 판단하지 않습니다. 판단은 지원가능성 칸에서 합니다.</span>
        </>
      ) : (
        <>
          <div className="big hold">계산 보류</div>
          <p>{reasonText(p?.reason_code) || "이 대학 환산 분포가 아직 준비되지 않았습니다."}</p>
        </>
      )}
    </section>
  );
}

/** 판단 구간·예상선 같은 내부 기준 수치는 보이지 않는다(최종 관리자 지시 2026-10-07). 뜻풀이와 조정 여부만 적는다 */
/** 자격 확인이 필요한 모집단위에서 학생이 할 일(2026-11-15 대표님 결정 문구) */
const DECISION_CONFIRM =
  "이 모집단위의 판정 자료가 아직 준비되지 않았습니다. 지원 자격(필수 응시 영역·지정 과목)은 모집요강에서 직접 확인해야 합니다. 자격이 맞다면 왼쪽 두 점수와 아래 연도별 근거로 지난 합격선과 비교해 판단하세요.";
const DECISION_CONDITIONS =
  "이 모집단위의 판정 자료가 아직 준비되지 않았습니다. 그동안은 요강에 적힌 지원 조건과 내 입력을 견줘 보세요. 맞으면 왼쪽 두 점수와 아래 연도별 근거로 지난 합격선과 비교해 판단하고, 졸업 연도 등 그 밖의 자격은 모집요강에서 확인하세요.";

/**
 * 펼친 상세 맨 위 줄(2027 모집군·모집 인원 … 대학 발표 입시결과 보기) 사이에 두는 지원 조건 묶음(대표님 요청 2026-11-22).
 * 전에는 지원가능성 카드 안에 있어 카드가 세로로 길었다. 필수 응시·수학·탐구 줄과 '내 입력과 맞음/다름', 모집요강 확인 안내를 함께 둔다.
 * 좁은 화면에서는 CSS 로 그 줄 아래로 내려간다(possibilities.css .rc-conds)
 */
export function ConditionsBlock({ a, subjects, regional = false }: { a: Cell; subjects?: SubjectResultDto[]; regional?: boolean }) {
  // 2026-11-29 담당자 회신38 제안(금지어 '참고'는 뺌): 지역의사 전형은 지역 자격을 화면이 확인할 수 없어 늘 안내한다
  if ((!a || a === "need") && !regional) return null;
  const show = !!a && a !== "need" && (a.eligibility_status === "needs_confirmation" || a.reason_code === "designated_subject_not_taken");
  return (
    <div className="rc-conds" aria-label="지원 조건">
      {regional && <p className="rc-regional"><b>지역의사 지원 자격 확인 필요</b> 출신 고교·거주 지역 등 모집요강의 지역 요건을 충족해야 지원할 수 있습니다. 판정은 수능 점수 기준입니다.</p>}
      {show && <Conditions a={a as AssessmentDto} subjects={subjects} />}
      <p className="rc-note">지원 자격(필수 응시 영역·지정 과목·졸업 연도 등)은 모집요강에서 확인하세요.</p>
    </div>
  );
}

function Conditions({ a, subjects }: { a: AssessmentDto; subjects?: SubjectResultDto[] }) {
  const lines = conditionLines(a, subjects);
  if (!lines.length) return null;
  return (
    <ul className="conds">
      {lines.map((l) => (
        <li key={l.label}>
          <b>{l.label}</b> {l.text}
          {l.mark && <span className={`cm ${l.mark}`}>{CONDITION_MARK_TEXT[l.mark]}</span>}
        </li>
      ))}
    </ul>
  );
}

function Formal105({ a, subjects, examType }: { a: AssessmentDto; subjects?: SubjectResultDto[]; examType?: string | null }) {
  const n = formal105Notice(a.offering_id, examType, subjects);
  if (!n || a.status === "ineligible") return null;
  return (
    <p className="f105">
      <b>{n.score === "met" ? "점수 조건 충족" : "지원자격 확인 필요"}</b> 모집요강 지원자격: {n.text}.{" "}
      {n.score === "met" ? `${n.documents}은 모집요강에서 확인하세요.` : `본수능 실채점 성적을 넣으면 점수로 확인할 수 있는 조건을 확인합니다. ${n.documents}은 모집요강에서 확인하세요.`}
    </p>
  );
}

function DecisionCard({ a, subjects, examType, overall }: { a: AssessmentDto; subjects?: SubjectResultDto[]; examType?: string | null; overall?: OverallResultDto | null }) {
  const d = a.decision_components;
  const pn = positionNoteOf(a, overall);
  return (
    <section className="card" aria-label="지원가능성">
      <h3>지원가능성</h3>
      <div>
        <CategoryBadge a={a} overall={overall} />
      </div>
      <Formal105 a={a} subjects={subjects} examType={examType} />
      {pn ? (
        <>
          {pn.kind === "line" ? (
            <>
              <p>
                <b>{pn.margin.text}</b>입니다{pn.basis === "overall" ? ` (${TERM.school}가 없어 국·수·탐 표준점수 합 ${TERM.overall}로 견줌)` : ""}.
              </p>
              <p>{POSITION_LINE_DESC}</p>
            </>
          ) : (
            <p>{POSITION_NONE_DESC}</p>
          )}
          {/* 지원 조건 줄·모집요강 확인 안내는 상세 맨 위 줄로 옮겼다(ConditionsBlock, 2026-11-22) */}
        </>
      ) : null}
      {pn ? null : <DecisionBody a={a} subjects={subjects} d={d} />}
    </section>
  );
}

function DecisionBody({ a, subjects, d }: { a: AssessmentDto; subjects?: SubjectResultDto[]; d: AssessmentDto["decision_components"] }) {
  return (
    <>
      {referenceBandOf(a) && (
        <>
          <p>
            {TERM.school}를 올해 합격권과 견준 결과입니다. {BAND[referenceBandOf(a)!.code].desc}
            {/* 범위로 나온 누백도 판정은 추정값 단계 하나로 적고, 범위는 누적 백분위 칸에만 둔다(2026-11-22) */}
            {referenceBandOf(a)!.upper_code && referenceBandOf(a)!.upper_code !== referenceBandOf(a)!.code ? ` 내 위치가 범위로 나와, 점수를 낸 응시자 기준 추정값으로 판정했습니다. 범위는 ${TERM.school} 칸에서 확인하세요.` : ""}
          </p>
          <span className="note">합격 확률이 아니니, 아래 연도별 근거와 함께 보고 판단하세요. 추천 목록에는 쓰이지 않습니다.</span>
        </>
      )}
      {/* 지원 조건 줄·모집요강 확인 안내는 상세 맨 위 줄로 옮겼다(ConditionsBlock, 2026-11-22) */}
      {referenceBandOf(a) ? null : a.status === "pending" && a.eligibility_status === "needs_confirmation" ? (
        conditionLines(a, subjects).length ? <p>{DECISION_CONDITIONS}</p> : <p>{DECISION_CONFIRM}</p>
      ) : a.status !== "ready" ? (
        a.reason_code === "designated_subject_not_taken" ? (
          <p>{reasonText(a.reason_code)} 위의 지원 조건에서 &lsquo;내 입력과 다름&rsquo;으로 표시된 조건을 확인하세요.</p>
        ) : (
          <p>{reasonText(decisionReasonCode(a))}{a.status === "ineligible" ? " 지원 조건을 충족하지 않으면 점수 비교를 하지 않습니다." : ""}</p>
        )
      ) : (
        <>
          <p>{decisionOf(a).desc}</p>
          {d?.adjusted_category && (
            <p className="adj">
              점수로 본 판단은 <b>{CATEGORY[d.base_category].label}</b>이지만, 입시 상담 경험을 반영해 <b>{CATEGORY[d.adjusted_category].label}</b>로 조정했습니다.
            </p>
          )}
        </>
      )}
      {a.status === "ready" && <span className="note">지난 입시결과와 비교해 나눈 구간입니다.</span>}
    </>
  );
}

/** 유불리를 내지 못한 모집단위의 안내(2026-11-15 대표님 결정 문구) */
const ADVANTAGE_HOLD =
  "이 대학의 반영 방식이 내 성적에 유리한지 보여 주는 칸입니다. 이 모집단위는 비교 자료가 모자라 표시하지 않았습니다. 아래 학교 반영 백분위로 대신 가늠할 수 있습니다.";

function AdvantageCard({ a, overall }: { a: AssessmentDto; overall?: OverallResultDto | null }) {
  const v = a.advantage;
  const ref = v ? null : referenceAdvantage(a.reference_percentile, overall);
  if (ref) {
    return (
      <section className="card" aria-label="환산 유불리">
        <h3>환산 유불리</h3>
        <div className={`big num ${ref.tone}`}><span className="advw">{ADVANTAGE_WORD[ref.tone]}</span> {ref.text}<small>%p</small></div>
        <p>
          {ref.tone === "up"
            ? "나에게 유리한 대학입니다. 이 대학의 점수 계산 방식이 내 과목 구성에 잘 맞아, 전체 성적으로 볼 때보다 내 위치가 이만큼 앞으로 갑니다."
            : ref.tone === "down"
              ? "나에게 불리한 대학입니다. 이 대학의 점수 계산 방식으로는 전체 성적으로 볼 때보다 내 위치가 이만큼 뒤로 밀립니다."
              : "유리하지도 불리하지도 않습니다. 이 대학 방식으로 계산해도 전체 성적 기준과 위치가 거의 같거나, 범위가 0을 걸쳐 단정할 수 없습니다."}
        </p>
        <span className="note">숫자가 +면 유리, −면 불리입니다. {TERM.overall}에서 {TERM.school}를 뺀 값이며(모형 기준), 둘 중 하나가 범위면 범위로 보입니다. 합격 가능성 판단과는 별개입니다.</span>
      </section>
    );
  }
  if (!v) {
    const otherPop = a.percentile?.population_scope === "required_rule_inputs_present";
    return (
      <section className="card" aria-label="환산 유불리">
        <h3>환산 유불리</h3>
        <div className="big hold">{a.status === "ineligible" ? "해당 없음" : "비교 자료 부족"}</div>
        <p>
          {a.status === "ineligible"
            ? "지원 자격을 충족하지 않아 유불리를 계산하지 않았습니다."
            : otherPop
              ? "이 대학 위치는 반영 성적을 모두 가진 응시자만 비교한 것이라, 전체 성적 위치와 비교하는 학생 범위가 다릅니다. 그래서 두 위치의 차이를 유불리로 보여 드리지 않습니다."
              : ADVANTAGE_HOLD}
        </p>
      </section>
    );
  }
  const n = Number(v.delta_pp);
  const tone = v.status === "neutral" ? "even" : n > 0 ? "up" : "down";
  // 설명은 한 줄로(사용자 지시 2026-10-08). 판정이 추천 범위 밖인데 유불리가 양수면
  // '유리해 보이지만 판정이 우선'임을 바로 적어 모순처럼 읽히지 않게 한다
  const outsideButFavorable = a.status === "ready" && a.category === "outside" && v.status === "favorable";
  return (
    <section className="card" aria-label="환산 유불리">
      <h3>환산 유불리</h3>
      <div className={`big num ${tone}`}>
        <span className="advw">{ADVANTAGE_WORD[tone]}</span>{" "}
        {n > 0 ? "+" : ""}
        {v.delta_pp}
        <small>%p</small>
      </div>
      <p>
        {v.status === "favorable"
          ? "나에게 유리한 대학입니다. 이 대학 반영식이 내 과목 구성에 잘 맞아, 전체 성적으로 볼 때보다 내 위치가 이만큼 앞으로 갑니다."
          : v.status === "unfavorable"
            ? "나에게 불리한 대학입니다. 이 대학 반영식으로는 전체 성적으로 볼 때보다 내 위치가 이만큼 뒤로 밀립니다."
            : "이 대학 반영식으로 계산해도 전체 성적 기준과 위치가 거의 같습니다."}
        {outsideButFavorable && <b> 다만 유리해 보여도 이 학과는 올해 지원 검토 범위 밖이니 왼쪽 판정을 먼저 보세요.</b>}
      </p>
      <span className="note">지원 여부와는 별개인 보조 지표입니다. 판단은 지원가능성 칸에서 합니다.</span>
    </section>
  );
}

/**
 * 판단 이유를 수험생·학부모가 이해할 수 있게 구체적으로 적는다(최종 관리자 지시 2026-10-08).
 * - 유불리 이유에는 실제 이동 폭(%p)을 붙인다(사용자 자신의 상대값 — 내부 기준 아님).
 * - 범위 이유에는 '공개된 과거 발표값(최종등록자 70%) ↔ 그해 기준 내 환산점수'의 연도별 대조를 붙인다.
 *   올해 판단 기준 점수 자체는 계속 공개하지 않고, 산출 방법·자료판도 화면에 보이지 않는다.
 */
const RANGE_CODES = new Set(["within_acceptance_range", "above_acceptance_range", "below_acceptance_range"]);

function DetailReasons({ a }: { a: AssessmentDto }) {
  const hasRange = (a.recommendation_reasons ?? []).some((r) => RANGE_CODES.has(r.code));
  return (
    <>
      <EnrichedReasonList a={a} />
      {hasRange && <RangeEvidence a={a} />}
    </>
  );
}

/**
 * 범위 판단의 체감 근거(1.9.16 보강): 공개 발표값(그해 최종등록자 70%)과 그해 기준 내 환산점수를
 * '값 나열'로만 보여 준다 — 통계 정의·산출 단계까지 같은지는 화면이 입증할 수 없으므로 추세·비교
 * 해석 문장을 붙이지 않고, 과거 대조 방향으로 올해 기준의 높낮이·원인을 단정하지 않는다.
 * 단위가 '점'이고 발표 척도의 만점이 올해 환산 만점과 같을 때만 같은 척도로 보고 나열한다.
 */
function RangeEvidence({ a }: { a: AssessmentDto }) {
  const metrics = a.decision_evidence?.historical_metrics ?? [];
  const officialMax = a.conversion?.official_max_score != null ? Number(a.conversion.official_max_score) : NaN;
  const scaleMax = (s: string | null | undefined) => {
    const t = s ? /(\d+(?:\.\d+)?)\s*점\s*만점/.exec(s) : null;
    return t ? Number(t[1]) : NaN;
  };
  const rows = a.years
    .map((y) => {
      const same = metrics.filter((x) => x.academic_year === y.academic_year && x.metric_name === "최종등록자 70%");
      const m = same.length === 1 ? same[0] : null; // 같은 이름 중복이면 첫 지표를 고르지 않는다
      if (!m || m.value === null || m.unit !== "점") return null;
      if (!Number.isFinite(officialMax) || scaleMax(m.original_scale) !== officialMax) return null;
      const mine = y.converted_score !== null ? Number(y.converted_score) : NaN;
      if (!Number.isFinite(mine) || !Number.isFinite(Number(m.value))) return null;
      return { year: y.academic_year, mine: y.converted_score!, pub: String(m.value), unit: m.unit };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((x, y) => y.year - x.year)
    .slice(0, 3);
  if (rows.length === 0) return null;
  return (
    <div className="range-ev">
      <p>
        과거 발표값과 그해 기준 내 환산점수를 나란히 보입니다. 만점({officialMax}점)이 같은
        발표값만 골랐지만, 해마다 산식과 단위, 비교 집단까지 같다는 뜻은 아닙니다.
      </p>
      <ul>
        {rows.map((r) => (
          <li key={r.year}>
            <b className="num">{r.year}</b> 내 환산 <b className="num">{r.mine}</b>{r.unit} · 발표 최종등록자 70% <b className="num">{r.pub}</b>{r.unit}
          </li>
        ))}
      </ul>
      <p className="caveat">
        통계 정의와 산출 방식까지 같은지는 아직 확인하지 않아 값만 보여 드리고, 추세나 비교 해석은 하지 않습니다.
        올해 판단은 올해 예상 기준으로 하며, 그 기준 점수는 공개하지 않습니다.
      </p>
    </div>
  );
}

/** 채택본에 결속된 공개 근거(올해 변화·상담 조정·자료판)는 비노출 대상이 아니다 — 1.9.16 보존 요구.
 *  산출 방법(basis) 문구는 최종 관리자 지시대로 계속 보이지 않는다 */
function AdoptedEvidence({ a }: { a: AssessmentDto }) {
  const ev = a.decision_evidence;
  const issues = ev?.issue_summaries ?? [];
  const adj = ev?.adjustment_summary;
  const version = ev?.forecast_release_version ?? null;
  // 버전만 있는 채택본도 자료판 결속을 지우지 않는다(1.9.16 FE-ANALYSIS-02) — 다른 발표본으로 덮지 않음
  if (issues.length === 0 && !adj?.applied && !version) return null;
  return (
    <div className="evidence">
      <h3>
        이 분석이 채택한 발표 자료
        {version && <small> · 자료 기준 {version}</small>}
      </h3>
      {issues.length === 0 && !adj?.applied ? (
        <p className="ev-only-version">이 판단은 위 자료로 계산했습니다. 올해 바뀐 점이나 상담 조정은 없습니다.</p>
      ) : (
        <ul>
          {issues.map((t) => <IssueItem key={t.issue_id} t={t} />)}
          {adj?.applied && (
            <li>
              <b>상담 조정</b> {adj.reason ?? "입시 상담 경험을 반영해 기준을 조정했습니다."}
              {adj.version && <small> · {adj.version}</small>}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

/**
 * 연도별 근거(대표님 결정 2026-11-15): 학년도별 대학 발표 입시결과, 그 합격선의 누적 백분위(추정),
 * 이 대학 방식 내 위치. 2026-12-14 회신20: 연도마다 모형·산식·분모가 달라 두 위치를 빼서 '차이'로 보이지 않는다.
 */
function Years({ a, overall, personal=false, prior, final = false, schoolMine = null, edgeEstimated = false, schoolNational = false }: { schoolNational?: boolean; edgeEstimated?: boolean; personal?:boolean; prior?:ReferenceBandDto["historical_refs"]|null; final?: boolean; a: AssessmentDto; overall: OverallResultDto | null; schoolMine?: { lo: string; hi: string | null } | null }) {
  const metrics = a.decision_evidence?.historical_metrics ?? [];
  const cut = yearCutoffLines(a, overall, schoolMine);
  const past = (y: number) => y >= 2024 && y <= 2026;
  const all = Array.from(new Set([2026, 2025, 2024, ...metrics.map((m) => m.academic_year).filter(past), ...cut.map((c) => c.year)])).sort((x, y) => y - x);
  // 2026-12-16 하태성 님 지적: 내 위치는 표 밖에 한 번만, 숫자가 작을수록 앞이라는 안내와 함께
  const me = cut.flatMap((c) => c.lines).find((l) => l.mine);
  return (
    <div className="years">
      {me && (
        <p className="yt-me">
          상위 %는 숫자가 작을수록 앞입니다. 내 위치: <b className="num">상위 {me.mine}%</b>{edgeEstimated && me.basis === "school" && " · 보수 추정"}({me.basis === "overall" ? TERM.overall : "이 대학 방식"})
        </p>
      )}
      <SplitNotice pk={a.offering_id} />
      <table className="yt">
        {/* 2026-11-29 담당자 회신(관동대 905점): 이 표의 값은 과거 입결이라 2027 내 점수와 성격이 다르다는 것을 표 이름에 적는다 */}
        <caption>연도별 근거 · 과거 입시결과</caption>
        <thead>
          <tr>
            <th scope="col">학년도</th>
            <th scope="col" className="r">모집인원</th>
            <th scope="col" className="r">경쟁률</th>
            <th scope="col" className="r">충원인원</th>
            <th scope="col">{TERM.published}</th>
            <th scope="col" className="r">{TERM.pastCut}</th>
            <th scope="col" className="r">내 위치와 비교</th>
          </tr>
        </thead>
        {all.map((yr) => {
          // 2026-12-13 하태성 님 요청: 충원인원은 따로 한 열(숫자만). 판정 근거의 충원 지표가 있으면 그 값을 쓴다
          const isFill = (m: { metric_name: string }) => /충원|추가\s*합격|예비/.test(m.metric_name);
          return (
            <YearEvidence
              personal={personal}
              catholic={personal && a.offering_id==="2027:1000001750" && (yr===2025 || yr===2026) ?
                (prior ?? []).filter(h=>Number(h.year)===yr).map(h=>({label:h.statistic,score:String(h.score)})):undefined}
              key={yr}
              pk={a.offering_id}
              year={yr}
              metrics={metrics.filter((m) => m.academic_year === yr && !isFill(m))}
              fillMetric={metrics.find((m) => m.academic_year === yr && isFill(m)) ?? null}
              lines={cut.find((c) => c.year === yr)?.lines ?? []}
              refs={(a.year_cutoff_refs ?? []).filter((r) => r.academic_year === yr)}
              final={final}
              note={historyNote(a.offering_id, yr)}
            />
          );
        })}
      </table>
      <span className="note">
        {schoolNational && schoolMine
          ? <>{POSITION_NOTE} 두 위치 모두 그해 전국 전체 응시자 기준입니다({TERM.school}는 {NATIONAL_RANK_NOTE}).</>
          : <>{POSITION_NOTE} {TERM.pastCut}는 {GROUP.pastCut}, {TERM.school}는 {GROUP.schoolShort} 위치입니다. 두 위치는 비교 집단이 달라 차이는 대략적인 값입니다.</>}
      </span>
      <SplitFootnote pk={a.offering_id} />
      {a.year_cutoff_refs?.length ? <span className="note">모형 추정: 대학 발표 합격선을 그해 수능 모형으로 환산한 위치입니다. 대학이 공식 발표한 위치가 아닙니다.</span> : null}
    </div>
  );
}
