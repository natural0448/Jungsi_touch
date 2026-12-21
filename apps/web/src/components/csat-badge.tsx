import { POSITION_NONE_DESC, positionNoneLabel } from "@/lib/position-note";
import type { ReferenceBandDto } from "@/lib/dto";
import { BAND } from "@/lib/decision-labels";
import { csatBandText, csatUpper } from "@/lib/provisional-view";
import { csatGainTone, type CsatGainTone } from "@/lib/report-pure";
import { csatComboNote } from "@/lib/csat-combo";
import { CSAT_SCOPE_BASIS_NOTE, csatScopeBasis } from "@/lib/csat-scope-basis";
import { generalBasis } from "@/lib/medical-general-basis";
import { SCHOOL_RECORD_APPLIED_NOTE, schoolRecordAutoNote, assumptionDetail, assumptionLine, isRecordEstimate, isSchoolRecordApplied, isTwoLanesDiffer, recordAssumptionOf, schoolRecordSplit, splitText, TWO_LANES_NOTE } from "@/lib/school-record";
import { SrInputHint, SrInputLink } from "./sr-input";

/*
  수능 가채점 7단계 배지(3페이지 유리한 대학 찾기·4페이지 가능성 보기 공용, 2026-11-23 4페이지로 옮김).
  한 단계면 '적정', 중앙 추정이 없어 범위면 '적정~소신'(색은 좋은 끝 단계). 서버 판정(source g)을 그대로 보인다.
  서버 전용 모듈을 import 하지 않는다(4페이지 펼친 상세는 브라우저 화면도 쓴다).
*/
/** '내 환산점수' 칸. 현재 리포트의 시험판에 맞춰 점수의 출처를 설명한다. */
export function CsatScore({ band, final = false }: { band?: ReferenceBandDto | null; final?: boolean }) {
  const s = band?.school_score;
  if (!s) return null;
  // 2026-12-17 서버 dep_r148: 내신 넣은 줄은 '총점 (수능 X + 내신 Y)'
  const split = schoolRecordSplit(band);
  // 2026-12-17 서버 dep_r164: 초당대 총점 1,000점 상한
  if (split?.capped) return (
    <span className="score" title={`대학 환산 총점입니다. 수능 반영분과 입력한 내신 ${split.record}점의 합이 1,000점을 넘어 1,000점으로 계산했습니다.`}>
      <b className="num">{split.total}</b>
      <small className="sr-split">(내신 {split.record} 포함 · 1,000점 상한)</small>
    </span>
  );
  if (split) return (
    <span className="score" title={split.assumed
      ? `대학 환산 총점입니다. 수능 반영분 ${split.csat}점에 학생부 ${split.word} 점수 ${split.record}점을 더했습니다(에듀터치 추정).`
      : split.record.startsWith("-") ? `대학 환산 총점입니다. 수능 반영분 ${split.csat}점에서 입력한 내신의 출결 감점 ${split.record.slice(1)}점을 뺐습니다.` : `대학 환산 총점입니다. 성적표 성적을 이 대학 방식으로 계산한 수능 반영분 ${split.csat}점에 입력한 내신 ${split.record}점을 더했습니다.`}>
      <b className="num">{split.total}</b>
      <small className="sr-split">{split.assumed ? `(수능 ${split.csat} + 학생부 ${split.record} ${split.word})` : `(${splitText(split)})`}</small>
    </span>
  );
  const range = s.low === s.high ? s.low : `${s.low}~${s.high}`;
  const source = final
    ? "2027학년도 수능 성적표의 성적을 이 대학 환산 기준에 적용한 점수입니다."
    : "가채점 원점수에서 추정한 성적을 이 대학 환산 기준에 적용한 점수입니다.";
  const title = s.low === s.high ? source : `${source} 환산점수 범위는 ${range}점입니다.`;
  return (
    <span className="score" title={title}>
      <b className="num">{s.central ?? range}</b>
      {s.central !== null && s.low !== s.high && <small>{range}</small>}
    </span>
  );
}

/** 학생부 등 함께 반영 전형의 수능 반영분 기준 판정 안내(서버 band.score_scope, 2026-11-25) */
export const CSAT_SCOPE_NOTE = "이 전형은 학생부 등도 함께 반영합니다. 이 판정은 수능 반영분만으로 본 것이며, 학생부 등 다른 영역은 포함하지 않았습니다.";
/** id: 모집단위 번호(수능 기준 판정의 근거 종류 꼬리표, 담당자 R23-4). 없으면 기본 꼬리표 */
/** final: 실채점 리포트면 보류 배지를 '실채점 판정 준비 중'으로(2026-12-12) */
export function CsatBadge({ band, id, final = false }: { band?: ReferenceBandDto | null; id?: string; final?: boolean }) {
  if (!band || !BAND[band.code]) return null;
  if (band.held) return <span className="st check" title={POSITION_NONE_DESC}>{positionNoneLabel(final)}</span>;
  const tone = BAND[band.code];
  const upper = csatUpper(band);
  const basis = band.score_scope === "csat_component" ? csatScopeBasis(id) : null;
  const scope = basis ? `${CSAT_SCOPE_NOTE} ${CSAT_SCOPE_BASIS_NOTE[basis]} ` : "";
  const med = generalBasis(id, undefined, band.reference_point);
  // 2026-11-25: 유불리와 합친 한 줄 해석('하향인데 불리' 같은 조합이 모순으로 읽히지 않게)
  const combo = csatComboNote(band.code, band.upper_code, csatGainView(band)?.tone);
  const sr = isSchoolRecordApplied(band);
  const title = (sr ? `${SCHOOL_RECORD_APPLIED_NOTE} ${schoolRecordAutoNote(band)} ` : "") + (med ? `${med.note} ` : "") + scope + (upper
    ? `${final ? "대학 환산 기준" : "가채점 점수"}에 따라 ${BAND[band.code].label}부터 ${BAND[upper].label}까지 나옵니다. 지원 자격은 모집요강에서 확인하세요`
    : `${tone.desc} 지원 자격은 모집요강에서 확인하세요`) + (combo ? ` ${combo}` : "");
  // 2026-12-13 하태성 님 지적: 목록 배지 뒤 근거 꼬리표(수능 기준·유사 학과 기준·일반전형 기준·비교)를 뺀다. 근거는 상세 설명과 마우스 설명에
  // 2026-12-17 서버 dep_r149: 정성 가정 학교는 단계 옆 노란 '정성 가정', 아래 '학생부 98.5/100점 가정'
  const ra = recordAssumptionOf(band);
  if (ra) {
    const note = `${assumptionDetail(ra)} 에듀터치 추정`;
    // 2026-12-17 r2.1: 정량 추정(157행)은 '학생부 추정' + 내신 입력 링크
    const est = isRecordEstimate(ra);
    return <><span className={`st ${tone.cls}`} title={`${note} ${title}`}>{csatBandText(band)}</span><small className="sr-tag ra" title={note}>{est ? "학생부 추정" : "정성 가정"}</small>{est && id && <SrInputLink id={id} />}<small className="ra-line">{assumptionLine(ra)}</small></>;
  }
  // 2026-12-17 서버 dep_r164: 두 계산 방식 단계가 달라 입력 내신을 반영하지 않은 줄(광주여)
  if (isTwoLanesDiffer(band)) return <><span className={`st ${tone.cls}`} title={`${TWO_LANES_NOTE}. ${title}`}>{csatBandText(band)}</span><small className="sr-tag" title={TWO_LANES_NOTE}>내신 미반영</small></>;
  // 2026-12-17: 내신을 넣어 판정한 줄은 단계 옆에 '내신 반영'
  if (sr) return <><span className={`st ${tone.cls}`} title={title}>{csatBandText(band)}</span><small className="sr-tag" title={`${SCHOOL_RECORD_APPLIED_NOTE} ${schoolRecordAutoNote(band)}`}>내신 반영</small></>;
  // 2026-12-17 담당자 회신 r2.1: 내신을 안 넣은 학생부 반영 줄(수능 성분 7단계)은 입력칸이 열린 곳만 '수능 성분 비교' + '내신 넣으면 반영'
  return <><span className={`st ${tone.cls}`} title={title}>{csatBandText(band)}</span>{band.score_scope === "csat_component" && id && <SrInputHint id={id} />}</>;
}

/** 가채점 환산 유불리 보기 값(서버 dep_r31 school_gain). 보류 모집단위(held)·값 없음이면 null */
export type { CsatGainTone };
export const CSAT_GAIN_WORD: Record<CsatGainTone, string> = { up: "유리", down: "불리", even: "비슷", split: "가채점에 따라 갈림" };
export function csatGainView(band?: ReferenceBandDto | null): { tone: CsatGainTone; text: string; range: string | null; locked?: boolean } | null {
  // 무료 공개 응답(2026-11-26): 숫자 없이 방향만(gain_tone). 숫자는 실채점 이용권
  if (band && !band.held && !band.edgeView?.low && !band.school_gain && band.gain_tone) return { tone: band.gain_tone, text: "", range: null, locked: true };
  // 2026-12-18 D안: 유불리 central 이 없는 한 단계 판정 줄은 낮은 끝(low) 한 값. 0을 사이에 두면 방향 단정 안 함
  const low = band && !band.held ? band.edgeView?.low : undefined;
  // 2026-12-22 서버 dep_r220·dep_pro_r166(whole-ge-050-v2): 유리·불리는 ±0.50%p 부터, 그 사이는 비슷
  const w050 = band?.gain_policy === "whole-ge-050-v2";
  if (low) return { tone: band?.edgeView?.cross ? "split" : w050 && Math.abs(Number(low)) < 0.5 ? "even" : Number(low) < 0 ? "down" : Number(low) > 0 ? "up" : "even", text: low, range: null };
  const g = band && !band.held ? band.school_gain : null;
  if (!g) return null;
  const main = g.central ?? null;
  const lo = Number(g.low), hi = Number(g.high);
  const value = main == null ? (lo === hi ? lo : NaN) : Number(main);
  const tone = !w050 ? csatGainTone(main, g.low, g.high)
    : lo <= 0 && hi >= 0 && lo !== hi ? "split" as const
    : !Number.isFinite(value) ? null
    : value >= 0.5 ? "up" as const : value <= -0.5 ? "down" as const : "even" as const;
  if (!tone) return null;
  const range = g.low !== g.high ? `${g.low}~${g.high}` : null;
  // 갈림이면 가운데 값 대신 0 을 사이에 둔 범위 자체를 보인다(가운데 값만 보이면 한쪽으로 읽힌다)
  if (tone === "split" && range) return { tone, text: range, range: null };
  return { tone, text: main ?? range ?? g.low, range: main !== null ? range : null };
}
/** 4페이지 목록의 '환산 유불리' 칸(가채점). 9월 칸과 같은 모양 */
export function CsatAdvantage({ band, final = false }: { band?: ReferenceBandDto | null; final?: boolean }) {
  const v = csatGainView(band);
  if (!v) return null;
  const width = v.locked ? 0 : Math.min(50, (Math.abs(Number(v.text.split("~")[0])) / 0.6) * 50);
  return (
    <span className="adv" title={[band?.edgeView?.low ? (band.edgeView.cross ? "보수적으로 계산한 환산 유불리 추정값입니다. 다른 환산 기준에서는 유리·불리 방향이 달라질 수 있습니다." : "보수적으로 계산한 환산 유불리 추정값입니다.") : csatComboNote(band?.code, band?.upper_code, v.tone), v.range ? `${final ? "환산 기준별 유불리" : "가채점 범위에 따른 유불리"} ${v.range}%p` : null].filter(Boolean).join(" ") || undefined}>
      {/* 갈림이면 0 을 가운데 둔 막대가 뜻이 없어 틀째 숨긴다(자리는 남겨 줄 맞춤 유지, 11-24 대표님 지적) */}
      <span className="bar" aria-hidden="true" style={v.tone === "split" ? { visibility: "hidden" } : undefined}>{(v.tone === "up" || v.tone === "down") && <i className={v.tone} style={{ width: `${width}%` }} />}</span>
      <span className={`v num ${v.tone}`}><b className="advw">{band?.edgeView?.low ? (band.edgeView.cross ? "보수 추정·방향 변동 가능" : `${CSAT_GAIN_WORD[v.tone]} · 보수 추정`) : v.tone === "split" && final ? "환산 기준에 따라 갈림" : CSAT_GAIN_WORD[v.tone]}</b>{v.locked ? null : <> {v.text}%p</>}</span>
    </span>
  );
}
